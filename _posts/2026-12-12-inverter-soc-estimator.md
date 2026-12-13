---
title: "The inverter said 100 % SOC at 26.2 V. It was 40 %"
date: 2026-12-12 21:00:00 -0400
tags: [LoadPilot, Power, Measurement, Testing]
description: "A battery SOC estimator with coulomb counting, because my inverter said 100 % at 26.2 V when the pack was near 40 %. Honest accuracy is ±10–15 %."
image: /assets/img/posts/inverter-soc-estimator.png
---

![A battery outline filled to 40 %, with a dashed line where the inverter claims it is full](/assets/img/posts/inverter-soc-estimator.png)

My solar inverter reported the battery at 100 % with the pack sitting at 26.2 V. On that pack, 26.2 V is about 40 % real. [LoadPilot](/projects/loadpilot/) decides which loads to cut during long outages based on state of charge, so a number that is off by 60 points would make every decision wrong. That is why it carries its own battery SOC estimator, and why that estimator admits an accuracy of only ±10–15 %.

## The number the inverter cannot give

Without a communicating BMS, the inverter has only terminal voltage to work with. On a LiFePO4 pack, voltage says little about charge until you are near the ends of the curve. The result is the reading above: **100 % at 26.2 V**, on a battery with less than half its energy left.

That reading is the one thing the product cannot trust. I could not fix it in the inverter, because LoadPilot reads the inverter over Modbus and never writes to it. So the master node computes SOC itself.

## Coulomb counting, with 1 A of resolution

The obvious approach is coulomb counting. You integrate current over time and subtract it from a 100 Ah pack. The inverter reports current over Modbus, and LoadPilot reads it every 5 s.

The problem is that the inverter reports current with **1 A of resolution**. The estimator assumes a 30 W rest load. At around 26 V, that works out to roughly 1.1 A. This is my arithmetic, not a measurement. The house at rest draws about one resolution step. Integrate that for a night and the error grows with every hour.

Integration alone drifts. That is not a tuning problem; it is the quantisation of the input.

## Three corrections instead of one clever formula

The estimator combines coulomb counting with anchors that pull it back to something physical:

| Quantity | Value |
|---|---|
| Pack | 100 Ah, 8 or 16 cells |
| Full charge | 28.4 V (8S), current ≤ 3 A held 5 min |
| Rest correction | \|I\| < 1.5 A for 15 min |
| Daily drift correction | blend 0.02, maximum step 60 s |
| Coulombic efficiency | 0.9 |
| Rest load | 30 W |
| Cut-off | 20 %, release at +5 %, 10 s stagger, 3000 W total |

- **Full-charge reset.** When the pack reaches 28.4 V and the current stays at or below 3 A for 5 minutes, the estimator treats that as a verified full charge and resets. This is the strongest anchor it has.
- **Rest correction.** When the current stays under 1.5 A for 15 minutes, the resting voltage becomes usable. The estimator then corrects toward it.
- **Daily drift correction.** A slow blend of 0.02 nudges the count rather than jumping it.

Charging goes through a coulombic efficiency of 0.9, and the SOC is saved every 5 min so a reboot does not start from zero.

## Good enough to switch a freezer, not to show a percentage

The stated ceiling is **±10–15 %**, limited by the 1 A current resolution. I would rather print that than a decimal I cannot defend.

That range is enough for the decision the product makes. Cut non-essential loads at 20 %, and bring them back only at 25 % so a relay does not chatter around the threshold. It is not enough to show a client "63 %" on a screen and mean it. The firmware does not pretend otherwise.

## What is still untested

- **The ±10–15 % is a design ceiling, not a validated error band.** The 14-day pilot checklist was never closed, and the results so far come from short runs.
- **The home pilot is a single setup.** It uses an ECO-LV 3.6 kW inverter, a 24 V LiFePO4 pack and one relay. 16-cell packs are supported in the parameters and have not been through the same runs.
- **Some inputs are themselves unconfirmed.** Several Sumry registers are marked SIN VALIDAR and are read, not trusted. On SRNE/Bluesun, the sign of register `0x0102` is unconfirmed. For a coulomb counter, the sign of the current is the whole game.
- **No full discharge against a reference.** There is no logged comparison of the estimate against a measured capacity yet.

The inverter's number failed because it pretended to know something it could not measure. The estimator's job is the opposite. It combines the counts it can make, resets on events it can verify, and states its error up front.

---

See the rules that consume this SOC in action: [a day with three relays](/lab/loadpilot/).
