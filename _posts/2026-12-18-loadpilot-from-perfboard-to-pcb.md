---
title: "LoadPilot: from a freezer in a blackout to a board of its own"
date: 2026-12-18 18:00:00 -0400
tags: [LoadPilot, Solar, Modbus, PCB, Hardware]
description: "The story of LoadPilot so far: a home pilot on perfboard, a client with four freezers, a memory fight on an ESP8266, and LP-H1, a board meant to fit several inverters."
image: /assets/img/loadpilot/lp-h1-hero.webp
---

![LP-H1 rev B, 3D render](/assets/img/loadpilot/lp-h1-hero.webp)

The problem started with a battery that lied. My solar inverter, a Sumry ECO-LV 3.6 kW on a 24 V LiFePO4 pack, reported **100 % at 26.2 V**. On that pack, 26.2 V is about 40 %. During a long grid outage the house drains the battery on whatever happens to be plugged in, and the one number that should tell you when to stop was off by sixty points.

[LoadPilot](/projects/loadpilot/) is what I built to fix that. It reads the inverter, works out the real state of charge, and switches loads on and off with per-load rules, so the freezer keeps running and the rest waits. This post is the story so far, with the numbers I can back up and the ones I cannot yet.

## Night one: 25 November

The first commit is from 25 November 2026. The control core went in that same day: an SOC estimator, a rule engine with hysteresis, a safety layer and a simulated blackout to test it against. All of it is plain C++ with no `Arduino.h`, so it runs on the PC. Today that is 154 test functions in 13 suites.

The hardware was a D1 Mini (ESP8266) and a MAX3232 on a piece of perfboard, plugged into the inverter's RJ45 port. Before soldering anything to that port I measured it: pin 1 transmits, pin 2 receives, pin 8 is ground, and **pin 4 sits at about +13 V**. That last one matters later.

The first real bug was memory. With Telegram connected, the ESP8266 had about 5 KB of RAM left, and after using the relay the web page and the bot both stopped answering. A memory diet that night brought it to about 12 KB.

![The home pilot: D1 Mini and MAX3232 on perfboard](/assets/img/loadpilot/home-d1mini-top.jpg)

## The first time the grid came back

At 01:31 on 26 November the grid came back. LoadPilot read 123 V on register 4502, saw the operating mode change from 3 to 4, and switched the relay on 30 seconds later, with no relay errors. That was the first real event it handled, and it changed the design. Grid presence is now confirmed from two independent signals, and loads always come back with the grid, whatever the rules were doing.

The home master has been in service since that day.

## One rule I never broke

LoadPilot **reads the inverter and never writes to it**. Only Modbus functions `0x03` and `0x04` can be built; anything else is rejected before it reaches the wire, and a self-test checks that on every boot. The vendor app writes settings. LoadPilot does not, and it never will.

That rule has a cost. Grid presence and operating mode have to be inferred from what the inverter reports, not asked for. I would still rather pay it than run code on someone else's house that could change their inverter's settings by mistake.

## The battery number

The SOC estimator gets [its own post](/blog/2026/inverter-soc-estimator/), so here is the short version. The inverter reports current with 1 A of resolution, so pure coulomb counting drifts. The estimator blends counting with a resting-voltage correction and resets at a verified full charge. Its stated ceiling is **±10–15 %**. That is a design figure, not a measured error band. It is good enough to decide "turn the freezer off now", and not good enough to show a client "63 %" and mean it.

One bug from the field: during an outage with a small load, the inverter reported 0 A, the estimator took that as rest, and the battery stayed at 100 %. Since 0.4.1, without grid it subtracts at least what the house is consuming.

## A client with four freezers

The second installation is a client's: a Bluesun SPI-10K-UP with four freezers on a 48 V bank. The client's brief fits in one sentence:

> “What I needed was for it to manage the panels by itself, so the food stays good through a long outage without anybody touching anything.”

This inverter did not look like mine. On the visit of 27 November I found that its communication port is a **USB-B** socket with a CH340 USB-serial bridge inside. So the client's master is an ESP32-S3 acting as a USB host. The protocol has a quirk. The inverter only answers when asked as **slave 255**, and it replies as slave **0x02**:

```text
TX  ff 03 01 00 00 01 90 28
RX  02 03 02 00 63 bc 6d      → SOC 99 %
```

Battery voltage read 54.2 V, solar 364 V at 5.8 A and 2124 W, all checked against the inverter's own screen. Two registers are still unconfirmed: the sign of the battery current and one state register. The firmware reads them, but does not trust them.

