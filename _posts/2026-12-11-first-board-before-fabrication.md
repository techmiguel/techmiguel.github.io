---
title: I paid for a board before I could hold it
date: 2026-12-11 10:00:00 -0400
tags: [SmartRele, KiCad, Mains, Verification]
description: What I checked on a mains relay before sending it to fabrication — and the check a stranger caught that I had missed.
---

The first board I ever designed myself is a Wi-Fi relay for 110–120 VAC, up to 10 A. When I sent it to JLCPCB I had never held it, switched it, or smelled it. So the only thing between me and a useless order was a list of checks — and, as it turned out, the comments under the post where I published them.

## What the board is

A single-channel relay: ESP-12F, an isolated HLK-PM01 supply, a fuse, a varistor, an Omron G5RL relay, and full assembly at the fab — SMD and through-hole, nothing soldered by hand. Two layers, 66.5 × 49 mm.

The interesting part is not the parts. It is what happens when mains voltage and an antenna share 33 cm².

## The checks, in the order that matters

**DRC and ERC: 0 errors.** Necessary and close to meaningless. A board can pass both with a reversed LED or a regulator on the wrong rail.

**Zoning between mains and low voltage.** The rule file demanded 4 mm; the measured minimum was 4.35 mm. The next revision, v3.2, keeps the same rules and adds one: low-voltage copper pours stay 4.5 mm from mains copper, so etching tolerance cannot eat into the 4 mm.

**The power path, twice.** Two layers carrying the same 10 A, 2.5 mm each, sized with IPC-2221 for a ~12 °C rise. If one layer is marginal, the other is not a spare — they are in parallel, and the current splits.

**The antenna.** A cut-out under the ESP-12F's antenna, with no copper and no FR-4 beneath it. "Keep clear" means nothing if the ground plane is still there.

**Reset behaviour.** An RC delay on EN and RST, decoupling next to the module, and the relay held open while the chip boots. A relay that chatters on every reset is a relay that welds eventually.

All of that was true, and [the post](https://www.linkedin.com/feed/update/urn:li:activity:7515525883332440065/) got fourteen comments. Two of them mattered more than my own checklist.

## What the comments caught

*"You're missing isolation slots between the tracks going from the relay to the output connector."*

Correct. The clearance between the output traces existed on paper, but there was no physical barrier: two tracks running close to each other on the same surface, waiting for a strand of solder or a bit of flux to bridge them. A routed slot is not a rule the DRC will fail for — it is a manufacturing feature you have to draw on purpose.

*"Power tracks should not be under solder mask if you plan to reinforce them with solder. In production you solve it with thicker copper."*

Also correct, and it is a good example of why the fix is not always the one you first think of. My instinct was to leave them exposed to add solder; the answer is that a 2 oz board is a better solution than a hand-reinforced trace, and a design that depends on somebody's soldering iron is not a design.

Neither comment changed the board I had already paid for. Both changed the next one: the terminal pads now sit across a routed slot, and the power path is specified in copper weight instead of hope.

## What I got wrong about the process

I thought the verification was the DRC report. It is not. The DRC checks what the rules say; it cannot check whether the rules are the right ones. Everything that mattered here — slots, copper, creepage around a connector — was a design intent that had to be written down before it could be checked.

That is, more or less, why [kicad-verify](/projects/kicad-verify/) exists: a requirement with a source, a method and a verdict, so "no errors" stops being the end of the conversation.

---

Next: [the board came back](/blog/2026/the-board-came-back/) and a 200 W motor asked for 1.2 kW at start.
