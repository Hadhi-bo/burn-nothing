"""
Burn Nothing - carbon estimate tool v0.1

Turns one burn's numbers into yield and an estimate of CO2 stored in the char.

Usage:
    python carbon_estimate.py --mass-in 40 --char-out 10
    python carbon_estimate.py --mass-in 40 --char-out 10 --carbon-fraction 0.65 --permanence 0.8
    python carbon_estimate.py --log ../data/run01.csv --mass-in 40 --char-out 10

If a Burn Box CSV log is given, the tool also reports peak and average bed
temperatures and how long the bed stayed above 450 C.

These are estimates for testing, not certified carbon credits.
"""

import argparse
import csv
import math

CO2_PER_C = 44.0 / 12.0  # converts mass of carbon to mass of CO2


def estimate(mass_in_kg, char_out_kg, carbon_fraction=0.70, permanence=0.74):
    if mass_in_kg <= 0:
        raise ValueError("mass_in_kg must be positive")
    if char_out_kg < 0 or char_out_kg > mass_in_kg:
        raise ValueError("char_out_kg must be between 0 and mass_in_kg")
    yield_pct = char_out_kg / mass_in_kg * 100.0
    carbon_kg = char_out_kg * carbon_fraction
    co2_kg = carbon_kg * permanence * CO2_PER_C
    return {
        "yield_pct": yield_pct,
        "carbon_kg": carbon_kg,
        "co2_stored_kg": co2_kg,
        "co2_per_tonne_feedstock_kg": co2_kg / mass_in_kg * 1000.0,
    }


def read_log(path, threshold_c=450.0):
    """Reads a Burn Box CSV (time_s,T1_C,T2_C,T3_C,mass_kg). Lines starting with # are skipped."""
    times, bed = [], []
    with open(path, newline="") as f:
        rows = (line for line in f if not line.startswith("#"))
        for row in csv.DictReader(rows):
            try:
                t = float(row["time_s"])
                temps = [float(row[k]) for k in ("T1_C", "T2_C") if row.get(k) not in (None, "", "nan")]
            except (ValueError, KeyError):
                continue
            temps = [x for x in temps if not math.isnan(x)]
            if not temps:
                continue
            times.append(t)
            bed.append(sum(temps) / len(temps))
    if not bed:
        return None
    above = 0.0
    for i in range(1, len(times)):
        if bed[i] >= threshold_c and bed[i - 1] >= threshold_c:
            above += times[i] - times[i - 1]
    return {
        "samples": len(bed),
        "peak_bed_c": max(bed),
        "avg_bed_c": sum(bed) / len(bed),
        "minutes_above_threshold": above / 60.0,
        "threshold_c": threshold_c,
    }


def main():
    p = argparse.ArgumentParser(description="Burn Nothing carbon estimate")
    p.add_argument("--mass-in", type=float, required=True, help="dry feedstock mass in, kg")
    p.add_argument("--char-out", type=float, required=True, help="dry char mass out, kg")
    p.add_argument("--carbon-fraction", type=float, default=0.70)
    p.add_argument("--permanence", type=float, default=0.74)
    p.add_argument("--log", help="optional Burn Box CSV log")
    a = p.parse_args()

    r = estimate(a.mass_in, a.char_out, a.carbon_fraction, a.permanence)
    print(f"Feedstock in:         {a.mass_in:.2f} kg")
    print(f"Char out:             {a.char_out:.2f} kg")
    print(f"Yield:                {r['yield_pct']:.1f} %")
    print(f"Carbon in char:       {r['carbon_kg']:.2f} kg  (carbon fraction {a.carbon_fraction})")
    print(f"Estimated CO2 stored: {r['co2_stored_kg']:.2f} kg  (permanence {a.permanence})")
    print(f"Per tonne feedstock:  {r['co2_per_tonne_feedstock_kg']:.0f} kg CO2")

    if a.log:
        s = read_log(a.log)
        if s is None:
            print("Log: no readable temperature rows found")
        else:
            print(f"Log samples:          {s['samples']}")
            print(f"Peak bed temp:        {s['peak_bed_c']:.0f} C")
            print(f"Average bed temp:     {s['avg_bed_c']:.0f} C")
            print(f"Time above {s['threshold_c']:.0f} C:   {s['minutes_above_threshold']:.1f} min")


if __name__ == "__main__":
    main()
