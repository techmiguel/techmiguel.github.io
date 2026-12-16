---
title: The board came back, and a 200 W motor asked for 1.2 kW
date: 2026-12-12 09:00:00 -0400
tags: [SmartRele, Testing, Mains, Motors]
description: The first real load tests on the relay board — and the number that changed how I think about sizing it.
---

The box from JLCPCB arrived. In it: the first board I have ever designed and had assembled. This is what happened when it met a real load, including the part I got wrong.

## First: does it switch?

Two layers, 66.5 × 49 mm, fully assembled, no hand soldering. Plugged in, joined the Wi-Fi network, served its page. That part was almost disappointing — the ESP-12F does not care that the board around it is new.

A 10 W lamp switched cleanly, no chatter, no reset. Encouraging and worthless: a 10 W load proves the relay coil works, not that the contacts can carry anything.

## The motor test

A 200 W single-phase motor. On paper the contact is rated for far more than that. What the datasheet does not put in the same sentence is the start.

At the instant of start, the motor pulled **1.2 kW** — about six times its running power. That is not a fault, it is what an induction motor does: the rotor is stopped, there is no back-EMF, and the winding looks like a short until it spins up. Six times, for a fraction of a second, through the same two contacts.

Where the number comes from: the power reading of the inverter feeding the bench. The v3.1 board has no current sensor, so the board itself could not see it. The v3.2 board adds one and will measure the start current directly.

The relay switched it. The interesting result is the one that took repetition: **the ESP never reset**. Not once, start after start, with a metre of cable and a motor a few centimetres away. That is the difference between a relay that clicks and a product: the coil's collapse, the arc and the radio all share a board, and only repetition tells you whether that stays true.

## The number I will not forget

Six times running current — and it is not a constant. It depends on the load, the supply impedance and how the motor is wound. A 10 A relay rated for resistive loads is not a 10 A relay for a compressor, and a freezer is exactly a compressor.

That single measurement explains decisions that look arbitrary from outside: why [LoadPilot](/projects/loadpilot/) staggers the starts of its relays by ten seconds, why the v3.2 board adds a Hall sensor to measure the load current instead of trusting an on/off state, and why the compressor guard in the relay firmware refuses to restart a motor before its minimum off time.

## What is still untested

The honest list, because a test that is not run is not a pass:

- **10 A sustained, with temperature.** The trace width came from IPC-2221 and 1 oz (35 µm) copper; the number that matters is the temperature rise after an hour, and I have not measured it.
- **Relay life with inductive loads.** Omron rates this relay for 6,000 operations at a 1/2 HP, 120 VAC motor load (UL), and 50,000 on a resistive one. The motor figure is the one that applies, and I have not tested it. *Corrected 2026-12-13: an earlier version called the 6,000 figure resistive.*
- **No certification of any kind.** This is a prototype that switches mains, not a product.

## What the comments added

Two people, independently, said the same thing: put an RC snubber across the contacts. They are right, and for the reason the motor test makes obvious — every one of those starts ends with an arc across a contact that is trying to open.

The next revision has the pads for it (R14 + C14), left **DNP**: fitted when the load is inductive, omitted when it is a lamp, because a snubber across a contact also leaks a little current through the load when the relay is open. That is a choice to make per installation, not a default to bake in.

## The point of the whole exercise

I could have shipped the design and called it done when the Wi-Fi page loaded. The 1.2 kW number is the reason not to: it is cheap to measure, it invalidates a comfortable assumption, and it is the kind of thing a customer will discover for you if you let them.

The board spins on its [project page](/projects/smartrele/) if you want to look at it, and the schematic, PCB, BOM, firmware and enclosure are in the [repository](https://github.com/techmiguel/smartRele).

---

Before this: [what I checked before paying for the board](/blog/2026/first-board-before-fabrication/).

Next: [99 % of my voice assistant's battery goes to listening](/blog/2026/battery-goes-to-listening/) — where an always-listening device actually spends its battery.
