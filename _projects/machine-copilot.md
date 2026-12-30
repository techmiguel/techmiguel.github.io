---
title: machine-copilot
seo_title: "machine-copilot: ESP32-S3 module that learns a machine's healthy sound and vibration | Miguel Angel González Muñoz"
repo: machine-copilot
order: 10
related: kicad-verify
year: 2026
description: A magnet-mounted ESP32-S3 module that learns a machine's healthy sound, vibration and temperature and flags drift on the device, with no cloud in the decision. Firmware written, board not fabricated (yet).
tags: [ESP32-S3, ESP-IDF, C++, KiCad]
status: "on the bench"
status_es: "en el banco"
status_kind: "design"
image: "/assets/img/og.png"
cover: false
coming_next: /projects/machine-copilot/next/
description_es: "Un módulo ESP32-S3 con imán que aprende el sonido, la vibración y la temperatura sanos de una máquina y avisa de la deriva en el propio aparato, sin nube en la decisión. Firmware escrito, placa sin fabricar (todavía)."
---

## What it does

You stick the module on a machine with its magnet and let it listen while the machine runs well. It learns what healthy sounds, shakes and feels like, separately for off, starting and working, and from then on it scores every new reading against that memory. When the machine drifts away from its own normal, it says so on the device: an LED and a buzzer, a local web panel, and optional Telegram and MQTT alerts with Home Assistant discovery. The decision never leaves the module.

Each alert comes with a hint of where the change is: the audio bands, the 1x/2x/3x vibration orders, the vibration bands or the temperature. They are hints for a person to check, not a diagnosis.

## How it is built

- **Portable core** (`lib/core`): 20 features from sound, vibration and temperature, a per-state signature with Welford statistics, a z² score with EWMA and hysteresis, a state machine, guided learning over three starts, failure hints and a flash record log. It has no ESP-IDF dependency and is tested on the host.
- **A Python reference** of every feature, compared with the C++ on the same data in CI.
- **ESP32-S3 firmware** (ESP-IDF via PlatformIO): an I2S microphone, an IMU at 1 kHz and two NTC channels feed the core; the web panel, alerts and a battery mode with deep sleep and wake-on-motion run around it. A raw capture build streams the sensors over USB for recording.
- **A 60 × 46 mm board** in KiCad 10 with the ESP32-S3-WROOM-1, an ICS-43434 microphone, an ICM-42688-P IMU next to the screw that couples the vibration (the breadboard prototype still uses an INMP441 and an MPU6050), USB-C, a 6–28 V input and a cell charger. ERC and DRC are clean and the [kicad-verify](/projects/kicad-verify/) fab gate passes.

## Where it stands

Everything above is written and checked in CI, and none of it has run on the prototype yet. The gold test on real recordings, on-board timing and every measured result are pending the bench, and the board is a design, not fabricated (yet).
