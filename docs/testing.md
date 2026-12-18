# Burn Nothing – User testing (Milestone 3)

## What is being tested

The **working core** today is the **Burn Log app** (`app/index.html`):
1. **Log a burn:** enter the palm waste in and biochar out. The app calculates yield and estimated CO2 stored, flags problems (low or high yield, low temperature, heavy smoke) and writes a report for the farmer in English and Arabic, which can be sent on WhatsApp.
2. **Sand test:** enter the cup weights from the water-holding test. The app compares sand with and without biochar.
3. **Burn checklist:** safety checks before lighting, and the steps during the burn.
4. **My burns:** saved burns on the device, with totals and a CSV download.

Live link: https://hadhi-bo.github.io/burn-nothing/app/

## Who should test

At least 2 real people. Good testers, in order:
1. A farmer or farm worker (the real user of the report).
2. Someone who has burned or cleared palm waste.
3. An engineering or agriculture student or lecturer (checks the method and numbers).

Record each tester's **role only**, not their full name.

## Test script (about 10 minutes per person)

Give the tester a phone with the link open. Don't help unless they're stuck, and note where they get stuck.

1. "Imagine you just turned 40 kg of dry palm fronds into 10 kg of biochar. Log it." (Tab 1)
2. "Read the message the farmer would get. Is it clear? Would a farmer understand it?" Show both English and Arabic.
3. "Now try 40 kg in and 3 kg out. What does the app tell you?" (It should warn about low yield.)
4. "Open the Sand test tab and enter: plain sand cups 500→590, 500→585, 500→595, 2% cups 500→640, 500→630, 500→650. What does it say?"
5. "Look at the Burn checklist. Is anything missing or wrong for a real farm?"
6. Ask the questions below.

**Optional physical test (if you have 1–2 hours):** crushed BBQ lump charcoal can stand in for biochar. Mix 0% and 4% by weight into 500 g of dry sand in cups with holes, water until they drain, cover, wait at least 1 hour, weigh, and enter the real numbers in the Sand test tab. Note in the results that charcoal was used as a stand-in for palm biochar.

## Questions to ask

1. What was confusing or hard to use?
2. Would you (or a farmer you know) actually use this after a burn? Why or why not?
3. Is the farmer message useful? What would you change or add?
4. What do farmers around you do with palm waste today?
5. Would being paid for not burning (through carbon credits) change what farmers do?
6. What is the one thing we should fix first?

## Record of tests

Fill in one row per tester, straight after the test.

| # | Role | Date | What they did | What worked | What was hard / wrong | What they suggested | What we changed |
|---|---|---|---|---|---|---|---|
| 1 | Engineer | 15 Dec 2026 | Logged burns (40→10 kg and 40→3 kg), read the farmer message, did the sand test with 0% and 2% cups, looked at the checklist | Simple inputs, instant yield feedback, low-yield warning shown correctly, short bilingual message with a clear next step, Compare worked with only some rows filled | Not clear whether all 24 sand-test fields must be filled; low-yield warning appeared on screen but not in the farmer message; data stays only on the device; CO2 figure could confuse farmers | Put the low-yield warning in the farmer message; add how much biochar per palm; include smoke and peak temperature in the message; label CO2 as an estimate; have a native speaker check the Arabic; show a clear benefit (money or soil) | Warning now included in the message (EN + AR); peak temperature, smoke and yield added to the message; CO2 labelled as an estimate; sand test now says 0% plus one level is enough |
| 2 | Student | Dec 2026 (before 15 Dec) | Logged a burn with 40 kg in and 3 kg out, read the farmer message, looked at the sand test | Got the expected result: 7.5% yield, about 5.7 kg CO2, and the low-yield warning | Found "dry kg" and "peak bed temperature" hard to understand; the sand test only makes sense if someone explains the cup method first; doubted a farmer would log burns himself | An operator logs the burn and the farmer receives the result; show what the farmer gains (money or soil); make the app Arabic-first | Plain labels ("Weigh it after it has dried in the sun", "Hottest temperature in the kiln"); full Arabic version; step-by-step sand test; app rebuilt for a kiln operator; value in AED (v0.3, 18 Dec) |

Note: tester 2's notes come from the team's test summary written for Milestone 3. Tester 1 also asked for a check on impossible inputs (more biochar out than waste in); this was added.

## What we learned

1. **The farmer message is the product.** Anything the app knows (a bad burn, smoke, temperature) must be in the message, not just on screen. Fixed on 15 Dec.
2. **Farmers need a reason to keep logging:** a clear benefit in money or soil, and an Arabic check by a native speaker. Planned before 19 Dec.
3. **Data only on the device is fragile.** Burns should be sent or backed up (the WhatsApp report already does part of this). Planned.
4. **Still to do:** the amount of biochar per palm, which will come from our real sand tests.
