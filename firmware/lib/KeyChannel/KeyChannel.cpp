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
  currentPower = minStrike + (velocity - 1) * (STRIKE_MAX - minStrike) / 126;
  on = true;
  striking = true;
  startTime = now;
}

void KeyChannel::update(unsigned long now) {
  if (!on) {
    return;
  }
  if (now - startTime >= MAX_ON_MS) {
    release();
  } else if (striking && now - startTime >= STRIKE_MS) {
    striking = false;
    currentPower = holdPower;
  }
}

void KeyChannel::release() {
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
