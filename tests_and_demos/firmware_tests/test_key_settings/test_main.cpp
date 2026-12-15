// all test code was created with the help of tools

#include <unity.h>
#include <string.h>
#include "KeySettings.h"

void setUp() {}
void tearDown() {}

void test_defaults() {
  KeySettings settings;
  TEST_ASSERT_TRUE(settings.isValid());
  TEST_ASSERT_EQUAL(STRIKE_MIN, settings.strike(0));
  TEST_ASSERT_EQUAL(HOLD_POWER, settings.hold(15));
  TEST_ASSERT_EQUAL(PEDAL_HOLD_POWER, settings.pedalHold());
}

void test_set_checks_values() {
  KeySettings settings;
  TEST_ASSERT_TRUE(settings.set(3, 110, 0));
  TEST_ASSERT_EQUAL(110, settings.strike(3));
  TEST_ASSERT_EQUAL(0, settings.hold(3));
  TEST_ASSERT_FALSE(settings.set(3, 0, 40));
  TEST_ASSERT_FALSE(settings.set(3, 90, MAX_HOLD + 1));
  TEST_ASSERT_FALSE(settings.set(16, 90, 40));
  TEST_ASSERT_FALSE(settings.set(-1, 90, 40));
  TEST_ASSERT_EQUAL(110, settings.strike(3));
}

void test_pedal_hold_checks_values() {
  KeySettings settings;
  TEST_ASSERT_TRUE(settings.setPedalHold(MIN_PEDAL_HOLD));
  TEST_ASSERT_FALSE(settings.setPedalHold(MIN_PEDAL_HOLD - 1));
  TEST_ASSERT_FALSE(settings.setPedalHold(256));
  TEST_ASSERT_EQUAL(MIN_PEDAL_HOLD, settings.pedalHold());
}

// checks that an empty board wont load blank settings
void test_blank_memory_is_not_valid() {
  KeySettings settings;
  memset((void*)&settings, 0xFF, sizeof(settings));
  TEST_ASSERT_FALSE(settings.isValid());
  settings.reset();
  TEST_ASSERT_TRUE(settings.isValid());
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_defaults);
  RUN_TEST(test_set_checks_values);
  RUN_TEST(test_pedal_hold_checks_values);
  RUN_TEST(test_blank_memory_is_not_valid);
  return UNITY_END();
}
