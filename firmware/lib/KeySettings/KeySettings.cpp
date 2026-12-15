
#include "KeySettings.h"

static bool goodKey(int strike, int hold) {
  return strike >= 1 && strike <= STRIKE_MAX && hold >= 0 && hold <= MAX_HOLD;
}

static bool goodPedal(int hold) {
  return hold >= MIN_PEDAL_HOLD && hold <= PEDAL_PRESS_POWER;
}

KeySettings::KeySettings() {
  reset();
}

void KeySettings::reset() {
  check = SETTINGS_CHECK;
  for (int i = 0; i < NUM_KEYS; i++) {
    strikes[i] = STRIKE_MIN;
    holds[i] = HOLD_POWER;
  }
  pedal = PEDAL_HOLD_POWER;
}

bool KeySettings::set(int key, int strike, int hold) {
  if (key < 0 || key >= NUM_KEYS || !goodKey(strike, hold)) {
    return false;
  }
  strikes[key] = strike;
  holds[key] = hold;
  return true;
}

bool KeySettings::setPedalHold(int hold) {
  if (!goodPedal(hold)) {
    return false;
  }
  pedal = hold;
  return true;
}

int KeySettings::strike(int key) {
  return strikes[key];
}

int KeySettings::hold(int key) {
  return holds[key];
}

int KeySettings::pedalHold() {
  return pedal;
}

// checks the saved settings before using them on the piano
bool KeySettings::isValid() {
  if (check != SETTINGS_CHECK || !goodPedal(pedal)) {
    return false;
  }
  for (int i = 0; i < NUM_KEYS; i++) {
    if (!goodKey(strikes[i], holds[i])) {
      return false;
    }
  }
  return true;
}
