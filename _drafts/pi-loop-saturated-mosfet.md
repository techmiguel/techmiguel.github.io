---
title: My PI loop was fine. The MOSFET never turned on
tags: [Power, MOSFET, Control, Bench]
description: A 1 A constant-current load for 18650 cells that never passed 260 mA. The PI loop wasn't unstable — the MOSFET gate drive was out of voltage.
---

I built a bench tester for 18650 cells: charge, then discharge at a constant 1 A while counting mAh. The current never got past 260 mA. I spent my first hours looking at the PI loop, and the PI loop was the one part that was working.

## The setup

The load is not a resistor. An IRF520 sits in its linear region and sets the current. An ATmega328P drives its gate with PWM through an RC filter, an INA219 measures the current on a 0.1 Ω shunt, and a PI loop closes the circuit every 50 ms (KP 18, KI 6, integral clamped at ±30).

On paper that is a textbook constant-current load. Setpoint 1.000 A, adjust the gate until the shunt agrees.

## What the log said

The CSV logs everything at 1 Hz, including the PWM duty. That column told the whole story before I understood it:

- Current: **195–260 mA**. Never close to 1 A.
- PWM: **255 from the first second**. Full scale, and it stayed there.
- At 328 s the current fell to 0–3 mA, with the PWM still at 255 and the cell at 3.684 V.
- The log stops at 413 s with 21.56 mAh. The 2.80 V cut-off was never reached.

A loop that oscillates moves the duty up and down. This one asked for everything it had, got almost nothing, and kept asking.

## The loop was saturated, not unstable

The gate tops out at **4.54 V**. The threshold of that IRF520 is around 4.3 V. So at full duty the MOSFET was barely starting to conduct, and the software had already run out of room.

The IRF520 is not a logic-level part: its on-resistance is specified at 10 V on the gate. On a 5 V rail, after an RC filter, it is in the region where a few hundred millivolts decide everything — temperature, the individual part, the cell voltage dropping under load.

No KP or KI fixes that. Tuning changes how fast you reach the limit, not where the limit is.

## What I tried that didn't matter

A bigger filter capacitor (47 µF). A 10 kΩ pull-down on the gate. Both are reasonable for a different problem. Neither gives a MOSFET more gate voltage than the rail can supply.

The second revision went further sideways: an NPN driver with inverted output, serial commands to poke the PWM by hand, and warnings when the PI saturates. Useful for debugging. It also reads `analogRead` on a pin configured as output — a bug that is still in the file.

## What I check first now

**A control loop needs an actuator margin check before it needs tuning.** Before writing the PI:

- Pick the pass element from the gate-drive budget: a logic-level MOSFET, or a driver that can actually reach 10 V.
- Simulate the loop with the real transistor model, not an ideal switch.
- Log the duty cycle *and* the gate voltage, so saturation shows up in the data instead of being guessed afterwards.
- Calibrate the shunt. I shipped `CAL_FACTOR = 1.0`.

## What is still missing

No capacity number, and no discharge curve. The only full log is the saturated run above. The tester is unfinished, and I would rather publish the failure with its numbers than a curve I don't have.

The next build starts from the gate, not from the gains.

---

Before this: [a 200 W motor that asked for 1.2 kW](/blog/2026/the-board-came-back/) — another number that only showed up once it was measured.
