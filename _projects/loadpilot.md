---
title: LoadPilot
seo_title: "LoadPilot: load manager for hybrid solar inverters (ESP8266, ESP32-S3, Modbus) | Miguel Angel González Muñoz"
repo: LoadPilot
order: 1
related: smartrele
year: 2026
description: A load manager for hybrid solar inverters that stretches the battery through grid outages. Piloted at home, then sold to a client, where it is in service.
tags: [ESP8266, Modbus, Solar, C++]
quote: It manages the panels on its own, so the food stays good without anyone touching anything.
quote_by: the client, after the first outage
featured: true
diy: build
status: "in service"
status_es: "en servicio"
status_kind: "ok"
proof: "Running at a client's solar installation with four freezers, and at home since 26 Nov 2026."
proof_es: "Funciona en la instalación solar de un cliente con cuatro congeladores, y en casa desde el 26 de noviembre de 2026."
thumb: "/assets/img/loadpilot/client-esp32s3-top.jpg"
thumb_alt: "The client's ESP32-S3 master, on perfboard"
thumb_alt_es: "El maestro con ESP32-S3 del cliente, en placa perforada"
lab: "/lab/loadpilot/"
image: "/assets/img/loadpilot/client-esp32s3-top.jpg"
cover: false
description_es: "Un gestor de cargas para inversores solares híbridos que estira la batería durante los apagones. Probado en casa y vendido después a un cliente, donde está en servicio."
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
- **Talks to the relays over ESP-NOW,** with or without a router, every packet authenticated with the relay password; the SmartRele REST API stays as a fallback, and the master can update the relays' firmware over ESP-NOW. After a restart it asks each relay what it is doing first, so a running duty cycle carries on instead of starting over.
- **Grid-return guarantee:** grid presence confirmed from two independent signals; loads always come back with the grid.
- **Works without internet.** Local web UI with 7-day history; internet only adds NTP and a Telegram bot.

## Architecture

The control core is portable C++ behind swappable interfaces, so the same logic runs against the real inverter, a simulator and host unit tests.

```
lib/core/      config, SOC estimator, rules, safety, history,
               ESP-NOW relay protocol (no Arduino)
lib/sim/       simulated inverter and relays
lib/inverter/  read-only Modbus RTU drivers (Sumry, SRNE)
lib/relay/     SmartRele HTTP client (fallback)
```

All of it fits an ESP8266: TLS for Telegram with ~12 KB of free heap, history in flash blocks, boot guard and safe mode.

## The board: LP-H1

LP-H1 is the master board I designed so that LoadPilot does not depend on a dev board soldered to perfboard. One board, meant to fit several inverter models:

![LP-H1 rev B, 3D render with the RJ45, USB-A and USB-C connectors](/assets/img/loadpilot/lp-h1-hero.webp)

- ESP32-S3 module, 5 V from **USB-C** (left edge).
- One **RJ45** for RS232 (MAX3232E) or RS485 (SP3485), each on its own UART.
- One **USB-A** host port for inverters with a USB-serial bridge, like the CH340 inside the client's Bluesun.
- Four status LEDs (power, Wi-Fi, inverter, relays), two buttons, a header for the first flash, and a 3D-printable enclosure.
- 90 × 70 mm, two layers, every part on the top side.

| Top | Bottom |
|---|---|
| ![LP-H1 top side](/assets/img/loadpilot/lp-h1-top.webp) | ![LP-H1 bottom side](/assets/img/loadpilot/lp-h1-bottom.webp) |

The render is from the KiCad design. KiCad 10 ships no 3D models for these three connectors, so the RJ45 and USB-C are the manufacturers' models and the USB-A is drawn from the dimensions in its drawing. The board files themselves are unchanged.

### Why a matrix of solder jumpers

An RJ45 on an inverter is a shape, not a standard. The jack says nothing about which of its eight contacts carries what. On my home inverter, a Sumry ECO-LV, I measured it: pin 1 transmits, pin 2 receives, pin 8 is ground, and **pin 4 carries about +13 V**. Another inverter can use the same jack for RS485, with A and B on other contacts, and the client's Bluesun skips the RJ45 altogether and talks over USB. A board with the Sumry pinout wired in copper would fit the Sumry and nothing else, and plugged into the wrong inverter it could put a supply on a data line.

