"""
Burn Nothing - makes a SIMULATED Burn Box log for testing the tools.

This is NOT measured data. No real burn has been done yet. It writes a CSV in the
same format the Burn Box firmware prints (time_s,T1_C,T2_C,T3_C,mass_kg) so the
judges and the team can run carbon_estimate.py end to end before the hardware exists.

Shape: a 60-minute flame-curtain burn. The bed heats up, new layers of fronds are
added every 10 minutes (short dips at the rim), then it is quenched with water.

Usage:
    python make_simulated_log.py > ../data/simulated_run00.csv
"""

import math
import random

random.seed(1)  # same file every time

print("# SIMULATED DATA - not a real burn. Made by tools/make_simulated_log.py")
print("time_s,T1_C,T2_C,T3_C,mass_kg")
for t in range(0, 3601, 5):
    m = t / 60.0
    if m < 55:
        heat = 1 - math.exp(-m / 8.0)                 # warm-up
        dip = 80 * math.exp(-((m % 10) / 1.2))        # new layer cools the top
        t1 = 30 + 560 * heat * (0.6 + 0.4 * min(m / 30, 1))
        t2 = 30 + 620 * heat - 0.4 * dip
        t3 = 30 + 700 * heat - dip
    else:                                             # quench with water
        q = math.exp(-(m - 55) / 1.5)
        t1, t2, t3 = 40 + 540 * q, 40 + 560 * q, 40 + 500 * q
    noise = lambda: random.uniform(-8, 8)
    mass = 40.0 - 30.0 * min(m / 55, 1) if m < 55 else 10.0  # 40 kg in, 10 kg char
    print(f"{t},{t1 + noise():.1f},{t2 + noise():.1f},{t3 + noise():.1f},{mass:.2f}")
