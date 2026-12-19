# Burn Nothing

**Environment project – Al Dhafra, UAE**

Al Dhafra's date farms burn or dump their palm waste. Burn Nothing turns that waste into **biochar** on the farm instead, with a low-cost flame-curtain kiln. The biochar goes back into the same salty, sandy soil to help it hold water, and every burn is measured, so the farmer can be rewarded for not burning instead of fined for burning.

- **Final submission (Team Al-Waha):** [`SUBMISSION.md`](SUBMISSION.md): demo video, pitch deck, what already exists, AI tools
- **For the judges (what works, what is real, how to run it):** [`JUDGES.md`](JUDGES.md)
- **Try it (live):** https://hadhi-bo.github.io/burn-nothing/app/
- **Demo video:** [`media/burn-nothing-demo.mp4`](media/burn-nothing-demo.mp4)
- **User tests:** [`docs/testing.md`](docs/testing.md)
- **Kiln and sensor design:** [`docs/design.md`](docs/design.md)

---

## 1. The problem

**What we are protecting:** the soil and water of Al Dhafra's date farms, and the air around them.

**What threatens it:**
- **Palm waste is burned on farms.** The UAE produces about 500,000 tonnes of palm waste a year [1]. Burning it on farms is illegal and is enforced in this region: in one inspection week in Madinat Zayed and Mahadir Liwa, inspectors fined 30 farmers for burning waste [2].
- **The same farms are losing their soil to salt.** Abu Dhabi's soil survey found average soil salinity of 8–16 dS/m (highly saline), date palms losing about half their yield, and about 8,000 farms abandoned because of salinity [3]. Sandy soil holds very little water, so farms over-irrigate with salty groundwater.

**Who it's for:** small and family date farmers in Liwa and Madinat Zayed, and the workers who run their farms.

## 2. What we built and how it works

**The idea:** one machine for two problems. Palm waste goes into a mobile flame-curtain kiln on the farm. The flame on top burns off the smoke and gases from the layer below, so it runs much cleaner than an open fire and needs no outside fuel [4]. The biochar goes back into the soil around the palms, where it helps sandy soil hold water. Each burn is logged, so the carbon it locks away can be estimated and, later, sold as a carbon-removal credit.

**The Burn Log app (working MVP):** https://hadhi-bo.github.io/burn-nothing/app/

Built for the **kiln operator**: the operator logs the burn, and the farmer receives the report.
1. **Log a burn** in four steps: safety checklist (every item must be ticked), weights, fire and smoke, review. The app shows the yield and the estimated CO₂ kept out of the air, and warns about bad burns (low or high yield, low or high temperature, heavy smoke) and impossible weights.
2. **Biochar per palm:** a 2 kg starter dose per palm (a planning assumption to test on farms), and how many palms this burn covers.
3. **Report for the farmer**, in Arabic or English, with any warnings and the benefit in plain words, sent on WhatsApp.
4. **Cup (sand) test:** compares how much water sand holds with and without biochar.
5. **Farms and safety checklist:** farm records by code, and the checks before and during a burn.
6. **Burns, dashboard and CSV export.** Farmers can open their own farm's view with a farm code; judges can tap "See the farmer view with sample data".

The whole app switches between **Arabic and English**, with plain-language labels.

**The hardware (designed, not built yet):**
- **Kiln:** a steel cone about 1.0 m wide at the top, 0.3 m at the base and 0.5 m deep, on a wheeled stand that tips to unload.
- **Burn Box:** an ESP32 with three K-type thermocouples and a load cell that logs the temperature and mass of every burn.
- Design, wiring and firmware are in [`docs/design.md`](docs/design.md) and [`firmware/`](firmware/). The same calculation as the app is in [`tools/carbon_estimate.py`](tools/carbon_estimate.py).

## 3. How real people tested it

Full records: [`docs/testing.md`](docs/testing.md)

