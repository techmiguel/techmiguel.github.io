---
title: SmartRele
seo_title: "SmartRele: open-hardware ESP-12F Wi-Fi mains relay (KiCad, JLCPCB) | Miguel Angel González Muñoz"
repo: smartRele
order: 2
related: loadpilot
year: 2026
description: A single-channel Wi-Fi relay for 110–120 VAC and 10 A loads, built around the ESP-12F. Open hardware, fabricated fully assembled at JLCPCB; v3.2 adds current and mains sensing for a compressor.
tags: [ESP8266, KiCad, Mains, Power]
image: https://raw.githubusercontent.com/techmiguel/smartRele/main/docs/pcb_top.png
featured: true
coming_next: /projects/smartrele/next/
status: "fabricated"
status_es: "fabricado"
status_kind: "ok"
proof: "On the bench it started a 200 W motor, 1.2 kW at start, again and again without a reset."
proof_es: "En el banco arrancó un motor de 200 W, 1,2 kW en el arranque, una y otra vez sin reiniciarse."
thumb: "/assets/img/posts/relay-v32/v31-pcb-top.png"
thumb_alt: "KiCad render of the fabricated v3.1 board, top side"
thumb_alt_es: "Render en KiCad de la placa v3.1 fabricada, cara superior"
lab: "/lab/relay/"
diy: build
description_es: "Un relé Wi-Fi de un canal para cargas de 110–120 VAC y 10 A, con ESP-12F. Hardware abierto, fabricado con montaje completo en JLCPCB; la v3.2 añade medida de corriente y de red para un compresor."
---

## What it is

The fabricated board, v3.1, is a 66.5 × 49 mm, two-layer board that switches a mains load from an ESP-12F: isolated HLK-PM01 supply, fuse and varistor protection, a 16 A Omron relay, and every part on the top side, so nothing is soldered by hand.

The boards came back correctly assembled, and on the bench it started a 200 W motor (1.2 kW at start, read on the inverter feeding the bench; v3.2 will measure it on the board) again and again without a reset.

**v3.2** is the next revision, designed for a refrigerator compressor. It is now the design on the repository's `main` branch, verified in KiCad and not fabricated (yet) ([every decision, explained](/blog/2026/mains-relay-design-decisions/), [repository](https://github.com/techmiguel/smartRele)):

- **Load current:** an ACS724 Hall sensor (0.85 mΩ primary, 60 A continuous) in series with the line, read as RMS every 2.3 s.
- **Mains loss:** an EL817 optocoupler pulses once per half-cycle; after 40 ms without a pulse, checked every 10 ms, the firmware opens the relay within 50 ms and restarts the 5 min start-up delay.
- **RC snubber across the load** (100 Ω + 100 nF X2), so the compressor's inductive current does not arc the contact when it opens.
- **Routed isolation slots** between relay input and output: 3.0 mm creepage, enforced by a DRC rule.
- **One-sided assembly:** every part on the top side, on a 66.5 × 63.5 mm board. DRC 0 errors with schematic parity; mains copper at least 4.50 mm from low-voltage pours and 5.77 mm from low-voltage pads and tracks.
- **Compressor guard in firmware:** 5 min minimum off time, at most 6 starts per hour; a start is delayed, never lost.

![SmartRele v3.2, top side](/assets/img/posts/relay-v32/v32-pcb-top.png)

## 230 VAC versions

Two 230 VAC 50 Hz variants of v3.2 live in the repository as separate KiCad projects. Both are design only: not fabricated (yet), not tested and not certified.

