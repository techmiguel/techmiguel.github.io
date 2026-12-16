---
title: barnowl
repo: barnowl
order: 7
year: 2026
description: A battery-powered environmental station in bare-metal Rust on a classic ESP32. It measures, decides four alerts on the chip and keeps measuring when the network is gone.
tags: [Rust, no_std, ESP32, Embassy]
---

## What it does

barnowl wakes on a timer, measures temperature, humidity and pressure, and goes back to sleep. It shows the values, their trend and the battery state on a 0.96" OLED, and publishes them on the local network over HTTP. No cloud, no phone, no external forecast.

Four alerts are decided on the chip, each with a condition you can audit:

- **Rain likely:** pressure falls by 1.5 hPa or more over a moving 3 h window.
- **Mold risk:** mean humidity of 70 % or more for 6 h.
- **Extreme cold:** temperature at or below 3.0 °C, released above 5.0 °C.
- **Check the station:** a sensor stops responding, or the battery is at 15 % or less.

## How it is built

- **Bare-metal Rust** (`no_std`, no operating system) with esp-hal 0.23 and Embassy. The board is an ESP32 rev 1.0, which esp-hal 1.x no longer supports, so the firmware stays on the last line that runs on this silicon.
- **History survives a reboot:** every sample goes to a CRC-protected flash journal, and configuration and clock state are recovered on boot. When the network comes back, old samples are served marked `"stale": true`.
- **Pure logic in its own crate** (`barnowl-core`), with 58 host tests run in CI: CRC and sample packing, the history ring, trends, the Li-ion curve, alert thresholds with hysteresis, and the BME280 and AHT20 maths against their datasheets.

## What is not measured yet

The battery life is a declared model, not a measurement. With this devkit's 20 mA sleep current the cell lasts about four days, so the README says plainly that three weeks cannot be promised on this board.
