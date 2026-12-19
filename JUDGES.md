# Burn Nothing – For the judges

Everything you need to check our working MVP, in one place.

**Try it now:** https://hadhi-bo.github.io/burn-nothing/app/ (works on a phone, no login, no install)
**Demo video (about 70 s):** [`media/burn-nothing-demo.mp4`](media/burn-nothing-demo.mp4)
**Full project write-up:** [`README.md`](README.md) · **User tests:** [`docs/testing.md`](docs/testing.md)

---

## 1. What is real and what is not

| Part | Status | Where to see it |
|---|---|---|
| **Burn Log app** (Arabic/English) | **Live and working.** All calculations, warnings, farmer report, sand test, checklist and burn history run in the browser. | [`app/index.html`](app/index.html), live link above |
| **Carbon estimate tool** (Python) | **Working**, with automatic checks. | [`tools/carbon_estimate.py`](tools/carbon_estimate.py), [`tools/test_carbon_estimate.py`](tools/test_carbon_estimate.py) |
| **User tests** | **Real.** 2 testers (an engineer and a student), recorded by role. | [`docs/testing.md`](docs/testing.md) |
| **Burn Box firmware** (ESP32) | **Written, not yet run on hardware.** | [`firmware/burn_box/burn_box.ino`](firmware/burn_box/burn_box.ino) |
| **Sensor log in `data/`** | **Simulated, not measured.** Made by a script so the tool can be run end to end. | [`data/simulated_run00.csv`](data/simulated_run00.csv), [`tools/make_simulated_log.py`](tools/make_simulated_log.py) |
| **Kiln and Burn Box hardware** | **Designed, not built.** No real burn has been done. | [`docs/design.md`](docs/design.md) |
| **Sand-test numbers in the demo video** | **Example numbers**, labelled as such in the video. | – |
| **Carbon value in AED** | **Estimate.** Uses a published average biochar removal-credit price; nothing is certified or sold. | README, sources section |

## 2. Hardware

There are **no hardware photos yet**, because the kiln and the Burn Box have not been built. We are not showing pictures of anything we haven't made.

What exists today:
- The kiln design: a mobile flame-curtain (Kon-Tiki type) steel cone, with starting dimensions and a safe burn procedure ([`docs/design.md`](docs/design.md), section 1).
- The Burn Box design: parts list, thermocouple positions and the ESP32 wiring table ([`docs/design.md`](docs/design.md), section 2).
- The Burn Box firmware (section 4 below).

Burns will only be done outdoors, supervised, with permission, and never at the venue.

## 3. How it works (data flow)

```mermaid
flowchart LR
    A[Farm palm waste<br/>fronds, dried] -->|weighed in| K[Flame-curtain kiln]
    K -->|biochar weighed out| L
    BB[Burn Box<br/>ESP32 + 3 thermocouples + load cell] -.->|CSV every 5 s<br/>planned| T[carbon_estimate.py]
    L[Burn Log app<br/>kiln operator's phone] -->|kg in, kg out,<br/>peak temp, smoke| C[Calculations<br/>yield, CO2, AED, kg per palm]
    C --> W[Warnings<br/>low/high yield, low temp, smoke,<br/>impossible inputs]
    C --> R[Farmer report<br/>Arabic + English]
    W --> R
    R -->|WhatsApp share link| F[Farmer]
    C --> H[My burns<br/>saved on the phone]
    H -->|CSV download| T
    S[Sand test cups<br/>dry and wet weights] --> L
    T --> V[Carbon record per burn<br/>for future credits]
```

### How the data is structured