| Tester (role) | What they did | What they said | What we changed |
|---|---|---|---|
| Engineer | Logged two burns (40→10 kg and 40→3 kg), read the farmer message, did the sand test, read the checklist | Inputs simple, warning shown correctly. But the low-yield warning wasn't in the farmer message, it wasn't clear if all sand-test rows were needed, and the CO₂ figure could confuse farmers. Asked for biochar per palm, a clear benefit, and a native Arabic check | Warnings, temperature and smoke now in the message; CO₂ labelled as an estimate; sand test explains partial entry and has step-by-step instructions; biochar-per-palm guide; benefit shown in plain words |
| Student | Logged a burn (40→3 kg), read the farmer message, looked at the sand test | Got the right result (7.5% yield, low-yield warning). But "dry kg" and "peak bed temperature" were hard to understand, the sand test needs the cup method explained, and a farmer won't log burns himself. Suggested an operator logs and the farmer gets the result; asked for a clear benefit and Arabic first | Plain labels; full Arabic version; step-by-step sand test; app rebuilt for a kiln operator; benefit in plain words |

**What we learned**
1. **The farmer report is the product.** Anything the app knows about a burn must reach the farmer, not stay on screen.
2. **Farmers won't log burns themselves.** The app is now built for a kiln operator, and the farmer gets the report.
3. **Farmers need to see a benefit**, so the farmer report now shows the benefit in plain words and how much biochar to mix in per palm.
4. **Plain words matter more than precision**, so the labels were rewritten and the app is now in Arabic and English.

## 4. Changes since Milestone 3

| Feedback | Change |
|---|---|
| Low-yield warning not in the farmer message | All burn warnings, yield, temperature and smoke now go into the report (AR + EN) |
| "Dry kg" and "peak bed temperature" too technical | Labels rewritten in plain words ("weigh it after it has dried in the sun", "hottest temperature in the kiln") |
| Needs to be Arabic-first | Full Arabic/English switch for the whole app, and the report puts Arabic first |
| Farmers need to see the benefit | Benefit in plain words and biochar per palm in the farmer report (a carbon value in AED is kept as a README estimate only) |
| How much biochar per palm? | New guide: biochar per palm and how many palms each burn covers |
| Sand test only makes sense if explained | Step-by-step instructions, and a note that partial entry is fine |
| Checks for unrealistic inputs | Errors for zero biochar and more than 5,000 kg; warnings for more than 200 kg or less than 1 kg per burn |
| A farmer won't log burns himself | App reframed for a kiln operator, with the farmer receiving the report |
| CO₂ could confuse farmers | Labelled clearly as an estimate, not a certified figure |

## 5. What's new about it (novelty)

**What already exists, honestly:**
- Biochar from date palm waste is known to help sandy soil hold water, **in the lab**. A Masdar Institute study found soil with frond biochar could hold up to 40% more water [8]. A 2024 study found 1%, 3% and 5% date-palm biochar raised sandy soil's water retention by about 37%, 34% and 30% in soil columns [9]. Neither is a field result on a working farm; that is the gap we want to fill.
- ICBA has an on-farm system with two drums that turns dried fronds into biochar at about 350 °C over 2+ hours [5].
- The Abu Dhabi startup HyveGeo makes biochar from palm waste and mixes it into desert sand [6].
- Desert Board (formerly Talah Board) turns palm fronds into building boards at factory scale, a different use of the same waste [1].

**What is new in Burn Nothing:**
- **It goes to the farm, not the other way round.** A small, mobile, no-fuel flame-curtain kiln means the waste never has to be collected and transported.
- **Every burn is measured.** The Burn Box and Burn Log give each batch a temperature and mass record, which is the evidence a carbon credit needs.
- **It turns a fine into income.** The farmer report shows what the burn saved and what it could be worth, in Arabic, on WhatsApp.
- **It's built for a local operator,** so a young person from Liwa can run burns for several farms.

## 6. Feasibility and impact

**Who runs it:** a trained local kiln operator (for example a young person from Liwa) visits farms with the mobile kiln, runs the burn, logs it in the app, and sends the farmer the report.

