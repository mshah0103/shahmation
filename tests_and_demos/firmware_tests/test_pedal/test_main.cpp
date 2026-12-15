// all test code was created with the help of tools

#include <unity.h>
#include "Pedal.h"

void setUp() {}
void tearDown() {}

void test_starts_up() {
  Pedal pedal;
  TEST_ASSERT_FALSE(pedal.isDown());
  TEST_ASSERT_EQUAL(0, pedal.power());
}

void test_press_then_hold() {
  Pedal pedal;
  pedal.press(1000);
  TEST_ASSERT_TRUE(pedal.isDown());
  TEST_ASSERT_EQUAL(PEDAL_PRESS_POWER, pedal.power());
  pedal.update(1000 + PEDAL_PRESS_MS - 1);
  TEST_ASSERT_EQUAL(PEDAL_PRESS_POWER, pedal.power());
  pedal.update(1000 + PEDAL_PRESS_MS);
  TEST_ASSERT_EQUAL(PEDAL_HOLD_POWER, pedal.power());
}

// checks that pressing twice doesnt start the pedal over
void test_press_again_while_down_does_nothing() {
  Pedal pedal;
  pedal.press(0);
  pedal.update(PEDAL_PRESS_MS);
  pedal.press(500);
  TEST_ASSERT_EQUAL(PEDAL_HOLD_POWER, pedal.power());
}

void test_release() {
  Pedal pedal;
  pedal.press(0);
  pedal.release();
  TEST_ASSERT_FALSE(pedal.isDown());
  TEST_ASSERT_EQUAL(0, pedal.power());
}

void test_hold_setting() {
  Pedal pedal;
  pedal.setHold(90);
  pedal.press(0);
  pedal.update(PEDAL_PRESS_MS);
  TEST_ASSERT_EQUAL(90, pedal.power());
}

void test_max_on_time() {
  Pedal pedal;
  pedal.press(0);
  pedal.update(PEDAL_MAX_ON_MS - 1);
  TEST_ASSERT_TRUE(pedal.isDown());
  pedal.update(PEDAL_MAX_ON_MS);
  TEST_ASSERT_FALSE(pedal.isDown());
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_starts_up);
  RUN_TEST(test_press_then_hold);
  RUN_TEST(test_press_again_while_down_does_nothing);
  RUN_TEST(test_release);
  RUN_TEST(test_hold_setting);
  RUN_TEST(test_max_on_time);
  return UNITY_END();
}