![The client's master: ESP32-S3 dev board on perfboard](/assets/img/loadpilot/client-esp32s3-top.jpg)

Both masters in service today are dev boards soldered to perfboard. Underneath they are not pretty, but they work:

| Home pilot, bottom | Client, bottom |
|---|---|
| ![D1 Mini perfboard, bottom](/assets/img/loadpilot/home-d1mini-bottom.jpg) | ![ESP32-S3 perfboard, bottom](/assets/img/loadpilot/client-esp32s3-bottom.jpg) |

## The memory fight

Most of the work in December was not features. It was RAM on the ESP8266. Telegram over TLS needs about 19 KB just for the handshake, and the D1 Mini also serves a web page and keeps seven days of history in flash.

Measured on the home master, from its own log:

| | Before | After (0.4.3) |
|---|---|---|
| Static RAM of the firmware | 49,264 B | 42,636 B (−13 %) |
| Minimum free heap, Telegram connected | 2,320 B | 9,880 B |
| Inverter reads in the test runs | 1 failed of 35 | 0 failed of 245 |

The fixes were dull and effective. Strings moved to flash, at most two web connections wait at a time instead of five, history is read in blocks of 12 records instead of one file open per record, and Telegram waits for 24 KB free before it reconnects. A seven-day CSV, 10,080 samples and 542,231 bytes, now downloads in 10 to 14 seconds. Each of these is one or two manual runs, not a statistic.

## A board for everyone else

Perfboard is fine for two installations I can drive to. It is not something I can hand to someone else. So I designed **LP-H1**: an ESP32-S3 board that reads the inverter over RS232, RS485 or USB, powered from USB-C.

| Top | Bottom |
|---|---|
| ![LP-H1 top](/assets/img/loadpilot/lp-h1-top.webp) | ![LP-H1 bottom](/assets/img/loadpilot/lp-h1-bottom.webp) |

The hard part was not the ESP32. It was the RJ45. My inverter and the client's had already shown me two different ports, and an RJ45 on an inverter is a shape, not a standard: the jack says nothing about which contact carries what. On mine, pin 4 has +13 V on it. A board with my pinout wired in copper would fit my inverter and nothing else, and on the wrong one it could put a supply on a data line.

So the RJ45 goes through a **matrix of 35 solder jumpers**: one row per contact (1, 2, 3, 5, 6, 7, 8), one column per signal (TX, RX, A, B, GND). A blob of solder joins a contact to a signal. Every jumper ships open, so a new board connects nothing until someone has read the inverter's manual. Pin 4 has no row at all, so the +13 V can never reach the board. A wrong blob comes off with a soldering iron. The pads are bare copper, so they add nothing to the BOM. And you can check the setting by eye.

I also thought about two RJ45 jacks, one for RS232 and one for RS485. They would make the common case plug-and-play, but they only fix the standard, not the pinout. Two RS485 inverters can still put A and B on different contacts. Each jack would still need its own mapping, and a second socket is one more place to plug in by mistake. Where a second jack would really help is RS485 pass-through, to share a bus with a BMS. That is for a later revision.

The [project page](/projects/loadpilot/#why-a-matrix-of-solder-jumpers) goes through the matrix in more detail.

## What the checks missed

Before ordering anything, I ran the board through [kicad-verify](/projects/kicad-verify/), my own verification gate for KiCad projects. ERC and DRC were clean. The deterministic checks passed **35 of 43** requirements with none failed. Then the independent review, run against the part datasheets, found **four real defects that ERC and DRC had passed**:

- The flashing header could back-feed the 3.3 V regulator. It now goes through a solder jumper that ships open.
- There was no TVS on the USB-C input.
- There was no TVS on the RS485 lines.
- The RS232 transceiver needed a 1 µF capacitor on VCC for its ESD rating, and had 100 nF.

All four are fixed in rev B. Whether I'd have found them on the bench is not the question. Each one would have cost a board revision, and one of them could have cost a regulator.

## What is not done

I keep this list on purpose, because the numbers above are only worth something next to it:

- **LP-H1 is not built.** Rev B is ready to order, and I have decided not to order it yet. The fit check with real parts, the fab house's placement preview and the prototype are all still open.
- **The 14-day pilot checklist was never closed.** Every number in this post comes from short runs.
- **The ±10–15 % SOC accuracy is a design ceiling.** I have no logged full discharge against a reference yet.
- **Two Bluesun registers are unconfirmed**, including the sign of the battery current, which a coulomb counter depends on.
- **Firmware support for the LP-H1 LEDs and its RS232/RS485 UARTs** is not in LoadPilot yet.

Three and a half weeks, 123 commits on `main`, two masters in service and one board on screen. The freezers are still cold. The schematic, Gerbers, BOM and enclosure are in [`hardware/loadpilot-board`](https://github.com/techmiguel/LoadPilot/tree/main/hardware/loadpilot-board), and the rule engine runs [in the browser](/lab/loadpilot/) if you want to cut the grid yourself.
