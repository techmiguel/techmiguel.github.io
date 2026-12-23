---
title: barnowl
seo_title: "barnowl: battery ESP32 environmental station in bare-metal Rust | Miguel Angel González Muñoz"
repo: barnowl
order: 7
year: 2026
description: A battery-powered environmental station in bare-metal Rust on a classic ESP32. It measures, decides four alerts on the chip and keeps measuring when the network is gone.
tags: [Rust, no_std, ESP32, Embassy]
status: "on the bench"
status_es: "en el banco"
status_kind: "design"
image: "/assets/img/og.png"
cover: false
description_es: "Una estación ambiental a batería en Rust bare-metal sobre un ESP32 clásico. Mide, decide cuatro alertas en el chip y sigue midiendo cuando se cae la red."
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
- **Pure logic in its own crate** (`barnowl-core`: `no_std`, no dependencies, no `unsafe`), with 82 unit tests, 18 property tests and a replayed synthetic day run on the host in CI: CRC and sample packing, the history ring, trends, the Li-ion curve, power modes and alert thresholds with hysteresis, and the BME280 and AHT20 maths against their datasheets.
- **Releases built by CI from the tag:** a merged image, the ELF and SHA-256 sums. The current firmware is [v0.4.1](https://github.com/techmiguel/barnowl/blob/main/CHANGELOG.md).

## Where it stands on the bench

Tested on the devkit, without the sensor or a cell: boot, OLED, the provisioning access point and DHCP, the API, persisted configuration, deep sleep and the flash journal. Not tested on the board yet: the real AHT20 and BMP280, the cell and its divider, SNTP, autonomy, and every change in 0.4.0 and 0.4.1. The bench test that covers them started on the v0.4.0 image and continues on v0.4.1.

## What is not measured yet

The battery life is a declared model, not a measurement. With this devkit's sleep current, estimated at about 20 mA (its regulator and USB bridge never sleep), the cell lasts about four days, so the README says plainly that three weeks cannot be promised on this board.

## A low-power board

[barnowl-lp](https://github.com/techmiguel/barnowl/tree/main/hardware) is a 60 × 42 mm, two-layer board for the station: ESP32-WROOM-32E, USB-C with LiPo charging, a 2 µA regulator, and the sensors on a corner cut off by slots so the board's heat does not reach them. Its sleep current is estimated from datasheets at 15–17 µA, about three months on the same cell, and the [kicad-verify](/projects/kicad-verify/) fab gate passes. It is a demonstration design, not fabricated (yet): the station is being built on the devkit first, and nothing on this board has been measured.
