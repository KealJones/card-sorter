// Card sorter robot: does the moves the phone asks for. All the deciding happens in the web page.
// Orders come over a public message relay, because an https page on an iPhone can't talk to a board directly:
//   feed <n> <read>                   slide one card down the chute
//   drop <n> <box> <read> <hold ms>   turn to a box, let the card fall, come back, then feed the next one
//   turn <n> <angle>                  just point somewhere, for lining things up
//   stop | hello
// <n> counts up, so an order that arrives twice is only done once. Answers: "hi <version>", "ok <n>".
#include <Arduino.h>
#include <ImprovWiFiLibrary.h>
#include <Preferences.h>
#include <PubSubClient.h>
#include <WiFi.h>
#include "motion.h"

const char *VERSION = "1", *RELAY = "broker.hivemq.com";
const int PIN[2] = {25, 26}; // turning servo, feed servo
enum { TURN, FEED };
const float BACK = 5, PUSH = 175; // how far the feed wheel winds back and pushes

WiFiClient net;
PubSubClient relay(net);
ImprovWiFi improv(&Serial);
String code, hear, tell;
char order[64] = "";
bool halt = false, on[2] = {false, false};
float at[2] = {100, BACK};
long last = -1;

void say(const String &s) { relay.publish(tell.c_str(), s.c_str()); }
void put(int s, float deg) { at[s] = deg; on[s] = true; ledcWrite(s, (uint32_t)pulse(deg) * 65536 / 20000); }
void relax() { for (int s = 0; s < 2; s++) { ledcWrite(s, 0); on[s] = false; } }

void heard(char *, byte *data, unsigned int n) {
  char s[64]; n = min(n, 63u); memcpy(s, data, n); s[n] = 0;
  if (!strcmp(s, "stop")) { halt = true; relax(); }
  else if (!strcmp(s, "hello")) say(String("hi ") + VERSION);
  else strcpy(order, s); // done from loop(), never in the middle of another move
}
void rest(float ms) { for (uint32_t t = millis(); millis() - t < ms && !halt;) { relay.loop(); delay(4); } }
void move(int s, float to, float msPerDeg) {
  if (!on[s]) { if (!halt) put(s, to); rest(500); return; } // after power-up the servo's real position is unknown
  const float from = at[s], T = travel(from, to, msPerDeg);
  for (uint32_t t0 = millis(), t = 0; t < T && !halt; t = millis() - t0) { put(s, ease(from, to, t, T)); rest(8); }
  if (!halt) put(s, to);
}
// Only one servo moves at a time, so a phone charger can keep up.
void feed() { move(FEED, PUSH, 2.6); rest(120); move(FEED, BACK, 2.6); }
void obey() {
  char s[64]; strcpy(s, order); order[0] = 0; halt = false;
  long n = 0; float a = 0, b = 0, c = 0;
  const bool drop = sscanf(s, "drop %ld %f %f %f", &n, &a, &b, &c) == 4, one = !drop && sscanf(s, "feed %ld %f", &n, &a) == 2, turn = !drop && !one && sscanf(s, "turn %ld %f", &n, &a) == 2;
  if (!drop && !one && !turn) return;
  if (n != last) {
    last = n;
    move(TURN, a, 5.24);
    if (drop) {
      c = constrain(c, 200, 3000);
      for (uint32_t t0 = millis(), t = 0; t < c && !halt; t = millis() - t0) { put(TURN, a + wiggle(t, c)); rest(8); }
      if (!halt) put(TURN, a);
      move(TURN, b, 5.24);
    }
    if (!turn && !halt) feed();
  }
  if (!halt) say(String("ok ") + n);
}
void setup() {
  Serial.begin(115200);
  for (int s = 0; s < 2; s++) { ledcSetup(s, 50, 16); ledcAttachPin(PIN[s], s); ledcWrite(s, 0); } // limp until told to move
  Preferences kept; kept.begin("robot");
  code = kept.getString("code");
  if (code.length() != 10) {
    WiFi.mode(WIFI_STA); // the radio has to be on for esp_random() to be really random
    code = ""; for (int i = 0; i < 10; i++) code += "23456789abcdefghjkmnpqrstuvwxyz"[esp_random() % 31];
    kept.putString("code", code);
  }
  hear = "card-sorter/" + code + "/do"; tell = "card-sorter/" + code + "/said";
  improv.setDeviceInfo(ImprovTypes::ChipFamily::CF_ESP32, "Card sorter", VERSION, "Card sorter robot", ("https://kealjones.com/card-sorter/robot.html#" + code).c_str());
  WiFi.mode(WIFI_STA); WiFi.setSleep(false); WiFi.setAutoReconnect(true); WiFi.begin(); // whatever network it was last given
  relay.setServer(RELAY, 1883); relay.setCallback(heard); relay.setKeepAlive(20); relay.setSocketTimeout(4);
}
void loop() {
  improv.handleSerial();
  static uint32_t tried = 0, spoke = 0;
  if (WiFi.status() == WL_CONNECTED && !relay.connected() && millis() - tried > 3000) {
    tried = millis();
    if (relay.connect(("card-sorter-" + code).c_str())) { relay.subscribe(hear.c_str()); say(String("hi ") + VERSION); }
  }
  relay.loop();
  if (relay.connected() && millis() - spoke > 5000) { spoke = millis(); say(String("hi ") + VERSION); }
  if (order[0]) obey();
  delay(2);
}
