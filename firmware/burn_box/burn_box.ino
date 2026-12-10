/*
  Burn Nothing - Burn Box firmware v0.1
  Board: ESP32 dev board

  Reads three K-type thermocouples (MAX31855) and one load cell (HX711),
  then prints one CSV line every LOG_INTERVAL_MS:
    time_s,T1_C,T2_C,T3_C,mass_kg

  Libraries (Arduino Library Manager):
    - "Adafruit MAX31855 library" by Adafruit
    - "HX711" by Bogdan Necula (bogde)

  Serial commands (115200 baud):
    t  -> tare the scale (zero it with nothing on it)
    c  -> calibration helper: prints raw reading, put a known mass on first
    s  -> start a new run (resets the clock, prints the CSV header)
*/

#include <SPI.h>
#include <Adafruit_MAX31855.h>
#include <HX711.h>

// ---- Pins (see docs/design.md) ----
const int PIN_SCK  = 18;
const int PIN_MISO = 19;
const int PIN_CS1  = 5;
const int PIN_CS2  = 17;
const int PIN_CS3  = 16;
const int PIN_HX_DOUT = 32;
const int PIN_HX_SCK  = 33;

// ---- Settings ----
const unsigned long LOG_INTERVAL_MS = 5000;
// Set this after calibration: raw units per kg (found with the 'c' command).
float SCALE_FACTOR = 21500.0;

Adafruit_MAX31855 tc1(PIN_SCK, PIN_CS1, PIN_MISO);
Adafruit_MAX31855 tc2(PIN_SCK, PIN_CS2, PIN_MISO);
Adafruit_MAX31855 tc3(PIN_SCK, PIN_CS3, PIN_MISO);
HX711 scale;

unsigned long runStartMs = 0;
unsigned long lastLogMs = 0;

// Returns temperature in C, or NAN if the thermocouple is disconnected/faulty.
float readTC(Adafruit_MAX31855 &tc) {
  double c = tc.readCelsius();
  if (isnan(c)) return NAN;
  return (float)c;
}

void printHeader() {
  Serial.println("time_s,T1_C,T2_C,T3_C,mass_kg");
}

void startRun() {
  runStartMs = millis();
  lastLogMs = 0;
  Serial.println("# new run");
  printHeader();
}

void handleSerial() {
  if (!Serial.available()) return;
  char cmd = Serial.read();
  if (cmd == 't') {
    scale.tare(20);
    Serial.println("# scale tared");
  } else if (cmd == 'c') {
    long raw = scale.read_average(20) - scale.get_offset();
    Serial.print("# raw reading (minus tare): ");
    Serial.println(raw);
    Serial.println("# SCALE_FACTOR = raw / known_mass_kg");
  } else if (cmd == 's') {
    startRun();
  }
}

void setup() {
  Serial.begin(115200);
  delay(500);

  tc1.begin();
  tc2.begin();
  tc3.begin();

  scale.begin(PIN_HX_DOUT, PIN_HX_SCK);
  scale.set_scale(SCALE_FACTOR);
  scale.tare(20);

  Serial.println("# Burn Box v0.1 ready. Commands: t=tare, c=calibrate, s=start run");
  startRun();
}

void loop() {
  handleSerial();

  unsigned long now = millis();
  if (now - lastLogMs >= LOG_INTERVAL_MS || lastLogMs == 0) {
    lastLogMs = now;

    float t1 = readTC(tc1);
    float t2 = readTC(tc2);
    float t3 = readTC(tc3);
    float kg = scale.is_ready() ? scale.get_units(5) : NAN;
    float elapsed = (now - runStartMs) / 1000.0;

    Serial.print(elapsed, 0);  Serial.print(',');
    Serial.print(t1, 1);       Serial.print(',');
    Serial.print(t2, 1);       Serial.print(',');
    Serial.print(t3, 1);       Serial.print(',');
    Serial.println(kg, 2);
  }
}
