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

<section class="mc-next" aria-labelledby="mc-next-title">
  <p class="mc-next-label" id="mc-next-title">What's coming next</p>

  <div class="mc-product">
    <svg class="mc-device" viewBox="0 0 200 150" role="img" aria-label="Line drawing of the next node: a low rectangular capsule with rounded corners, a screwed battery lid on top and four corner lugs at the base.">
      <path d="M40 58 L100 30 L168 58 L108 86 Z" class="lid"/>
      <path d="M58 58 L100 39 L150 58 L108 77 Z" class="lid-in"/>
      <path d="M40 58 V106 L108 134 V86 M108 134 L168 106 V58"/>
      <path d="M34 104 L108 136 L174 104"/>
      <circle cx="40" cy="108" r="4"/><circle cx="108" cy="138" r="4"/><circle cx="168" cy="108" r="4"/>
      <path d="M104 138 v8 h8 v-8"/>
    </svg>
    <div>
      <h3>machine-copilot Pro</h3>
      <p class="mc-sub">A wireless health monitor for electric motors that you fit from the outside in minutes. It does not open, rewire or stop the motor.</p>
      <ul class="mc-feats">
        <li>Screws onto the motor frame; no electrician, motor of any brand</li>
        <li>Wakes up by itself when the motor runs</li>
        <li>Rotor, bearing, imbalance and misalignment faults</li>
        <li>Speed and load, also on a variable-speed drive</li>
        <li>Estimated energy per motor, to rank them by consumption</li>
        <li>Every alert explained in one sentence, decided on the device</li>
        <li>LoRaWAN to a gateway in the plant, no cloud required</li>
        <li>Set up from a phone over NFC</li>
        <li>Replaceable battery, designed for 10 years or more</li>
        <li>Sealed enclosure designed for IP67</li>
      </ul>
      <p class="mc-note">Design complete, not fabricated (yet). Not on sale; features are targets until the bench confirms them.</p>
    </div>
  </div>

  <p class="mc-sub mc-inside">Inside, one 66 × 50 mm board does the work. Tap a part to see what it does.</p>
  {% include mc-board.html %}

  <ol class="mc-road">
    <li class="is-done"><span>2026</span>v1 module: firmware, portable core and board design</li>
    <li class="is-done"><span>Dec 2026</span>Pro node designed: boards, firmware and enclosure</li>
    <li><span>Q1 2027</span>Bench tests on real motors</li>
    <li><span>Q2 2027</span>Diagnostics validated on recorded data from two motor sizes</li>
    <li><span>Q3 2027</span>Own boards built, enclosure and battery-life tests</li>
    <li><span>Q4 2027</span>Pilot with 10–20 nodes in working plants</li>
    <li><span>2028</span>Certification and first series</li>
  </ol>
</section>
