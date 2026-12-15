
#include "KeyChannel.h"

KeyChannel::KeyChannel() {
  release();
  startTime = 0;
  setPower(STRIKE_MIN, HOLD_POWER);
}

void KeyChannel::setPower(int strikeMin, int hold) {
  minStrike = strikeMin;
  holdPower = hold;
}

void KeyChannel::strike(int velocity, unsigned long now) {
  // waits for a release after the key times out
  if (timedOut) {
    return;
  }
  // hitting the same key again doesnt restart the timeout
  if (!on) {
    startTime = now;
  }
  // maps velocity 1 to the lightest strike and 127 to the hardest
  currentPower = minStrike + (velocity - 1) * (STRIKE_MAX - minStrike) / 126;
  on = true;
  striking = true;
  strikeTime = now;
}

void KeyChannel::update(unsigned long now) {
  if (!on) {
    return;
  }
  // lets go if the key has been held too long
  if (now - startTime >= MAX_ON_MS) {
    release();
    timedOut = true;
  } else if (striking && now - strikeTime >= STRIKE_MS) {
    // switches to hold power after the strike
    striking = false;
    currentPower = holdPower;
  }
}

void KeyChannel::release() {
  timedOut = false;
  on = false;
  striking = false;
  currentPower = 0;
}

int KeyChannel::power() {
  return currentPower;
}

bool KeyChannel::isOn() {
  return on;
}
