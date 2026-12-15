# Burn Nothing

**Environment project – Al Dhafra, UAE**

Turning the palm waste that Al Dhafra's date farms burn or dump into biochar, made on the farm, that goes back into the same salty, sandy soil to help it hold water. Every burn is measured, so the carbon it locks away can be verified.

## The problem

- **Place:** the date farms of Liwa and Madinat Zayed, Al Dhafra.
- **People:** small and family date farmers and the workers who run their farms.
- **Problem:** every year these farms produce large amounts of palm waste (fronds and trimmings), with few affordable ways to get rid of it. Much of it ends up dumped or burned on the farm, which causes smoke and emissions and leads to fines. The same farms are losing productivity to salty, sandy soil that holds little water.

## What we are building

1. **The kiln:** a low-cost, mobile flame-curtain ("Kon-Tiki" type) kiln that turns dry palm waste into biochar on the farm. It burns off its own gases and needs no outside fuel.
2. **The Burn Box:** an ESP32 sensor box with thermocouples and a load cell. It logs each burn's temperature curve and the mass in and out, giving every batch a verifiable record.
3. **The proof tests:** side-by-side experiments showing how biochar changes water holding, evaporation and seedling survival in local sand watered with salty water.
4. **The farmer message:** after each burn, the farmer gets a plain message saying what was made, how much carbon was locked away, and what to do with the char.

## How this differs from existing work

Biochar from date palm waste has already been shown to work in UAE soil by research centres and startups. What we focus on is the *last mile*: turning the waste into biochar **on the farm**, in a way a farmer can run themselves, **with every burn measured**, so the farmer is rewarded for not burning instead of fined for burning.

## Repository structure

| Path | What it is |
|---|---|
| `app/index.html` | **Burn Log app (working core):** log a burn, yield + CO2 estimate, farmer report in English and Arabic, sand-test comparison, burn checklist. Live: https://hadhi-bo.github.io/burn-nothing/app/ |
| `docs/design.md` | Kiln design, Burn Box design, carbon estimate method, test protocols, safety |
| `docs/testing.md` | User test script, questions and record of tests |
| `firmware/burn_box/burn_box.ino` | Burn Box firmware (ESP32): thermocouples + load cell, CSV logging |
| `tools/carbon_estimate.py` | Turns a burn log (mass in/out) into yield and estimated CO2 stored |
| `data/` | Burn logs and test results (filled in as tests run) |

## Status

- [x] Problem defined and checked against local sources
- [x] Kiln design (first version) and test protocols written
- [x] Burn Box firmware v0.1 written
- [x] Carbon estimate tool written and tested on an example
- [x] Burn Log app: working core for logging burns, reporting to farmers and comparing sand tests
- [ ] User tests with at least 2 real people (see `docs/testing.md`)
- [ ] Parts bought and Burn Box assembled
- [ ] First test burn (supervised, safe outdoor site)
- [ ] Water-holding and salt tests on real sand + biochar
- [ ] Farm visit and feedback from real farmers (Milestone 3)

## Safety

Test burns are done only outdoors, under supervision, with fire safety equipment, and never inside the demo venue. We will ask the relevant authority before any burn on a farm.

## Use of AI tools

We used Claude (Anthropic) to help with research, writing and code drafts. All testing, building and field work is done by the team.