**One burn** (saved in the browser's `localStorage` under `bn_runs`):
`{date, place, massIn, charOut, peak, smoke, notes, yieldPct, co2, aed}`. The first seven are typed in by the operator (`peak` is optional); the last three are calculated.

**CSV download** (one row per burn, opens in Excel with Arabic intact):
`date, place, mass_in_kg, char_out_kg, peak_c, smoke, yield_pct, co2_kg, value_aed_est, notes`

**Burn Box log** (one CSV per burn, printed by the firmware every 5 seconds):
`time_s, T1_C, T2_C, T3_C, mass_kg`. T1 is the bottom of the bed, T2 the middle and T3 the rim.

**Sand test:** 4 biochar levels (0, 1, 2, 4%) × 3 cups, each with a dry and a wet weight. The app averages the water held per level and compares it with plain sand.

## 4. Technical notes

### The app: `app/index.html`
- One HTML file with plain JavaScript. No framework, no server and no build step, so it runs from GitHub Pages or straight from the file.
- **Language:** every label is in the dictionary `T.en` / `T.ar`. `applyLang()` swaps the text and sets `dir="rtl"` for Arabic.
- **Calculations** (the same as the Python tool):
  - `CO2 = char_kg × 0.65 (carbon share) × 0.8 (permanence) × 44/12`
  - `AED = CO2_kg / 1000 × USD 136 × 3.6725`
  - Biochar per palm: `root zone soil = π (width/2)² × 0.2 m × 1500 kg/m³`, `× mix rate`
- **Checks:** `warnings()` flags yield under 10% or over 40%, temperature under 450 °C and heavy smoke. Input checks block impossible values (0 kg, more char than waste, over 5,000 kg) and hide the old result.
- **Farmer report:** `buildMessages()` writes the Arabic report first, then the English one, including the warnings. The WhatsApp button opens `wa.me/?text=…`, so the operator chooses who to send it to.
- **Storage:** `localStorage`, wrapped in try/catch, with an in-memory fallback.

**Run it:** open the live link, or download the repo and open `app/index.html` in any browser.

**Try these:**
1. 40 kg in, 10 kg out → 25% yield, about 19.1 kg CO2, about AED 9.5, and enough for 0.5 palms at 2%.
2. 40 kg in, 3 kg out → a low-yield warning, also in the farmer report.
3. 40 kg in, 50 kg out → an error, and no result is shown.
4. Press **العربية** → the whole app switches to Arabic, right to left.

### Carbon tool: `tools/`
```bash
cd tools
python test_carbon_estimate.py          # automatic checks -> "All checks passed."
python carbon_estimate.py --mass-in 40 --char-out 10 --log ../data/simulated_run00.csv
```
Expected output: yield 25.0%, CO2 stored 19.07 kg (the same as the app), and from the simulated log a peak bed temperature of about 627 °C and 42 min above 450 °C.
Needs only Python 3, no extra packages.

### Firmware: `firmware/burn_box/burn_box.ino`
- ESP32 (Arduino). Libraries: `Adafruit_MAX31855`, `HX711`.
- Reads 3 thermocouples over shared SPI (separate chip-select pins) and the load cell, and prints a CSV line every 5 s.
- Serial commands: `t` to tare the scale, `c` to print a raw reading for calibration, `s` to start a new run.
- **Not yet compiled on a board or tested on hardware.**

## 5. Novelty: what is new, and where to see it

Palm-waste biochar itself is **not** new. ICBA and HyveGeo already work on it in the UAE, and we say so in the README. What we add:

1. **A biochar method a small farm can use.** It doesn't need a factory. A mobile flame-curtain kiln goes to the farm and a local operator runs it ([`docs/design.md`](docs/design.md)).
2. **Every burn becomes a measured record.** The Burn Log and Burn Box record mass in and out and the temperature curve, which is the evidence a future carbon credit needs ([`app/index.html`](app/index.html), [`tools/`](tools/)).
3. **The farmer gets something useful, in Arabic, straight away**, not a dashboard. The report says what was saved, the warnings, what it is worth, and how much to put around each palm (`buildMessages()`, `mixCalc()` in the app).
4. **The farmer can test the result himself.** The sand test shows, with cups and a scale, how much more water biochar helps sand hold (Sand test tab).
5. **The app was rebuilt from what testers said.** It's now made for a kiln operator rather than the farmer, after both testers said farmers wouldn't log burns themselves ([`docs/testing.md`](docs/testing.md)).

## 6. Work history

The repo was built over several commits from Milestone 2 onwards: design and firmware, the app, changes after user tests, the Arabic version, the README, simulated data with checks, and this file. See the [commit history](https://github.com/Hadhi-bo/burn-nothing/commits/main).

## 7. Screenshots

| Log a burn | Farmer report (AR + EN) | My burns |
|---|---|---|
| ![Log a burn](media/screen-log-a-burn.jpg) | ![Farmer report](media/screen-farmer-report.jpg) | ![My burns](media/screen-my-burns.jpg) |
