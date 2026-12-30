// g++ firmware/test/motion.cpp -o /tmp/motion && /tmp/motion
#include "../src/motion.h"
#include <assert.h>
#include <stdio.h>
int main() {
  assert(pulse(0) == 500 && pulse(180) == 2400 && pulse(90) == 1450);
  assert(pulse(-50) == 500 && pulse(999) == 2400 && pulse(NAN) == 500);                 // never past the servo's ends
  for (float d = 1; d <= 170; d++) {                                                    // gentle enough at every distance
    const float T = travel(0, d, 5.24f), dt = 0.5f; float v0 = 0, vmax = 0, amax = 0;
    for (float t = dt; t <= T; t += dt) { const float v = (ease(0, d, t, T) - ease(0, d, t - dt, T)) / dt * 1000; if (t > dt) amax = fmaxf(amax, fabsf(v - v0) / dt * 1000); vmax = fmaxf(vmax, v); v0 = v; }
    assert(vmax <= 305 && amax <= 4200); assert(ease(0, d, 0, T) == 0 && ease(0, d, T, T) == d);
  }
  assert(travel(10, 10, 5) == 0 && ease(10, 10, 0, 0) == 10);
  for (float t = 0; t < 900; t++) { const float w = fabsf(wiggle(t, 900)); assert(t < 315 ? w == 0 : t < 585 ? w <= 0.8f : w <= 2.5f); }
  assert(way(40, false) == 40 && way(40, true) == 140);
  puts("motion ok");
}
