---
title: LoadPilot
repo: LoadPilot
order: 1
related: smartrele
year: 2026
description: A load manager for hybrid solar inverters that stretches the battery through grid outages. Piloted at home, then sold to a client, where it is in service.
tags: [ESP8266, Modbus, Solar, C++]
quote: It manages the panels on its own, so the food stays good without anyone touching anything.
quote_by: the client, after the first outage
---

## The problem

During long grid outages, a home on a solar inverter drains its battery on whatever happens to be plugged in. Without a communicating BMS, the inverter's state-of-charge reading is useless: it shows 100 % at 26.2 V, which is about 40 % in reality.

> “What I needed was for it to manage the panels by itself, so the food stays good through a long outage without anybody touching anything. That is what it does now.”
>
> — the client, after the first outage

## What it does

A master node reads the inverter over Modbus, estimates the real state of charge and switches [SmartRele](/projects/smartrele/) Wi-Fi relays according to per-load rules.

- **Reads the inverter, never writes to it.** Only Modbus functions `0x03`/`0x04` can be built; anything else is rejected, and a self-test checks it on every boot.
- **Own SOC estimator:** coulomb counting from the inverter current, corrected with resting voltage, reset at full charge.
- **Rule engine per relay:** essential loads with rationing, duty cycles, SOC thresholds with hysteresis, critical cut-off, total power limit with staggered switching.
- **Grid-return guarantee:** grid presence confirmed from two independent signals; loads always come back with the grid.
- **Works without internet.** Local web UI with 7-day history; internet only adds NTP and a Telegram bot.

## Architecture

The control core is portable C++ behind swappable interfaces, so the same logic runs against the real inverter, a simulator and host unit tests.

```
lib/core/      config, SOC estimator, rules, safety, history (no Arduino)
lib/sim/       simulated inverter and relays
lib/inverter/  read-only Modbus RTU driver
lib/relay/     SmartRele HTTP client
```

All of it fits an ESP8266: TLS for Telegram with ~12 KB of free heap, history in flash blocks, boot guard and safe mode.

## Deployments

- Home pilot: ECO-LV 3.6 kW, 24 V LiFePO4.
- Client: Bluesun SPI-10K-UP installation with four freezers.

## Try the rules

The rule engine from `lib/core/Rules.cpp` runs in the browser against a simulated day: [cut the grid and watch the freezer ration itself](/lab/loadpilot/). The page uses the compiled C++ as its reference — 810 states, zero disagreements.
