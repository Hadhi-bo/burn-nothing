# Data

Burn logs and test results go here as the tests run.

- `runNN.csv`: Burn Box logs (`time_s,T1_C,T2_C,T3_C,mass_kg`), one file per burn
- `runNN_sheet.md`: the run sheet for each burn (template in `docs/design.md`)
- `water_test.csv`: Test A results
- `salt_ph_test.csv`: Test B results
- `seedlings.csv` + photos: Test C results

No real data has been collected yet. This folder is filled from the first test burn onwards.

- `simulated_run00.csv`: **simulated, not measured.** Made by `tools/make_simulated_log.py` in the Burn Box format so the tools can be tested before the hardware exists.
