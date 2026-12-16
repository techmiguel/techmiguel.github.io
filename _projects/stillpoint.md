---
title: Stillpoint
repo: stillpoint
order: 4
related: neo
year: 2026
description: A privacy-first ceiling sensor, in development, designed to count people, track their posture and report falls with a 60 GHz radar instead of a camera.
tags: [mmWave, Matter, KiCad, C]
image: https://raw.githubusercontent.com/techmiguel/stillpoint/main/docs/img/exploded.png
---

## The problem

Fall detection at home usually means a camera on the ceiling or a pendant nobody wears. Commercial radar sensors avoid the camera, but they lose people who sit perfectly still, count ceiling fans as people and see ghosts in mirrors.

## What it is designed to do

- **See the room, never the person.** A 60 GHz FMCW radar (Infineon BGT60TR13C) will measure where people are and how they move. No camera, no microphone.
- **Find people who are still** by the motion of their chest as they breathe.
- **Count people, track posture and report falls** from a single data stream.
- **Run entirely on the device** (EFR32MG26) and report over **Matter on Thread**: no cloud, no account, meant to work with Home Assistant.

## The board

| Top | Bottom (radar) |
|---|---|
| ![Board top](https://raw.githubusercontent.com/techmiguel/stillpoint/main/docs/img/board_top.png) | ![Board bottom](https://raw.githubusercontent.com/techmiguel/stillpoint/main/docs/img/board_bottom.png) |

{% include spin.html slug="stillpoint" caption="The Ø60 mm board — click to pause, flip to see the radar" alt="360 degree view of the Stillpoint board" %}

Ø60 mm, 4 layers. The radar's 0.5 mm-pitch BGA sits on the bottom face with a solid ground on L2, a ground island on L3 under the chip and a custom DRC rule keeping every other net away. Each radar supply is a straight lane through its π filter, smallest capacitor closest to the ball.

## The enclosure

The bottom of the 3D-printed puck *is* the radome: a slab exactly half a wavelength thick inside PETG (1.48 mm), so the signal passes with ~0.15 dB of loss. The FreeCAD model loads the real board STEP and checks nothing sits in the antennas' field of view.

![Enclosure section and radome](https://raw.githubusercontent.com/techmiguel/stillpoint/main/docs/img/mechanics.png)

## Signal chain

```
ADC (3 RX × 32 chirps × 128 samples, 10 Hz)
  → range FFT ─┬─ motion path: MTI + Doppler + CFAR + angle
               └─ micro-motion: 10 s of phase → breathing
  → tracks with room logic (doors, occlusion, ghosts)
  → int8 CNN (16 KB) every 0.5 s → fail-safe decision → Matter
```

The classic failures are regression tests: a still person hidden behind someone walking is kept as *occluded*; a running fan is learned as an interferer; a mirror ghost is recognised as multipath; an unverifiable fall is reported as *uncertain*, never silenced.

![Occlusion scenario](https://raw.githubusercontent.com/techmiguel/stillpoint/main/docs/img/scenario_occlusion.png)

The C firmware is checked frame by frame against the Python reference: same counts, ≥ 99.8 % identical quantized features.

## Status

Stillpoint has not yet been tested with people in a real room. What this page describes comes from the design, the simulator and the firmware-versus-reference checks, not from bench measurements, and the simulator is known to be optimistic.

> Not a medical device. A fall alert is a notification, never the only safety measure.
