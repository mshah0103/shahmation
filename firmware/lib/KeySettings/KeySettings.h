
#ifndef KEY_SETTINGS_H
#define KEY_SETTINGS_H

#include "KeyChannel.h"
#include "Pedal.h"

const int NUM_KEYS = 16;
const int MAX_HOLD = 120;
const int MIN_PEDAL_HOLD = 40;
const unsigned long SETTINGS_CHECK = 0x5348414D;

class KeySettings {
 public:
  KeySettings();
  void reset();
  bool set(int key, int strike, int hold);
  bool setPedalHold(int hold);
  int strike(int key);
  int hold(int key);
  int pedalHold();
  bool isValid();

 private:
  unsigned long check;
  int strikes[NUM_KEYS];
  int holds[NUM_KEYS];
  int pedal;
};

#endif
