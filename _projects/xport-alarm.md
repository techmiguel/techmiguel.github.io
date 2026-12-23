---
title: XPort Alarm System
seo_title: "XPort Alarm System: 8-zone C8051F320 alarm over Ethernet | Miguel Angel González Muñoz"
repo: xport-alarm-system
order: 8
related: siac
year: 2025
description: An 8-zone alarm system on a C8051F320 with Ethernet over a Lantronix XPort, plus a Python app for remote administration.
tags: [8051, Ethernet, C, Python]
image: "/assets/img/og.png"
cover: false
description_es: "Un sistema de alarma de 8 zonas sobre un C8051F320 con Ethernet mediante un Lantronix XPort, más una aplicación en Python para administrarlo en remoto."
---

## What it is

A complete security system. Firmware on a Silicon Labs C8051F320 watches 8 alarm zones and 8 supervision lines that detect cut or disconnected sensor wires. A Lantronix XPort bridges its UART to Ethernet, and a desktop app monitors and controls several devices over the network.

```
P1[0..7]  ← alarm sensors (normally closed)
P2[0..7]  ← wire-cut detectors
P0.0      ← IP reset button (hold 3 s)
UART0 ↔ XPort ↔ TCP :10001 ↔ PC app
```

## Protocol

Plain text, `\r\n`-terminated, easy to debug with any TCP client.

| Firmware → PC | Meaning |
|---|---|
| `Z<n>:<s>` | Zone n changed state |
| `!Z<n>` | Alarm in zone n |
| `C<n>:<s>` | Sensor wire connected / cut |

| PC → firmware | Action |
|---|---|
| `S` | Full status |
| `R` | Reset alarm |
| `E <n>` / `D <n>` | Enable / disable zone |

## PC application

Python + Tkinter: real-time view of the 8 zones, per-zone enable, device names per IP, event history with CSV export, admin/operator roles and automatic reconnection. Ships as a Windows `.exe`.

## Checked without the hardware

The panel was delivered in 2025 and the project is closed. Afterwards I added what lets anyone build and check the code without the original tools or the board: an open-source SDCC build of the firmware, a device simulator that speaks the same protocol on TCP 10001, and a pytest suite for the application that CI runs on Linux and Windows. The application now also forces a password change on the first login with the default administrator account. An end-to-end test runs the firmware image in the uCsim 8051 simulator, connects the application's protocol layer to it and drives the ports: zone changes, alarms, cut wires, reset and the 3 s IP-reset hold. uCsim models a generic 8051, not the C8051F320, so oscillator, crossbar and watchdog are outside that test.
