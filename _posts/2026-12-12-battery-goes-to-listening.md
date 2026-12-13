---
title: "99 % of my voice assistant's battery goes to listening"
date: 2026-12-12 20:00:00 -0400
tags: [NEO, ESP32-S3, Power, Measurement]
description: "I measured every state of an ESP32-S3 voice assistant with an INA219. Answering questions barely matters: waiting for the wake word eats 99 % of the battery."
sources:
  - title: "Preliminary power measurement"
    publisher: "neo-robot repository (docs/metrics)"
    date: "2026-10-24"
    url: "https://github.com/techmiguel/neo-robot/tree/main/docs/metrics/consumo_20261024_preliminar"
charts:
  - id: energy-per-day
    title: "Energy per day at 30 interactions"
    unit: "Wh"
    label_header: "State"
    source: 1
    note: "INA219 at the 5 V input"
    bars:
      - { label: "Listening for the wake word", value: 14.15 }
      - { label: "Everything else", value: 0.15 }
---

I assumed the expensive part of a voice assistant was talking: Wi-Fi up, audio streaming, a speaker pulling hundreds of milliamps. Then I measured NEO state by state, and the expensive part turned out to be doing nothing.

## How I measured it

An INA219 at NEO's 5 V input, with the board powered the way the finished product will be: 3 × 18650 → TP4056 → MT3608 boost → 5 V pin, no USB. One full interaction, timed state by state, in the same session.

| State | Current | Time per interaction |
|---|---|---|
| Listening for "Hola NEO" | 118.9 mA | the rest of the day |
| Wake word + inference | 137.4 mA | 3.9 s |
| Recording the question | 131.0 mA | 8.2 s |
| Sending audio over Wi-Fi | 153.1 mA | 1.4 s |
| Waiting for the answer | 135.1 mA | 7.5 s |
| Speaking | 301.7 mA | 2.2 s |

The speaker peaks at 797 mA when it is loud. It looks scary in the trace and it barely shows up in the energy budget.

## The arithmetic

At 30 interactions a day, NEO is active for about 12 minutes. The other 23 h 48 min it sits at 118.9 mA, waiting for two words.

- Listening: **14.15 Wh a day**.
- Everything else combined (wake word, recording, network, waiting, speaking): **0.15 Wh**.
- Listening is **99.0 %** of the budget.

{% include chart.html id="energy-per-day" %}

One interaction costs about 4.9 mWh. To double the daily drain, you would have to talk to it around 2,900 times a day.

## What that means for the battery

Three 3 Ah cells give a 33.3 Wh pack. With the boost converter's losses, that is **about two days**.

Move the slider in the [autonomy calculator](/lab/autonomy/) from 30 to 100 interactions and the day counter barely moves. That flat line is the result. Making inference faster, shortening answers or compressing the audio all optimise the 1 %.

## What is measured and what is not

- **Measured:** the currents and durations above, and the 5 V rail (5.009 V mean).
- **Assumed:** the boost efficiency, **0.85**. The INA219 sits after the MT3608, so the converter's real losses are not in the data yet. The next measurement moves it to the battery side.
- **Not done yet:** a full discharge. Two days is an estimate with a known assumption, not a promise.
- **Not modelled:** cold, cell ageing and false wake words. A false activation costs the same as a real one.

## Where the work actually is

To last a week, the idle current has to fall from 118.9 mA to about **34 mA**. That is not a tuning problem, it is an architecture one: Wi-Fi off between interactions, the CPU at 80 MHz, and a wake word that keeps working while everything else sleeps. NEO already drops Wi-Fi after 10 minutes idle. The rest is the roadmap.

The lesson I keep relearning: measure the boring state first. That is where the device spends its life.

The raw measurement report and the interaction trace are in the [NEO repository](https://github.com/techmiguel/neo-robot/tree/main/docs/metrics/consumo_20261024_preliminar), and the full project is on [its page](/projects/neo/).

---

Before this: [a 200 W motor that asked for 1.2 kW](/blog/2026/the-board-came-back/) — another number that only showed up once it was measured.