**Estimated costs (to confirm with quotes):**
| Item | Estimated cost (AED) |
|---|---|
| Steel cone kiln on a wheeled stand (fabricated) | 800–1,500 |
| Burn Box (ESP32, 3 thermocouples and boards, load cell, box, battery) | 350–500 |
| Safety kit (extinguisher, gloves, face shield) | 200–300 |
| **Total per kit** | **about 1,350–2,300** |

**What one tonne of palm waste gives (estimate, at a 25% yield):** about 250 kg of biochar, about 475 kg of CO₂ kept out of the air, and about AED 237 if sold as a carbon-removal credit at the 2026 average biochar price (about USD 136 per tonne of CO₂) [7]. Selling real credits needs a recognised method and lab tests, so this is a later step. The first value to farmers is avoiding fines and improving their soil.

**Who benefits:**
- **farmers:** a legal way to get rid of waste, and better soil;
- **local operators:** paid work;
- **the region:** less smoke and less pressure on salty groundwater.

## 7. Honest status

- **Working:** the Burn Log app (all six parts above), in Arabic and English. The calculation is also in a tested Python tool.
- **Designed, not built yet:** the steel kiln and the Burn Box hardware. **No real burn has been done yet**, and the CO₂ and AED figures are estimates.
- **Safety:** burns only outdoors, supervised, with fire equipment, and never at the demo venue. We will ask the relevant authority before burning on any farm.

## Repository structure

| Path | What it is |
|---|---|
| `app/index.html` | The Burn Log app (working MVP) |
| `media/burn-nothing-demo.mp4` | Demo video of the app |
| `docs/design.md` | Kiln design, Burn Box wiring, carbon method, test protocols, safety, run sheet |
| `docs/testing.md` | Test script, questions and the record of every test |
| `firmware/burn_box/burn_box.ino` | Burn Box firmware (ESP32) |
| `tools/carbon_estimate.py` | Carbon estimate tool (same method as the app) |
| `data/` | Burn logs and test results, added as tests run |

## Sources

1. Eye of Riyadh, "Cash for palm waste initiative announced at Dibba palm exhibition": https://www.eyeofriyadh.com/news/details/cash-for-palm-waste-initiative-announced-at-dibba-palm-exhibition
2. The National, "Abu Dhabi food authority inspection counters the burning of agricultural waste": https://thenationalnews.com/uae/health/abu-dhabi-food-authority-inspection-counters-the-burning-of-agricultural-waste-1.248884
3. Abu Dhabi soil salinity survey, FAO Global Symposium on Salt-Affected Soils (2023): https://fao.org/fileadmin/user_upload/GSP/GSOWA23/GSOWA23_Presentations/DAY_2/Theme2-03-_Bayan_Athamneh-GSOWA23-_Abu_Dhabi_s_Integrated_Approach.pdf
4. "Emissions and char quality of flame-curtain 'Kon Tiki' kilns for farmer-scale charcoal/biochar production" (dataset): https://datadryad.org/dataset/doi:10.5061/dryad.58m67
5. ICBA, Biochar production system: https://iiqp.biosaline.org/sites/default/files/technology_innovation_biochar_production_system_web.pdf
6. MENA Startup Digest, HyveGeo: https://menastartupdigest.com/?p=47044
7. Regreener, "Carbon removal credit prices 2026": https://www.regreener.earth/blog/carbon-removal-credit-prices
8. The National, "From palm waste to crop yields" (Masdar Institute study): https://www.thenationalnews.com/uae/environment/from-palm-waste-to-crop-yields-1.327854
9. Alghamdi et al., "Date Palm Waste-Derived Biochar for Improving Hydrological Properties of Sandy Soil," Sustainability (MDPI), 2024: https://doi.org/10.3390/su162411081

## Use of AI tools

We used Claude (Anthropic) to help with research, writing and code. All testing, building and field work is done by the team.