- **[`eu-230v/`](https://github.com/techmiguel/smartRele/tree/main/eu-230v):** a 300 VAC varistor, three 47 kΩ resistors in series to feed the mains sensor, 5 mm clearance and creepage between mains and low voltage, and 2.5 mm between line and neutral. It keeps the HLK-PM01, which is specified for only 2500 VAC input to output, so this one is not ready to order.
- **[`eu-230v-irm03/`](https://github.com/techmiguel/smartRele/tree/main/eu-230v-irm03):** the same board with a Mean Well IRM-03-5 supply, type-approved by TÜV Rheinland to EN 62368-1, with 4.2 kVAC input to output. Fabrication files are ready; a question to Mean Well on one pin, the fab's placement preview and a bench check of the output capacitor are still open.

Both pass ERC, DRC and the [kicad-verify](/projects/kicad-verify/) fab gate. A CE marking checklist, with the conflicts it found, is in [`eu-230v/COMPLIANCE.md`](https://github.com/techmiguel/smartRele/blob/main/eu-230v/COMPLIANCE.md).

## Design highlights

- **Strict mains / low-voltage zoning**, enforced by custom design rules: 4 mm between zones, 2 mm between mains nets.
- **Antenna keep-out that means it:** the ESP-12F antenna overhangs a cut-out, with no copper and no FR-4 below it.
- **Duplicated power path** on both copper layers, sized for 10 A with ~12 °C rise (IPC-2221).
- **Robust start-up:** RC delay on EN/RST and the relay held open during reset.
- **Programming header powered at 5 V**, not 3.3 V — the AMS1117's internal diode and the ESP8266's radio-calibration peaks both make 3.3 V adapters a bad idea.

## Enclosure

A parametric FreeCAD enclosure, checked for zero interference against the assembled board's 3D model.

| Closed | Open |
|---|---|
| ![Enclosure closed](https://raw.githubusercontent.com/techmiguel/smartRele/main/enclosure/img/enclosure_closed.png) | ![Enclosure open](https://raw.githubusercontent.com/techmiguel/smartRele/main/enclosure/img/enclosure_open_with_pcb.png) |

## Firmware

A web page and a JSON REST API: manual control, timers, on/off cycles and up to 16 weekly schedules synchronised over NTP, with OTA updates. Tasmota and ESPHome also run on it.

The firmware on `main` is 1.6.4. On a v3.2 board it also runs the mains-loss cut-off, the compressor guard and the load-current reading, with apparent power at a nominal 120 V or 230 V chosen on the settings page (no voltage is measured). It has not been tested on a board yet.

## Verification

DRC, ERC and schematic/PCB parity: 0 errors. Pinouts checked against datasheets with [kicad-verify](/projects/kicad-verify/), which uses this board as its reference.

## Build it yourself

<div class="warn" markdown="1">
**This board switches mains voltage, and a mistake can kill.** Build and install it only if you are qualified to work on mains wiring. This guide covers the fabricated and tested board, **v3.1**, for **110–120 VAC only**: its varistor is not rated for 230 VAC. Before you connect anything, read the [safety section of the v3.1 README](https://github.com/techmiguel/smartRele/blob/v3.1/README.md#safety):

- The load current does not flow through the on-board fuse. Install a **circuit breaker or fuse of 10 A or less** upstream, for this output alone.
- **Never connect the programming header (J3) while the board is on mains.**
- The board has no earth terminal. If the appliance has an earth conductor, join it straight from the supply to the appliance, outside the enclosure.
- Mount it in an **insulating enclosure**, with metal screws only in MH1 and MH2. The printed enclosure is not certified: for a permanent installation, print it in a flame-retardant material or put it inside an approved junction box.
</div>

Everything below comes from the [`v3.1` tag](https://github.com/techmiguel/smartRele/tree/v3.1). The `main` branch now holds v3.2, which is not fabricated (yet), so its fabrication files are for a different board.

### 1. Order the board

Every part is on the top side, so JLCPCB assembles it completely and nothing is soldered by hand.

1. Upload [`fabrication/gerbers_JLCPCB.zip`](https://github.com/techmiguel/smartRele/blob/v3.1/fabrication/gerbers_JLCPCB.zip) (2 layers, 1.6 mm).
2. Turn on **PCB Assembly** for the top side and upload [`BOM_JLCPCB.csv`](https://github.com/techmiguel/smartRele/blob/v3.1/fabrication/BOM_JLCPCB.csv) and [`CPL_JLCPCB.csv`](https://github.com/techmiguel/smartRele/blob/v3.1/fabrication/CPL_JLCPCB.csv).
3. Before paying, check in JLCPCB's viewer that U2 and K1 sit on their pads, the J1 wire entry faces the board edge, J3 pin 1 lands on the square pad (GND), and every BOM line has a part selected.

The enclosure (STL files and print notes) is in [`enclosure/`](https://github.com/techmiguel/smartRele/tree/v3.1/enclosure).

### 2. Flash it the first time

With the board **disconnected from mains**:

| USB-serial adapter (3.3 V logic) | J3 |
|---|---|
| TX | RX |
| RX | TX |
| GND | GND (pin 1, square pad) |
| 5 V (VBUS) | 5V |

J3 takes 5 V, not 3.3 V: a typical adapter's 3.3 V pin cannot supply the current peaks of the ESP8266. Hold **SW1** (GPIO0), press and release **SW2** (RST), then from [`firmware/`](https://github.com/techmiguel/smartRele/tree/v3.1/firmware):

```
pio run -e esp12f -t upload
```

Later updates go over Wi-Fi (OTA), so J3 is only needed once.

### 3. What you should see

On first boot it opens a `SmartRele-XXXXXX` access point. Join it, give it your Wi-Fi network, and the relay's web page and JSON API are on your network. Holding SW1 for 8 s erases the Wi-Fi settings. Only then, with the board in its enclosure and the breaker in place, wire the mains terminal J1: pin 1 neutral, pin 2 load output, pin 3 line.

The tested v3.1 board runs firmware 1.3.0, the version in this tag. The firmware on `main` (1.6.4) adds features for v3.2 and has not been tested on a board yet.
