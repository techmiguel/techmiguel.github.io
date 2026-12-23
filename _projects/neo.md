---
title: NEO
seo_title: "NEO: open-source ESP32-S3 voice assistant with an on-chip wake word | Miguel Angel González Muñoz"
repo: neo-robot
order: 3
related: gesture-recognition
year: 2026
description: An open-source ESP32-S3 voice assistant. The wake word runs offline on the chip; Whisper, a local LLM and streamed speech run on a home server. Every number is measured on the real board.
tags: [ESP32-S3, TinyML, LLM, Voice]
image: https://raw.githubusercontent.com/techmiguel/neo-robot/main/docs/metrics/consumo_20261024_preliminar/traza_interaccion.png
featured: true
diy: build
status: "measured on the board"
status_es: "medido en la placa"
status_kind: "ok"
proof: "95.7 % wake-word accuracy with a 16 KB int8 model, and 1.1 s from “Hola NEO” to confirmation."
proof_es: "95,7 % de acierto en la palabra de activación con un modelo int8 de 16 KB, y 1,1 s desde «Hola NEO» hasta la confirmación."
thumb: "https://raw.githubusercontent.com/techmiguel/neo-robot/main/docs/metrics/consumo_20261024_preliminar/traza_interaccion.png"
thumb_alt: "Power trace of one interaction, measured on the board"
thumb_alt_es: "Traza de consumo de una interacción, medida en la placa"
lab: "/lab/wakeword/"
description_es: "Un asistente de voz de código abierto con ESP32-S3. La palabra de activación se reconoce sin conexión en el chip; Whisper, un LLM local y la voz por streaming van en un servidor de casa. Cada cifra está medida en la placa real."
---

## The idea

A hackable, privacy-friendly voice assistant you can build on a breadboard. You say **"Hola NEO"** and a 16 KB int8 model recognises it **on the chip, offline**. A Python server on your PC then transcribes the question, answers it with a local LLM and speaks the answer back through the board.

```
ESP32-S3: mic → wake word (TFLite Micro + ESP-NN) → VAD
              ── PCM 16 kHz over WebSocket ──▶
Server:   Whisper → intent ─┬─ command → real APIs
                            └─ question → LLM (Ollama / Groq)
          → TTS by fragments ── streamed back ──▶ speaker
```

## Key decisions

- **Only the wake word runs on the chip.** Commands live on the server and grow without reflashing.
- **Keywords before the LLM.** Weather, crypto, news and exchange rates skip the LLM: faster, free, no hallucinations.
- **Streaming.** LLM tokens are cut into phrases, synthesised and played as soon as each one is ready.
- **Inference buffers in internal SRAM.** Accessing PSRAM with Wi-Fi active tripped the watchdog.

## Measured results

| Metric | Value |
|---|---|
| Wake word test accuracy (int8, two speakers) | 95.7 % (71–77 % true positives on other voices) |
| Inference with ESP-NN kernels | 0.32–0.40 s (2.6 s without) |
| End of "Hola NEO" → wake word confirmed | **1.1 s** median |
| End of question → first audio of the answer | 5.1 s (cloud, commands) to 18 s (local LLM, long prompt) |
| Word error rate (cloud / local) | 3.1 % / 5.1 % |
| Idle power, listening | 0.60 W |

