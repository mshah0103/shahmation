
#ifndef BOARD_H
#define BOARD_H

#include "KeyChannel.h"
#include "KeySettings.h"
#include "Pedal.h"
#include "SafetyTimer.h"

const int MASTER = 0;
const int LOWEST_NOTE = 21;
const int HIGHEST_NOTE = 108;
const int MAX_LINE = 32;

class Board {
 public:
  Board(int boardNumber = 1);
  const char* feed(char c);
  const char* receive(const char* line);
  void update(unsigned long now);
  void allOff();
  void useSettings(KeySettings saved);
  KeySettings& settings();
  bool wantsSave();
  bool isMaster();
  bool hasNote(long note);
  bool isOn(int note);
  int onCount();
  int power(int channel);
  int pedalPower();
  bool pedalDown();
  int firstNote();
  int lastNote();

 private:
  void run(const char* word, long* n);

  int number;
  int first;
  int last;
  KeyChannel keys[NUM_KEYS];
  Pedal pedal;
  KeySettings keySettings;
  SafetyTimer timer;
  unsigned long now;
  bool saveWanted;
  char reply[48];
  char line[MAX_LINE + 1];
  int length;
  bool tooLong;
};

#endif
