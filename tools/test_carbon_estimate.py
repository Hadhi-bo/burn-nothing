"""Checks for carbon_estimate.py. Run: python test_carbon_estimate.py"""
import os
from carbon_estimate import estimate, read_log

r = estimate(40, 10)
assert abs(r["yield_pct"] - 25.0) < 1e-9
assert abs(r["co2_stored_kg"] - 18.9933) < 1e-3          # same number the Burn Log app shows
assert abs(r["co2_per_tonne_feedstock_kg"] - 474.83) < 0.01

r = estimate(40, 3)
assert abs(r["yield_pct"] - 7.5) < 1e-9                   # the low-yield case testers used
assert abs(r["co2_stored_kg"] - 5.698) < 1e-2

for bad in [(0, 1), (40, 50), (40, -1)]:
    try:
        estimate(*bad)
        raise AssertionError(f"no error for {bad}")
    except ValueError:
        pass

here = os.path.dirname(os.path.abspath(__file__))
s = read_log(os.path.join(here, "..", "data", "simulated_run00.csv"))
assert s and s["samples"] > 700 and 550 < s["peak_bed_c"] < 750 and s["minutes_above_threshold"] > 30

print("All checks passed.")
