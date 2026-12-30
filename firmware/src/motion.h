// The arithmetic behind the moves, kept apart so it can be tested without a board (test/motion.cpp).
#pragma once
#include <math.h>

// SG90 pulse for an angle. Out-of-range or garbage angles are pulled back inside what the servo can reach.
inline int pulse(float deg) {
  if (!(deg > 0)) deg = 0;
  if (deg > 180) deg = 180;
  return (int)(500 + deg * 1900 / 180);
}
// Where a move from a to b is after t of T milliseconds: starts and stops gently, so the card stays put.
inline float ease(float a, float b, float t, float T) { return t >= T ? b : a + (b - a) * (1 - cosf(3.14159265f * t / T)) / 2; }
// A servo that went in the other way round needs the mirror image of every angle.
inline float way(float deg, bool backward) { return backward ? 180 - deg : deg; }
// Long moves are limited by speed, short ones by how hard they'd jerk the card (300 deg/s and 4000 deg/s2, as simulated).
inline float travel(float a, float b, float msPerDeg) { const float d = fabsf(b - a); return fmaxf(d * msPerDeg, 35.2f * sqrtf(d)); }
// The wiggle that shakes loose a card that's stuck to the chute: small first, then bigger, three times a second.
inline float wiggle(float t, float hold) { return t < hold * 0.35f ? 0 : (t < hold * 0.65f ? 0.8f : 2.5f) * sinf(6.2831853f * 3 * (t - hold * 0.35f) / 1000); }
