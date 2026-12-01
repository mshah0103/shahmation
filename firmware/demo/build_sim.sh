#!/bin/bash
g++ -std=c++17 -I lib/Board -I lib/KeyChannel -I lib/KeySettings -I lib/Pedal -I lib/SafetyTimer \
  demo/board_demo.cpp lib/Board/Board.cpp lib/KeyChannel/KeyChannel.cpp lib/KeySettings/KeySettings.cpp \
  lib/Pedal/Pedal.cpp lib/SafetyTimer/SafetyTimer.cpp -o demo/board_sim && echo "Built demo/board_sim"
