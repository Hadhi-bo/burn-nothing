# Burn Nothing – Design v0.1

This is the first working design. The numbers are starting values that will change after the first test burns.

---

## 1. Kiln: mobile flame-curtain cone

### Why a flame curtain
In a flame-curtain kiln, feedstock goes into an open cone in layers. The flame on top burns off the gases rising from the layer underneath, so:
- no outside fuel is needed once it's lit,
- far less smoke than an open pile fire,
- it's simple enough for a farm to run, with no sealed pressure vessel.

### Starting dimensions (v0.1)

| Parameter | Value | Note |
|---|---|---|
| Top diameter | 1.0 m | Wide enough to take cut frond pieces |
| Bottom diameter | 0.3 m | |
| Depth | 0.5 m | Wall angle roughly 55° from horizontal |
| Wall material | 3 mm mild steel sheet | 2 mm if the workshop can only roll thinner sheet |
| Frame | Steel angle stand, about 0.4 m high | Keeps the cone off the sand, lets air in at the base |
| Tipping | Pivot pins on two sides | To dump the char after quenching |
| Mobility | Two wheels and a handle | One or two people can move it around the farm |
| Approx. volume | about 0.15 m³ | Small enough to build and test fast |

### Fast test before fabrication
A cone-shaped pit dug into compact, damp sand (same dimensions) works as a flame-curtain kiln with no fabrication. This lets us test the burning method in the first days while the steel cone is being made.

### Running a burn (procedure)
1. **Prepare the feedstock:** dry palm fronds cut into pieces of 30 cm or less. Weigh the whole batch (mass in).
2. **Light:** a small layer of dry pieces at the bottom.
3. **Add in layers:** add the next thin layer only when the top of the previous one is glowing and covered in ash. Keep the flame on top steady.
4. **Watch:** the flame should be mostly clear with little smoke. Heavy white or grey smoke means the layer was too thick or too wet.
5. **Quench:** when the cone is full and the last layer is glowing, quench with water (spray from the top, then flood).
6. **Unload and weigh:** tip the cone, drain, spread to dry, weigh the dry char (mass out).
7. **Log everything** with the Burn Box (section 2) and the run sheet (section 6).

---

## 2. Burn Box (sensor box)

### Parts

| Part | Qty | Purpose |
|---|---|---|
| ESP32 dev board | 1 | Controller, WiFi, logging |
| K-type thermocouple (high-temp, stainless sheath) | 3 | Temperature at three heights in the cone |
| MAX31855 thermocouple amplifier board | 3 | Reads each thermocouple (to about 1,000 °C+) |
| Load cell (50 kg) + HX711 amplifier | 1 set | Weighs feedstock batches and char |
| microSD card module (optional) | 1 | Stores logs without a laptop |
| 18650 battery pack / power bank | 1 | Field power |
| Heat-proof box + high-temp cable | 1 | Keeps electronics away from the heat |

### Thermocouple positions
- **T1:** near the bottom, 10 cm above the base
- **T2:** halfway up the cone
- **T3:** about 5 cm below the rim (flame zone)

These show whether the char is reaching proper pyrolysis temperatures (target roughly 450–700 °C in the bed) and how the heat moves up as layers are added.

### Wiring (SPI shared, separate chip-select pins)

| Signal | ESP32 pin |
|---|---|
| MAX31855 SCK (all three) | GPIO 18 |
| MAX31855 SO / MISO (all three) | GPIO 19 |
| MAX31855 #1 CS | GPIO 5 |
| MAX31855 #2 CS | GPIO 17 |
| MAX31855 #3 CS | GPIO 16 |
| HX711 DOUT | GPIO 32 |
| HX711 SCK | GPIO 33 |
| Power | 3.3 V and GND to all boards |

Firmware: `firmware/burn_box/burn_box.ino`.

### Output
A CSV line every 5 seconds:
`time_s, T1_C, T2_C, T3_C, mass_kg`

This gives a temperature curve per run, plus mass in and out, so every batch has a record.

---

## 3. Carbon estimate method

For each burn:

- **Yield (%)** = dry char mass / dry feedstock mass × 100
- **Carbon in char (kg)** = char mass × carbon fraction
- **CO2 stored (kg)** = carbon in char × permanence factor × 44/12

| Assumption | Starting value | How we'll confirm |
|---|---|---|
| Carbon fraction of the char | 0.70 | Lab analysis of a sample |
| Permanence factor (share still stored after about 100 years) | 0.74 | Literature value for char made above about 450 °C. Will be confirmed by the temperature logs |
| 44/12 | 3.667 | Converts carbon mass to CO2 mass |

Tool: `tools/carbon_estimate.py`.

These are working estimates, not certified credits. Certification would need a recognised methodology and lab tests.

---

## 4. Test protocols

### Test A: water holding (side-by-side)
- **Sand:** local desert or Liwa sand, dried and sieved (under 2 mm).
- **Biochar:** crushed and sieved (under 2 mm).
- **Treatments (by dry weight):** 0%, 2%, 4% and 6% biochar.
- **Repeats:** 3 cups per treatment (12 cups in total), each 500 g, with holes in the bottom.

Steps:
1. Weigh each dry cup with its mix.
2. Water slowly until it drains from the bottom. Cover the top and let it drain for 24 hours.
3. Weigh again. Water held = (wet – dry) / dry × 100%.
4. Then put the cups uncovered in the same sunny spot and weigh them every day for 5–7 days to measure evaporation loss.

### Test B: salt and pH of the biochar
- Mix 1 part biochar with 10 parts distilled water by weight, shake for 30 minutes, let it settle.
- Measure EC (salinity) and pH with a meter.
- If EC is high, rinse the char and test again. The goal is to make sure the char doesn't add salt to soil that's already salty.

### Test C: seedlings under salty water
- Two sets of pots: plain sand, and sand with the best biochar ratio from Test A.
- Fast-growing seeds (barley or radish), the same number per pot.
- Water both with salty water (for example 5 g of table salt per litre).
- Over 7–10 days, record germination count, height and survival. Take photos every day at the same time.

### Test D: kiln runs
- At least 3 runs, each with a full run sheet (section 6).

---

## 5. Safety rules
- Burns happen outdoors only, in an open sand area away from buildings, vehicles, dry vegetation and fuel.
- At least two people present and one supervisor. Fire extinguisher, water and a shovel on site.
- Heat gloves, face shield, long sleeves and closed shoes.
- No burns in strong wind.
- Fully quench and check for hot spots before leaving.
- No burning on any farm without asking the relevant authority first.

---

## 6. Run sheet (one per burn)

| Field | Value |
|---|---|
| Date / time / location | |
| Feedstock type and condition (dry or wet, piece size) | |
| Mass in (kg) | |
| Start time / end time | |
| Peak T1 / T2 / T3 (°C) | |
| Smoke observations | |
| Water used to quench (L) | |
| Dry char mass out (kg) | |
| Yield (%) | |
| Estimated CO2 stored (kg) | |
| Notes / problems | |
