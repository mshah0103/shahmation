
#include "Pedal.h"

Pedal::Pedal() {
  release();
  startTime = 0;
  holdPower = PEDAL_HOLD_POWER;
}

void Pedal::setHold(int power) {
  holdPower = power;
}

void Pedal::press(unsigned long now) {
  // keeps a second press from restarting the timer
  if (down) {
    return;
  }
  down = true;
  pressing = true;
  currentPower = PEDAL_PRESS_POWER;
  startTime = now;
}

void Pedal::update(unsigned long now) {
  if (!down) {
    return;
  }
  // lets the pedal up if its been down too long
  if (now - startTime >= PEDAL_MAX_ON_MS) {
    release();
  } else if (pressing && now - startTime >= PEDAL_PRESS_MS) {
    // switches to hold power once the pedal is down
    pressing = false;
    currentPower = holdPower;
  }
}

void Pedal::release() {
  down = false;
  pressing = false;
  currentPower = 0;
}

int Pedal::power() {
  return currentPower;
}

bool Pedal::isDown() {
  return down;
}
