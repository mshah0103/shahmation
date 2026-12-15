
#include <Arduino.h>
#include <EEPROM.h>
#include <Board.h>

#ifndef BOARD_NUMBER
#define BOARD_NUMBER 1
#endif

// lists the pins in the order the keys are wired
const int KEY_PINS[NUM_KEYS] = {1, 3, 5, 7, 9, 11, 13, 15, 14, 12, 10, 8, 6, 4, 2, 0};
const int PEDAL_PIN = 1;

Board board(BOARD_NUMBER);
int lastPower[NUM_KEYS];
int lastPedal = 0;

void setup() {
  analogWriteFreq(20000);
  analogWriteRange(255);
  // sets up the pedal pin or the key pins
  if (board.isMaster()) {
    pinMode(PEDAL_PIN, OUTPUT);
    analogWrite(PEDAL_PIN, 0);
  } else {
    for (int i = 0; i < NUM_KEYS; i++) {
      pinMode(KEY_PINS[i], OUTPUT);
      analogWrite(KEY_PINS[i], 0);
      lastPower[i] = 0;
    }
  }

  // loads the settings from the last save
  EEPROM.begin(256);
  KeySettings saved;
  EEPROM.get(0, saved);
  board.useSettings(saved);

  Serial.begin(115200);
  board.allOff();
}

void loop() {
  board.update(millis());

  // reads the command one character at a time
  while (Serial.available()) {
    const char* r = board.feed(Serial.read());
    if (r) {
      // writes the settings to memory so they stay after power off
      if (board.wantsSave()) {
        EEPROM.put(0, board.settings());
        if (!EEPROM.commit()) {
          r = "ERR save failed";
        }
      }
      Serial.println(r);
    }
  }

  if (board.isMaster()) {
    int p = board.pedalPower();
    if (p != lastPedal) {
      analogWrite(PEDAL_PIN, p);
      lastPedal = p;
    }
  } else {
    // checks which keys need a different power level
    for (int i = 0; i < NUM_KEYS; i++) {
      int p = board.power(i);
      if (p != lastPower[i]) {
        analogWrite(KEY_PINS[i], p);
        lastPower[i] = p;
      }
    }
  }
}
