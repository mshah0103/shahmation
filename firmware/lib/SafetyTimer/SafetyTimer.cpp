
#include "SafetyTimer.h"

SafetyTimer::SafetyTimer() {
  lastMessage = 0;
}

void SafetyTimer::reset(unsigned long now) {
  lastMessage = now;
}

bool SafetyTimer::expired(unsigned long now) {
  // subtracts the times so it still works when the clock wraps around
  return now - lastMessage >= TIMEOUT_MS;
}
