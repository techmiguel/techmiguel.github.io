---
title: SmartRele
repo: smartRele
order: 5
related: loadpilot
year: 2026
description: A single-channel Wi-Fi relay for 110–120 VAC and 10 A loads, built around the ESP-12F. Open hardware, fabricated fully assembled at JLCPCB; v3.2 adds current and mains sensing for a compressor.
tags: [ESP8266, KiCad, Mains, Power]
image: https://raw.githubusercontent.com/techmiguel/smartRele/main/docs/pcb_top.png
---

## What it is

The fabricated board, v3.1, is a 66.5 × 49 mm, two-layer board that switches a mains load from an ESP-12F: isolated HLK-PM01 supply, fuse and varistor protection, a 16 A Omron relay, and every part on the top side, so nothing is soldered by hand.

The boards came back correctly assembled, and on the bench it started a 200 W motor (1.2 kW at start, read on the inverter feeding the bench; v3.2 will measure it on the board) again and again without a reset.

**v3.2** is the next revision, designed for a refrigerator compressor and not manufactured yet ([every decision, explained](/blog/2026/mains-relay-design-decisions/), [branch `v3.2-fridge`](https://github.com/techmiguel/smartRele/tree/v3.2-fridge)):

- **Load current:** an ACS724 Hall sensor (0.85 mΩ primary, 60 A continuous) in series with the line, read as RMS every 2.3 s.
- **Mains loss:** an EL817 optocoupler pulses once per half-cycle; with no pulse for 40 ms the firmware drops the relay and restarts the 5 min start-up delay.
- **RC snubber across the load** (100 Ω + 100 nF X2), so the compressor's inductive current does not arc the contact when it opens.
- **Routed isolation slots** between relay input and output: 3.0 mm creepage, enforced by a DRC rule.
- **One-sided assembly:** every part on the top side, on a 66.5 × 63.5 mm board. DRC 0 errors with schematic parity; low-voltage pours at least 4.50 mm from mains copper.
- **Compressor guard in firmware:** 5 min minimum off time, at most 6 starts per hour; a start is delayed, never lost.

![SmartRele v3.2, top side](/assets/img/posts/relay-v32/v32-pcb-top.png)

## Design highlights

- **Strict mains / low-voltage zoning**, enforced by custom design rules: 4 mm between zones, 2 mm between mains nets. Measured minimum: 4.35 mm.
- **Antenna keep-out that means it:** the ESP-12F antenna overhangs a cut-out, with no copper and no FR-4 below it.
- **Duplicated power path** on both copper layers, sized for 10 A with ~12 °C rise (IPC-2221).
- **Robust start-up:** RC delay on EN/RST and the relay held open during reset.
- **Programming header powered at 5 V**, not 3.3 V — the AMS1117's internal diode and the ESP8266's radio-calibration peaks both make 3.3 V adapters a bad idea.

## Enclosure

A parametric FreeCAD enclosure, checked for zero interference against the assembled board's 3D model.

| Closed | Open |
|---|---|
| ![Enclosure closed](https://raw.githubusercontent.com/techmiguel/smartRele/main/enclosure/img/enclosure_closed.png) | ![Enclosure open](https://raw.githubusercontent.com/techmiguel/smartRele/main/enclosure/img/enclosure_open_with_pcb.png) |

## Firmware

A web page and a JSON REST API: manual control, timers, on/off cycles and up to 16 weekly schedules synchronised over NTP, with OTA updates. Tasmota and ESPHome also run on it.

## Verification

DRC, ERC and schematic/PCB parity: 0 errors. Pinouts checked against datasheets with [kicad-verify](/projects/kicad-verify/), which uses this board as its reference.

> This board runs at mains voltage. Assembly and installation by qualified people only.
