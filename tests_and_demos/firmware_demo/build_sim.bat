@echo off
REM all demo code was created with the help of tools
cd /d "%~dp0..\..\firmware"
g++ -std=c++17 -I lib/Board -I lib/KeyChannel -I lib/KeySettings -I lib/Pedal -I lib/SafetyTimer ../tests_and_demos/firmware_demo/board_demo.cpp lib/Board/Board.cpp lib/KeyChannel/KeyChannel.cpp lib/KeySettings/KeySettings.cpp lib/Pedal/Pedal.cpp lib/SafetyTimer/SafetyTimer.cpp -static -o ../tests_and_demos/firmware_demo/board_sim.exe && echo Built tests_and_demos\firmware_demo\board_sim.exe