The matrix moves that decision from the copper to the installer. It has one row per RJ45 contact (1, 2, 3, 5, 6, 7, 8) and one column per signal (TX, RX, A, B, GND): 35 pads. A blob of solder on a pad joins that contact to that signal. RS232 takes three blobs, RS485 two or three.

Why I think this is the right trade for this board:

- **One design for every inverter.** No hardware variants, no second BOM, no stock of the wrong one.
- **Safe out of the box.** All 35 jumpers ship open, so a new board connects nothing to the inverter until someone has read its manual.
- **Pin 4 cannot be connected.** It has no row and no pad. The +13 V I measured on the Sumry can never reach the board, whatever the installer solders.
- **Reversible.** A wrong blob comes off with a soldering iron and some wick. No cut traces, no new board.
- **It costs nothing to make.** The pads are bare copper in the PCB itself. They add no parts to the BOM or the assembly.
- **The setting is visible.** You can check it by eye against the printed labels, and it cannot change with vibration the way a loose jumper cap can.

On site, with my Sumry as the example (pin 1 transmits, pin 2 receives, pin 8 is ground):

1. Board unplugged. Take the pinout from the inverter manual, or measure it.
2. Three blobs, one per row: row **1** → **RX** (what the inverter sends comes in on the board's RX), row **2** → **TX**, row **8** → **GND**. Every other row stays empty.
3. Check by eye: one blob per used row, never two in the same row. A continuity beep from the RJ45 contact to its pad confirms it.
4. Straight RJ45 cable, 5 V on the USB-C, pick the port and baud rate in LoadPilot. The **INV** LED stays on when the inverter answers and blinks when it does not.

An RS485 inverter is the same with two blobs on **A** and **B** (plus GND if its manual asks), and **TERM 120R** only at the end of a long line. An inverter with a USB port skips the matrix entirely and uses the USB-A.

The cost is that the installer needs the pinout and a soldering iron once. For a board that is set up once and then stays bolted next to one inverter for years, I think that is the right side of the trade.

### What about two RJ45 jacks?

The obvious alternative is two jacks, one wired for RS232 and one for RS485, so that nobody has to solder. I like the idea, and it would make the most common case plug-and-play. But two jacks only fix the *standard*, not the *pinout*: two RS485 inverters can still put A and B on different contacts, and two RS232 inverters can still swap TX and RX. So each jack would still need its own mapping, either jumpers or a custom cable. The second jack also costs about 16 mm of board edge and another opening in the enclosure, and it gives the installer a second socket to plug into by mistake.

Where a second jack would really pay off is RS485 pass-through, so LoadPilot can share a bus with a BMS or a second inverter. That is an idea for a later revision, not part of rev B.

### Verification

**Rev B, ready to order, not fabricated (yet).** Before ordering, it went through [kicad-verify](/projects/kicad-verify/): 35 of 43 requirements verified, 0 failed. Its independent review found four real defects that ERC and DRC had passed, and all four are fixed in rev B:

- The flashing header could back-feed the 3.3 V regulator.
- There was no TVS on the USB-C input.
- There was no TVS on the RS485 lines.
- The RS232 transceiver lacked the 1 µF capacitor its ESD rating requires.

Still open: a 1:1 fit check with the real parts, the fab house's placement preview, and the prototype itself. Schematic, Gerbers, BOM and enclosure are in [`hardware/loadpilot-board`](https://github.com/techmiguel/LoadPilot/tree/main/hardware/loadpilot-board).

## Deployments

LP-H1 is the board for everyone else. The two masters in service today are dev boards soldered to perfboard:

- **Home pilot:** a Sumry ECO-LV 3.6 kW on a 24 V LiFePO4 pack. D1 Mini with a MAX3232 on the inverter's RJ45 RS232 port, running since 26 Nov 2026.
- **Client:** a Bluesun SPI-10K-UP installation with four freezers. ESP32-S3 dev board acting as USB host for the inverter's CH340 bridge.

The latest release, v0.4.3, is for the D1 Mini master; the ESP32-S3 master runs the 0.5.0 code, not released yet.

| | Home pilot: D1 Mini + MAX3232 | Client: ESP32-S3 dev board |
|---|---|---|
| Top | ![D1 Mini master on perfboard, top](/assets/img/loadpilot/home-d1mini-top.jpg) | ![ESP32-S3 master on perfboard, top](/assets/img/loadpilot/client-esp32s3-top.jpg) |
| Bottom | ![D1 Mini master on perfboard, bottom](/assets/img/loadpilot/home-d1mini-bottom.jpg) | ![ESP32-S3 master on perfboard, bottom](/assets/img/loadpilot/client-esp32s3-bottom.jpg) |

## Try the rules

The rule engine from `lib/core/Rules.cpp` runs in the browser against a simulated day: [cut the grid and watch the freezer ration itself](/lab/loadpilot/). The page uses the compiled C++ as its reference — 810 states, zero disagreements.

## Build it yourself

This is the master that runs the home pilot: a Wemos D1 Mini with a MAX3232 on the RS232 port of an ECO-LV 3.6 kW inverter (Sumry/PowMr family). It only reads the inverter and never writes to it. The LP-H1 board above is not fabricated (yet), so the guide uses the perfboard build. The full guide, in Spanish, is [`docs/GUIA.md`](https://github.com/techmiguel/LoadPilot/blob/v0.4.3/docs/GUIA.md).

### 1. Parts

- Wemos D1 Mini (ESP8266)
- MAX3232 module (3.3 V), to convert the inverter's RS232
- A network cable (RJ45), one end cut off for soldering
- A 5 V USB supply
- To switch loads, one [SmartRele](/projects/smartrele/) per load (up to four with the D1 Mini). Without relays it still reads the inverter.

### 2. Wiring

The inverter's RJ45 "RS232" port, T568B cable:

| RJ45 pin | Colour | Goes to |
|---|---|---|
| 1 | white-orange | MAX3232 R1IN |
| 2 | orange | MAX3232 T1OUT |
| 8 | brown | MAX3232 GND |
| 4 | blue | **nothing**: it carries +12 V |

| MAX3232 | D1 Mini |
|---|---|
| VCC | 3V3 |
| GND | G |
| R1OUT | D7 |
| T1IN | D8 |

### 3. Flash it

With [PlatformIO](https://platformio.org/) and the [v0.4.3 release](https://github.com/techmiguel/LoadPilot/tree/v0.4.3):

1. Copy `include/secrets.example.h` to `include/secrets.h` and fill in the Wi-Fi, the master's own access-point password and the web password (`LP_ADMIN_PASS`). This file never goes into Git.
2. Adjust `data/config.json`, or leave it and configure from the web page later.
3. With the board on USB:

```
pio run -e d1mini -t uploadfs
pio run -e d1mini -t upload
```

`uploadfs` erases the stored history, so use it only on the first install.

### 4. What you should see

The master's web page at `http://<master IP>/` on your network, or at `http://192.168.4.1/` from its own `LoadPilot-xxxxxx` network. Sign in with `LP_ADMIN_PASS` and it shows the battery level, whether the grid is up, the load and one card per relay. The page is in Spanish. To add a relay, open **⚙ Ajustes → Añadir relé**. A SmartRele on firmware 1.3, the version on the tested v3.1 board, has no ESP-NOW, so open **¿No aparece?** and type its IP address; the master then talks to it over Wi-Fi. Firmware 1.4 and later adds automatic pairing over ESP-NOW, which this guide does not cover. Start with **Solo observar** (observation only), where the master decides and logs but does not switch anything, until the rules do what you expect.

No inverter at hand? `python scripts/mock_api.py` serves the same web page with 24 hours of simulated data at `http://localhost:8765` (session password `prueba`).
