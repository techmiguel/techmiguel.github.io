---
title: "Linux on an ESP32 in 3 s. Nobody said how many mA"
date: 2026-12-12 21:45:00 -0400
tags: [ESP32, NEO, Power, Measurement]
description: "Espressif booted Linux 6.18 on the ESP32-S31: a shell in about 3 s and about 10 MB of PSRAM free. From NEO's bench, the idle current is what I still need."
image: /assets/img/posts/linux-on-esp32-s31-power.png
sources:
- title: 'Linux on a Microcontroller: The ESP32-S31'
  author: Mahavir Jain
  publisher: Espressif Developer Portal
  date: '2026-12-10'
  url: https://developer.espressif.com/blog/2026/12/linux-on-esp32-s31/
charts:
- bars:
  - label: Listening for the wake word
    value: 118.9
  - label: Wake word + inference
    value: 137.4
  - label: Sending audio over Wi-Fi
    value: 153.1
  - label: Speaking the answer
    value: 301.7
  id: neo-current-by-state
  label_header: State
  note: Mean current per state; listening runs the rest of the day, the other states last seconds per interaction.
  source_text: own measurement (INA219, neo-robot)
  title: NEO current by state at the 5 V input
  unit: mA
---

![A chip outline with a solid core and an open arc above it, like a gauge with no reading](/assets/img/posts/linux-on-esp32-s31-power.png)

Espressif has booted Linux on a microcontroller, and the write-up is careful and impressive. I read it looking for one line, the current draw while it sits idle, and that line is not there. On a battery device, that number decides almost everything.

## What Espressif showed

A kernel based on Linux 6.18 boots on the ESP32-S31, which has two RISC-V cores at 320 MHz with an Sv32 MMU, and reaches a CPython 3.12 prompt. The image is built with Buildroot and flashed with esptool [[1]](#src-1). The kernel runs from flash. Linux gets 13,964 KB of the board's 16 MB of PSRAM, and about 10 MB is still free after boot. The shell prompt appears 8.5 s after reset, but 2.0 s of that is a development countdown in U-Boot and 3.2 s is Python starting; without them, Espressif puts it at about 3 s [[1]](#src-1). It scores about 788.8 CoreMark iterations/s per core [[1]](#src-1). It is a preview. Under Linux there is no Wi-Fi or Bluetooth yet, the cores' FPU is not used yet so floating-point runs in software, the root filesystem is read-only, and secure boot integration is still on the roadmap [[1]](#src-1).

## PSRAM is not free memory

PSRAM has worked well for me when the problem is capacity. The [gesture classifier](/projects/gesture-recognition/) keeps its 300 KB tensor arena there because it does not fit in the internal DRAM left after FreeRTOS and Wi-Fi.

[NEO](/projects/neo/) taught me the other half. The first version kept its inference buffers in PSRAM, and the watchdog fired. With Wi-Fi active, PSRAM access stalled long enough to trip it. The fix was to move the buffers into internal SRAM. That is why the MFCC buffer is 23.7 KB and the arena is 150 KB, and every kilobyte was a negotiation. **What broke NEO was timing, not capacity.**

In this demo, Linux's working memory is PSRAM and Wi-Fi does not run under Linux yet [[1]](#src-1). So the exact condition that broke my board is absent. That is reasonable for a preview. It is also the test I would want to see next, before I believed the 10 MB [[1]](#src-1) was usable for anything with a deadline.

## The number I would want first

When I measured NEO state by state with an INA219 at its 5 V input, almost all of the energy went to waiting:

{% include chart.html id="neo-current-by-state" %}

Listening for the wake word draws 118.9 mA. Speaking draws 301.7 mA, but only for seconds per interaction, while listening runs the rest of the day. That is the whole argument of [the battery post](/blog/2026/battery-goes-to-listening/). It is also why NEO's power roadmap is about sleep: Wi-Fi off, CPU at 80 MHz, and a wake word that keeps working while everything else is asleep.

So the question I bring to Linux on the S31 is not about CoreMark. It is how much current the board draws when nothing is happening.

## What a kernel changes, in my opinion

This part is opinion, not measurement. A full kernel brings things a FreeRTOS loop does not have: a scheduler with more to do, memory management through an MMU, and a filesystem. I do not know what that costs in milliamperes at idle, and the article does not say.

Two numbers from the news worry me for an always-listening device. First, boot time: about 3 s to a shell once the development extras are removed [[1]](#src-1). NEO goes from "Hola NEO" to confirmation in a median of 1.1 s. If saving power means powering down and cold-booting, Linux gives that time away. Second, the FPU is not used yet, so floating-point runs in software [[1]](#src-1). NEO's front-end is a Hann window, an FFT, a log and a DCT, all of it floating-point math. Until that changes, it means either software floating-point or a fixed-point rewrite. The int8 CNN, at 16,024 B, is the easy part.

None of this makes the demo less interesting. It means the demo answers "can it boot" and leaves "can it wait" open.

## What is still untested, on both sides

- **Linux idle current on the S31:** not published in the source, and I have not measured it.
- **Linux plus Wi-Fi plus PSRAM under load:** not possible yet, because Wi-Fi is not supported under Linux in the preview [[1]](#src-1).
- **My own autonomy figures:** the currents are measured, but the boost efficiency of **0.85** is an assumption, and a full discharge has not been run.
- **I have not had an S31 on my bench.** Everything above about it comes from the article.

My view, as opinion: Linux on a microcontroller is a real step for devices on mains power that want Python and a shell. For something on three 18650 cells that spends its life listening, the deciding number is not the boot time or the benchmark. It is the current at idle, and nobody has shown it yet. Can a full kernel wait for a wake word at anything close to 118.9 mA, or does running Linux mean giving up the deep sleep that NEO still has not achieved?

---

Related: [how long NEO lasts on a pack](/lab/autonomy/), with the measured current of every state turned into days.
