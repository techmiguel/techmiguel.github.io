---
title: SIAC
repo: siac-environmental-monitoring-system
order: 9
related: xport-alarm
year: 2022
description: An open-hardware environmental information system for citizens. My undergraduate thesis at CUJAE, published in a peer-reviewed journal.
tags: [Arduino, Raspberry Pi, MQTT]
image: https://raw.githubusercontent.com/techmiguel/siac-environmental-monitoring-system/main/docs/diagrams/hardware-block-diagram.png
status: "published"
status_es: "publicado"
status_kind: "ok"
description_es: "Un sistema de información ambiental con hardware abierto para la ciudadanía. Mi trabajo de fin de carrera en la CUJAE, publicado en una revista con revisión por pares."
diy: build
---

## The problem

Citizens rarely have real-time environmental information about their surroundings, and commercial weather stations are expensive and proprietary, especially under the resource constraints of Cuba in 2022.

## The system

A two-tier architecture for about **$108** in parts:

- **Sensor node:** Arduino Mega 2560 measuring temperature, humidity, light and rain level, with an LCD, a keypad for configuration and threshold alarms.
- **Processing node:** Raspberry Pi 3B running a Mosquitto MQTT broker and Node-RED dashboards.
- **Link:** ESP-01 Wi-Fi with MQTT.

Every part was chosen against alternatives under real constraints: what was available in Cuba, cost, and pin count. The rain gauge, for example, uses an ultrasonic sensor so nothing touches the water.

## Results

72 hours of continuous operation, ~4,300 packets transmitted, no failures. The firmware uses 10 % of flash and 20 % of SRAM.

## Honest limits

The sensors were never calibrated against reference instruments, light is measured in four qualitative levels, and the rain gauge is a proof of concept. It is an educational prototype, not a weather station.

## Build it yourself

The parts cost USD 108.10 in 2022. The firmware is one Arduino sketch, [`firmware/siac.ino`](https://github.com/techmiguel/siac-environmental-monitoring-system/blob/main/firmware/siac.ino), and the [README](https://github.com/techmiguel/siac-environmental-monitoring-system) has the wiring schematic and photos of the build.

### 1. Parts

Arduino Mega 2560, Raspberry Pi 3B, DHT11, HC-SR04, KY-018 light sensor, DS1307 clock, 16 × 2 I2C LCD (address 0x27), 4 × 4 keypad, ESP-01 and an MB102 breadboard supply, which gives the ESP-01 its 3.3 V. The ESP-01 works on 3.3 V logic, so its RX needs a level shifter from the Mega's 5 V TX.

### 2. Wiring

| Function | Mega pin |
|---|---|
| DHT11 | D5 |
| HC-SR04 trigger · echo | D2 · D3 |
| Light sensor | A0 |
| Keypad rows · columns | 13, 12, 11, 10 · 9, 8, 7, 6 |
| Alarm LEDs: temperature, humidity, rain, light | 53, 52, 51, 50 |
| Wi-Fi and MQTT status LEDs | 44, 45 |
| ESP-01 (AT commands) | Serial2, 9600 baud |
| LCD and DS1307 | I2C |

### 3. Flash it

Install the DHT, RTClib, LiquidCrystal_I2C, Keypad, WiFiEsp and PubSubClient libraries from the Arduino Library Manager. At the top of `siac.ino`, set `WIFI_AP`, `WIFI_PASSWORD` and `server` (the Raspberry Pi's IP), then upload to the Mega 2560.

On the Raspberry Pi, install Mosquitto and add these two lines to `/etc/mosquitto/mosquitto.conf`. They allow anonymous clients, so use it only on your local network.

```
sudo apt-get install mosquitto mosquitto-clients -y
# /etc/mosquitto/mosquitto.conf
allow_anonymous true
listener 1883
```

### 4. What you should see

The LCD shows the readings, and on the Pi `mosquitto_sub -d -t "dat/#"` prints temperature, humidity, rain level, light and the time as they arrive. `mosquitto_pub -t "conf/tiempoEnvio" -m "10"` changes the send interval from the Pi. On the keypad, **A**, **B**, **C** and **D** set the temperature, humidity, rain and light alarm thresholds, and **\*** and **#** the sampling and send intervals.

## Publication

González Muñoz, M. Á., & Cabrera Sarmiento, A. J. (2022). *Diseño e implementación de una maqueta de un sistema de información ambiental al ciudadano.* Revista Cubana de Transformación Digital, 3(3), 4–17. [Read it](https://portal.amelica.org/ameli/journal/389/3893627007/).
