
#ifndef PEDAL_H
#define PEDAL_H

const int PEDAL_PRESS_POWER = 255;
const unsigned long PEDAL_PRESS_MS = 150;
const int PEDAL_HOLD_POWER = 150;
const unsigned long PEDAL_MAX_ON_MS = 300000;

class Pedal {
 public:
  Pedal();
  void setHold(int power);
  void press(unsigned long now);
  void update(unsigned long now);
  void release();
  int power();
  bool isDown();

 private:
  bool down;
  bool pressing;
  int currentPower;
  int holdPower;
  unsigned long startTime;
};

#endif
