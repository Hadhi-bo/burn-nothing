# Burn Nothing – For the judges

Everything you need to check our working MVP, in one place.

**Try it now:** https://hadhi-bo.github.io/burn-nothing/app/ (works on a phone, no login, no install)
**Demo video (about 1 min 50 s):** [`media/burn-nothing-demo.mp4`](media/burn-nothing-demo.mp4)
**Full project write-up:** [`README.md`](README.md) · **User tests:** [`docs/testing.md`](docs/testing.md)

---

## 1. What is real and what is not

| Part | Status | Where to see it |
|---|---|---|
| **Burn Log app** (Arabic/English) | **Live and working.** Works offline. Burn logging with a safety checklist, warnings, farmer report, cup (sand) test, farms, burn history and CSV export all run in the browser. Sample data is clearly labelled; judges can open the farmer view with one tap ("See the farmer view with sample data", or farm code SAMPLE-A). | [`app/`](app/), live link above |
| **Carbon estimate tool** (Python) | **Working**, with automatic checks. | [`tools/carbon_estimate.py`](tools/carbon_estimate.py), [`tools/test_carbon_estimate.py`](tools/test_carbon_estimate.py) |
| **User tests** | **Real.** 2 testers (an engineer and a student), recorded by role. | [`docs/testing.md`](docs/testing.md) |
| **Burn Box firmware** (ESP32) | **Written, not yet run on hardware.** | [`firmware/burn_box/burn_box.ino`](firmware/burn_box/burn_box.ino) |
| **Sensor log in `data/`** | **Simulated, not measured.** Made by a script so the tool can be run end to end. | [`data/simulated_run00.csv`](data/simulated_run00.csv), [`tools/make_simulated_log.py`](tools/make_simulated_log.py) |
| **Kiln and Burn Box hardware** | **Designed, not built.** No real burn has been done. | [`docs/design.md`](docs/design.md) |
| **App data in the demo video** | **Sample data**, labelled as such in the app and in the video. The voice-over is AI-generated. | [`media/burn-nothing-demo.mp4`](media/burn-nothing-demo.mp4) |
| **Carbon value in AED** | **Estimate, in the README only.** Uses a published average biochar removal-credit price; nothing is certified or sold. The app shows no money values. | README, sources section |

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

**Cup (sand) test:** one or more pairs of cups, plain sand and sand mixed with biochar, each weighed dry and wet. The app shows how much more water the biochar cup held.

## 4. Technical notes

### The app: `app/`
- Plain HTML, CSS and JavaScript: `index.html`, `app.js` (logic), `i18n.js` (Arabic and English text), `app.css`, and `sw.js` (a service worker so it works offline). No framework, no server and no build step.
- **Language:** Arabic first, with English; the language button switches every label and sets right-to-left for Arabic.
- **Calculations** (the same as the Python tool):
  - `CO2 = char_kg × 0.70 (carbon share) × 44/12 × 0.74 (share assumed to stay stable in soil)`, shown as an estimate
  - Biochar per palm: a **2 kg starter dose** (a planning assumption to test on farms). A full 2% mix in the root zone would be about 18.8 kg per palm.
- **Checks:** a burn cannot be saved until every safety checklist item is ticked. Warnings for yield under 10% or over 35%, temperature under 450 °C or over 800 °C, heavy smoke, and very small loads. Input checks block impossible values (0 kg, biochar equal to or more than the waste, over 5,000 kg).
- **Farmer report:** Arabic or English, including the warnings, biochar per palm and the benefit in plain words; sent on WhatsApp, copied or printed.
- **Storage:** on the device (`localStorage`). Sample data is labelled everywhere and can be hidden.

**Run it:** open the live link, tap **Try it with sample data**, or download the repo and open `app/index.html`.

**Try these:**
1. Log a burn: 40 kg in, 10 kg out → 25% yield, about 19 kg CO₂ (estimate), and enough for 5 palms at 2 kg each.
2. 40 kg in, 3 kg out → a low-yield warning, also in the farmer report.
3. 40 kg in, 50 kg out → an error, and the burn can't be saved.
4. Press **العربية** → the whole app switches to Arabic, right to left.

### Carbon tool: `tools/`
```bash
cd tools
python test_carbon_estimate.py          # automatic checks -> "All checks passed."
python carbon_estimate.py --mass-in 40 --char-out 10 --log ../data/simulated_run00.csv
```
Expected output: yield 25.0%, CO2 stored 18.99 kg (the same as the app), and from the simulated log a peak bed temperature of about 627 °C and 42 min above 450 °C.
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

| Operator home (sample data) | Log a burn, step 1 of 4 | Farmer report (sample data) |
|---|---|---|
| ![Operator home](media/screen-dashboard.jpg) | ![Log a burn](media/screen-log-a-burn.jpg) | ![Farmer report](media/screen-farmer-report.jpg) |