![Wake word confusion matrix](https://raw.githubusercontent.com/techmiguel/neo-robot/main/docs/metrics/wake_word_20261020/matriz_confusion_int8.png)

The wake word also runs in your browser, with the same front-end and the same weights: [try it on a real clip or your own voice](/lab/wakeword/). The measured currents become a battery estimate in [how long NEO lasts](/lab/autonomy/).

## Failure modes, handled

Every error message is prerecorded in the firmware, so NEO can tell you the server is down without needing the server. After 10 minutes idle, Wi-Fi sleeps and the CPU drops to 80 MHz while the wake word keeps listening.

## The board

NEO Lite is a 31 × 43 mm custom PCB with USB-C, designed in KiCad for assembly at JLCPCB and not fabricated (yet). NEO Compact, a 30 × 51 mm four-layer demonstration design with a battery charger and fuel gauge, has its fabrication files ready and is not fabricated (yet) either.

{% include spin.html slug="neo-lite" caption="NEO Lite, 31 × 43 mm — click to pause, flip to see the back" alt="360 degree view of the NEO Lite board" %}

## Build it yourself

This is the build that runs today: a breadboard around an ESP32-S3 devkit, released as [v1.0.0](https://github.com/techmiguel/neo-robot/tree/v1.0.0). The NEO Lite and NEO Compact boards above are not fabricated (yet). Wiring details and the traps are in [`docs/hardware.md`](https://github.com/techmiguel/neo-robot/blob/v1.0.0/docs/hardware.md), and setup in the [README](https://github.com/techmiguel/neo-robot/blob/v1.0.0/README.md). It takes about 30 minutes plus a PC on the same network.

### 1. Parts

- Freenove ESP32-S3 WROOM CAM (FNK0085), N8R8 module. Any ESP32-S3 with 8 MB of flash and PSRAM should work if you adapt the pins.
- INMP441 I2S microphone (3.3 V)
- PCM5100A + PAM8403 module, I2S DAC and amplifier in one (5 V)
- 8 Ω, 2 W speaker
- SSD1306 OLED, 128 × 64, I2C (3.3 V)

### 2. Wiring

| Part | Pin | ESP32-S3 |
|---|---|---|
| INMP441 | WS · SCK · SD | GPIO 1 · GPIO 3 · GPIO 14 |
| INMP441 | L/R · VDD | GND · 3.3 V |
| DAC module | BCK · LCK · DIN | GPIO 21 · GPIO 47 · GPIO 41 |
| DAC module | SCK · VCC | **GND** · 5 V |
| OLED | SDA · SCL · VCC | GPIO 46 · GPIO 42 · 3.3 V |

Three things that will cost you an evening otherwise:

- **DAC SCK goes to GND.** That turns on the PCM5100A's internal clock; without it the DAC receives audio and outputs nothing.
- **The speaker goes between L+ and L−.** The amplifier output is bridged, so neither speaker wire may touch GND.
- **GPIO 46 is a strapping pin and it is the OLED's SDA.** Flash through the board's native USB connector, or unplug the OLED's SDA while flashing over the CH343 port.

The onboard **BOOT** button is push-to-talk: a short press asks a question without the wake word.

### 3. Server and firmware

The server runs on your PC. The `nube` profile only needs a free Groq API key; the `local` profile runs on your PC with Ollama.

```
git clone --branch v1.0.0 https://github.com/techmiguel/neo-robot.git
cd neo-robot/servidor
python -m venv .venv            # then activate it
pip install -e ".[dev]"
cp .env.example .env            # set GROQ_API_KEY
python -m src.server.ws_server --perfil nube
```

```
cd neo-robot/firmware
cp src/config_local.example.h src/config_local.h   # set NEO_SERVIDOR_HOST to your PC's IP
pio run -e esp32dev --target upload
pio device monitor -e esp32dev
```

### 4. What you should see

NEO opens a `NEO-Config` access point. Join it from your phone, open `http://192.168.4.1`, enter your Wi-Fi, and it connects and finds the server. Say **"Hola NEO"**, wait for the greeting and ask, in Spanish, *"¿Cuál es la capital de Japón?"*. The wake word was trained on two voices; if it does not wake for yours, the README explains how to train it on your voice.

**Power:** on USB it just works. Speaking peaks at about 0.8 A at 5 V, so for the battery build a single 18650 through an MT3608 boost converter browns out and resets the ESP32-S3. Three cells in parallel (1S3P) behind a TP4056 with protection hold, but brownouts may come back near the end of a discharge. The common ground is the protection board's OUT−, never B−.
