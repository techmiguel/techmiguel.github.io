---
title: "A day with three relays"
permalink: /lab/loadpilot/
layout: lab
year: 2026
description: LoadPilot's rule engine, ported line by line and checked against the compiled firmware, deciding what stays on during a blackout.
---

# A day with three relays

LoadPilot's job is to decide, every cycle, which loads deserve the battery. Those decisions are not a dashboard feature — they are the product. Here the engine runs in the page against a simulated day: cut the grid and watch the freezer start rationing itself, the pump wait for surplus, the air conditioning drop the moment the grid goes.

{% include loadpilot-demo.html %}

## The three loads

Each one is a template from `lib/core/Templates.h`, with its parameters exposed as sliders:

| Relay | Template | Default rule |
|---|---|---|
| Freezer | `essentialRationing` | On with grid; on a blackout 1 h on / 1 h off; below 40 % SOC, 1 h on / 5 h off |
| Pump | `solarSurplus` | On only above 800 W of surplus and 60 % SOC, with 200 W / 5 % hysteresis |
| Air conditioning | `gridOnly` | On only while the grid is present |

Everything is editable: the battery capacity, the solar peak, the house base load, the watts of each appliance, the freezer's SOC cut-off, the pump's surplus threshold and its minimum SOC. The "why" under each card is the rule that won at that instant, in plain words.

## Why you can trust the cards

The rules are not re-invented for the page. `tools/export_loadpilot.py` compiles `lib/core/Rules.cpp` — the same file the ESP8266 runs — with `g++`, feeds it **810 states** (including the exact boundaries at 40 %, 60 %, 800 W, 19:00 and 07:00) and records its decisions. Then two things are checked:

1. The JavaScript template builder reproduces the C++ configurations **exactly** (`freezer`, `pump` and `ac` config identical to `Templates.h`).
2. The JavaScript engine reproduces all **810 decisions**.

```
freezer     162 casos · 0 fallos
pump        162 casos · 0 fallos
ac          162 casos · 0 fallos
lights      162 casos · 0 fallos
emergency   162 casos · 0 fallos
total: 810 casos · 0 discrepancias
PARIDAD OK
```

That is `tools/test_loadpilot_rules.mjs`. If the firmware's templates change and the port does not, the test fails.

## What is modelled and what is not

- **Modelled:** a solar bell from 07:00 to 19:00, the house base load plus the watts of each relay that is on, a battery that integrates (solar − load) at 92 % charging efficiency, and the battery protection from `Safety.h` (non-essential loads off under 20 % SOC). The graph is drawn only up to the cursor: the day writes itself as it runs.
- **Not modelled:** the relay's own compressor guard — the 300 s minimum off, the stall and welded-contact trips live in the *relay* firmware and are not part of the master's rule engine. Nor is the inverter's real Modbus behaviour.
- This is a scenario to exercise the rules, not an electrical simulation of an installation.

---

Next experiment: [the wake word, frame by frame](/lab/wakeword/) · [how long NEO lasts](/lab/autonomy/)
