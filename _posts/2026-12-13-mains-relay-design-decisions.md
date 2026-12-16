---
title: "Every decision on my mains relay, and what v3.2 changes"
date: 2026-12-13 10:00:00 -0400
tags: [SmartRele, KiCad, Mains, Verification, Motors]
description: "Design decisions on my ESP-12F mains relay PCB: the fabricated v3.1, the v3.2 compressor protections, and why two-sided assembly forced a redesign."
image: /assets/img/posts/relay-v32/v32-pcb-top.png
sources:
  - title: "smartRele, v3.2 branch: schematic, PCB, BOM, firmware and changelog"
    publisher: "GitHub"
    url: "https://github.com/techmiguel/smartRele/tree/v3.2-fridge"
  - title: "HLK-PM01 datasheet"
    publisher: "Hi-Link"
    url: "https://github.com/techmiguel/smartRele/blob/v3.2-fridge/docs/datasheets/hilink_pm01_C209903.pdf"
  - title: "G5RL relay datasheet"
    publisher: "Omron"
    url: "https://github.com/techmiguel/smartRele/blob/v3.2-fridge/docs/datasheets/omron_g5rl.pdf"
  - title: "ESP8266 hardware design guidelines"
    publisher: "Espressif"
    url: "https://github.com/techmiguel/smartRele/blob/v3.2-fridge/docs/datasheets/esp8266_hardware_design_guidelines_en.pdf"
  - title: "ACS724KMA datasheet"
    publisher: "Allegro"
    url: "https://github.com/techmiguel/smartRele/blob/v3.2-fridge/docs/datasheets/allegro_acs724kma_C459326.pdf"
---

My relay board for 110–120 VAC switches lamps and motors. The next revision has to switch a refrigerator compressor, which is a much ruder load. This is every design decision on the board that was fabricated (**v3.1**), then on the one that was not yet (**v3.2**), with the behaviour I expect from each.[[1]](#src-1)

Keep the two apart. **v3.1** is built and had first load tests. **v3.2** passes ERC, DRC and reviews, but is **not fabricated or tested**: everything said about it is calculation, datasheet or simulation. Neither is certified. It is mains voltage.

This is long. It continues [what I checked before paying](/blog/2026/first-board-before-fabrication/) and [what happened when the board came back](/blog/2026/the-board-came-back/); the project page is [SmartRele](/projects/smartrele/), and the start-up and sensor behaviour are interactive in [the lab](/lab/relay/).

## v3.1: the board I paid for

![Render of the v3.1 board, top side](/assets/img/posts/relay-v32/v31-pcb-top.png)

![Full v3.1 schematic](/assets/img/posts/relay-v32/v31-esquema-completo.png)

Two layers, 66.5 × 49 mm, 1.6 mm FR-4, 35 µm copper in the design files, every part on the top side, fully assembled at JLCPCB.

### Mains zone

![v3.1 mains zone schematic](/assets/img/posts/relay-v32/v31-red.png)

**Isolated supply module (HLK-PM01, 5 V / 600 mA).** A capacitive dropper does not isolate, so the programming header would sit at mains potential. A discrete flyback means designing and validating a transformer. The module puts the barrier in one part with published figures, 2,500 VAC input to output.[[2]](#src-2) Expected: 5 V with at most 100 mVpp ripple, and a total load under 300 mA with the relay closed and the radio transmitting.

**The fuse protects the supply, not the load.** F1 (T500mA, time-lag) sits only in the branch to the supply. A small board fuse breaks 35 A; a short at an outlet can be kiloamps. The load needs an external breaker of 10 A or less. Time-lag, because the module draws an inrush pulse charging its input capacitor.

**Varistor after the fuse.** RV1 (07D221K) sits between the fused line and neutral, so if a surge kills it short, F1 disconnects it. It does not conduct on 120 VAC (170 V peak) and clamps transients at about 360 V. The consequence: the board is **110–120 VAC only**. On 230 V it would conduct continuously.

**Relay: Omron G5RL-1A-E-HR, 5 V coil.** SPST-NO, 16 A / 250 VAC, high-inrush version rated for 100 A peak.[[3]](#src-3) It has 8 mm of reinforced insulation between coil and contacts, which removed a clearance exception the previous relay (SRD-05VDC) forced on me. It switches the line only: **with the relay open the load is still connected to neutral**.

**Power path doubled.** 2.5 mm on both layers for 10 A. IPC-2221, assuming the current splits evenly, gives about 12 °C rise. The board limit is 10 A and the copper sets it, not the relay (16 A) or the terminal block (18 A).

**Isolation as rules, not eyesight.** Custom DRC rules demand 4 mm between mains and low voltage and 2 mm between mains nets; ground pours exist only in the low-voltage zone. A rule fails every time it is broken. What it did not cover: the surface path between relay input and output was only **2.25 mm**.

### Low-voltage supply

![v3.1 5 V and 3.3 V rails](/assets/img/posts/relay-v32/v31-fuente.png)

**Linear regulator (AMS1117-3.3).** Simple, no switching noise next to the radio, and 1.7 V of headroom against 1.1 V typical dropout. It dissipates about 0.14 W at 80 mA and 0.3 W during a transmit burst. Open risk: it has a ceramic on its output (22 µF) and clones of this part vary, so the 3.3 V rail belongs on a scope.

**Capacitors.** 470 µF + 22 µF + 100 nF on 5 V; 22 µF + 10 µF + 100 nF on 3.3 V, with 10 µF and 100 nF at the module's supply pin, because the ESP8266 pulls peaks of several hundred mA during RF calibration. The mistake: Hi-Link recommends 100–220 µF on the module output, and I had 470 µF.[[2]](#src-2)

### Microcontroller, boot and programming

![v3.1 ESP-12F, pull-ups, buttons and programming header](/assets/img/posts/relay-v32/v31-arranque.png)

**Strapping pins.** GPIO0 and GPIO2 pulled up with 10 kΩ, GPIO15 pulled down. That is what boot-from-flash requires, so nothing with an uncertain state at boot hangs from them: the relay is on GPIO5, the Wi-Fi LED on GPIO4.

![C7 and C8 at 100 nF in v3.1](/assets/img/posts/relay-v32/v31-arranque-rc.png)

**RC delay on EN and RST.** 10 kΩ and 100 nF on each. It was wrong: Espressif asks for rise times of 2 ms or less and for EN to rise at least 0.1 ms after RST. Mine rose in 2.2 ms, **both at the same time**.

**Programming header fed with 5 V.** Feeding 3.3 V backwards into the regulator output forward-biases its internal diode and loads the 5 V rail, and a USB-serial adapter's 3.3 V pin cannot supply the ESP8266 peaks. TX/RX stay at 3.3 V logic. Flash with SW1 held while pressing SW2, and **only with mains disconnected**.

**Cut-out under the antenna.** 7.6 × 18.7 mm with no FR-4 and no copper, as Espressif recommends.[[4]](#src-4) Removing only the copper was not enough. I have not measured range or S11.

### Relay driver and LEDs

![v3.1 relay driver and LEDs](/assets/img/posts/relay-v32/v31-driver-leds.png)

**Low-side NPN (SS8050).** Base current is about 2.5 mA typical and 1.8 mA worst case, a forced beta of 44 for the 80 mA coil. Saturated, with about 4.8 V across the coil.

**10 kΩ from base to ground.** GPIO5 is high impedance during reset, boot and flashing. This resistor means **the relay cannot close until the firmware says so**.

**Flyback diode.** It clamps the collector to about 5.7 V. The price: coil current decays slowly and the contact opens somewhat later than the datasheet's 5 ms. Not measured.

**LEDs.** The red one (1.4 mA) shows the close *command*, not the contact: a welded contact is invisible to it. The blue one got 2 mA or less through 220 Ω, because its forward voltage almost eats the 3.3 V.

### What the bench said

It joined Wi-Fi and served its page, switched a 10 W lamp, and started a 200 W single-phase motor that pulled **1.2 kW** at start, read on the power display of the inverter feeding the bench (v3.1 cannot measure current; v3.2 will). Repeated starts, **no ESP reset**. Sustained 10 A with temperature is still not measured.

## v3.2: protections for a compressor

![Render of the v3.2 board, top side](/assets/img/posts/relay-v32/v32-pcb-top.png)

![Full v3.2 schematic](/assets/img/posts/relay-v32/v32-esquema-completo.png)

A hermetic compressor is not a resistor:

1. Stop it and restart right away and the pressures have not equalised. The rotor locks and draws 35–55 A until its thermal protector trips.
2. The supply module holds 5 V through a cut of a few hundred milliseconds. The ESP does not reset, the relay stays closed, the compressor stops, and when power returns it restarts against pressure. My own board causes case 1.
3. It is inductive: when the contact opens, voltage reappears across it abruptly and can restrike the arc.
4. A locked rotor, an overload or a welded contact are invisible without measuring current.

The firmware does the timing protection. The new hardware exists to give it the information it was missing.

### Mains-loss sensor

![Mains presence sensor with an EL817 optocoupler](/assets/img/posts/relay-v32/v32-sensor-red.png)

**Optocoupler (EL817) on the mains side.** It must see the line *before* the supply's capacitors without breaking isolation (5,000 Vrms). Expected: one low pulse on GPIO14 per positive half-cycle, 60 falling edges per second at 60 Hz.

**Two 47 kΩ 2512 resistors in series.** At 132 VAC the LED sees about 2 mA peak and each resistor dissipates 93 mW, 9 % of its rating. Two share the voltage: about 93 V peak each, and 180 V each when the varistor clamps a surge at 360 V, under their 200 V working voltage. A 1206 does not leave the 2 mm required between mains pads. About 0.33 mA of collector current is enough to pull GPIO14 low, so the margin is wide.

**Antiparallel 1N4148W.** The LED tolerates 6 V in reverse and would see the mains peak. The diode holds it at about 0.7 V.

**10 kΩ and 10 nF on the output.** A 100 µs filter. A false edge coupled from switching during a real cut would make the firmware believe the mains is still there. Microsecond spikes go; millisecond mains pulses stay.

**Expected behaviour.** No edge for 40 ms (2.4 cycles) and a 10 ms timer interrupt releases the relay, 40 to 50 ms after the last edge, without waiting for the main loop; then the contact's own release time. The 5 minute delay restarts. Shorter cuts are ignored. If the ESP stays powered with no pulses for more than 2 s, which a real outage cannot do, the sensor is declared failed, reported, and only timing protection remains.

**The important limit:** this detects **absence** of mains, not **low voltage**. A sagging line still produces pulses. v3.2 has no undervoltage protection.

### Load current sensor

![ACS724 Hall current sensor](/assets/img/posts/relay-v32/v32-sensor-corriente.png)

**Hall sensor in series with the line (ACS724, ±20 A).** Unlike a shunt it is isolated (4.8 kVrms); unlike a current transformer it fits.[[5]](#src-5) The primary is 0.85 mΩ: 8.5 mV and 85 mW at 10 A.

**Divider and filter into the ADC.** The ESP8266 ADC takes 0–1 V. 47 kΩ and 10 kΩ divide by 5.7:

| Current | Sensor output | At the ADC |
|---|---|---|
| −20 A | 0.5 V | 0.09 V |
| 0 A | 2.5 V | 0.44 V |
| +20 A | 4.5 V | 0.79 V |

That is 17.5 mV/A, about 56 mA per 10-bit count. 10 nF against the 8.2 kΩ source puts a pole near 1.9 kHz.

**Sampling that leaves the radio alone.** Bursts of `analogRead()` disturb ESP8266 Wi-Fi, so it reads once every 23 ms and takes the RMS of the AC part every 100 reads (2.3 s). 23 ms is not a multiple of the 16.7 ms mains period, so samples sweep the whole wave, and the offset cancels without zero calibration. Simulated sampling error is within 3 %; the nominal scale is ±5 % and **not yet checked against a clamp meter**.

**What it cannot measure.** The start peak clips at 20 A, so a locked rotor reads 15–19 A. There is no voltage measurement: the power shown is apparent power at 120 V.

| Protection | Condition | Action |
|---|---|---|
| Stall | above 14 A for 4 s | Open |
| Overload | above 12 A for 60 s | Open |
| Lockout | 3 trips in 1 hour | Stay open until restart |
| Welded contact | above 1 A, 1 s after opening, for 2 s | Alarm |
| Soft off | automatic OFF command | Wait up to 15 min for the compressor to stop, then open with no current |

A review caught that the RMS window containing the opening mixed on and off samples and raised false welded-contact alarms. The firmware now drops that window and the next two reads.

**Copper around the sensor.** Solid zones on both layers, stitched with vias, about 241 mm². Allegro's 60 A continuous figure is measured on 1,500 mm² of 4 oz copper, far more than this. The design leans on duty: 4–5 A running and a start under 1 s.

### Timing rules

| Rule | Value |
|---|---|
| Minimum off time | 5 min |
| Delay after boot or mains cut | 5 min |
| Minimum on time (automatic commands) | 2 min |
| Starts | at most 6 per hour |

A close command that breaks a rule is deferred, not lost. Why limit starts: Omron rates **6,000 operations** at 1/2 HP 120 VAC.[[3]](#src-3) At 2 closings a day that is about 8 years; at 6, 2.7 years; at 24, 8 months. The relay is the part that wears out.

### RC snubber across the load

![v3.2 mains zone with the RC snubber](/assets/img/posts/relay-v32/v32-red-snubber.png)

100 Ω (2512, 1 W) in series with 100 nF X2 310 VAC film, from the switched output to neutral. X2 because it is across the mains and must fail open. When I wrote about the motor test, the plan was an unpopulated snubber across the contact. It changed: across the contact it leaked about 4.5 mA into the load with the relay open and bridged the gap the new slots create. Across the load it has no voltage when the relay is off.

At 120 VAC 60 Hz it draws 4.5 mA with the relay closed (2 mW in the resistor), and closing at the peak charges it with about 1.7 A peak and 1.4 mJ.

**Is 100 nF enough?** It depends on the moment.

- **At start (closing) it does nothing.** The closing arc comes from contact bounce under inrush current. The relay covers that: 100 A peak rating against 49–78 A peak for a symmetrical 35–55 A rms start. First-cycle asymmetry can eat that margin, and I have not measured it.
- **At opening it limits the recovery, it does not remove the arc.** The contact arcs until the next current zero whatever the capacitor. What the capacitor prevents is restrike.

Simulated opening at current zero, **assuming** a 45 mH + 17 Ω motor (power factor 0.7) and 200 pF of stray capacitance without snubber:

| | No snubber | 100 Ω + 100 nF |
|---|---|---|
| Peak dv/dt across the contact | about 40 V/µs | about 1.6 V/µs |
| Peak voltage across the contact | about 240 V | about 240 V |

The rule of thumb C (µF) = I²/10 would ask for 2.5–5 µF, but it is meant for breaking current with no zero crossing. Here 2.5 µF would pass 113 mA permanently and put about 1.3 W in a 1 W resistor. A scope on the contact with the real compressor is the confirmation.

### Isolation slots

Three 1 mm routed slots: both sides of the output terminal pin and between the relay contact columns. Creepage is measured along the surface, and dust, moisture or arc residue make a surface conduct. A reader of my first post asked for exactly this. Input to output goes from 2.25 mm to **3.02 mm**, now enforced by a creepage rule. Mains to low voltage measures at least 4.50 mm to pours and 6.55 mm to tracks and pads.

### Component corrections

| Ref. | v3.1 | v3.2 | Why |
|---|---|---|---|
| F1 | T500mA | T1A | Hi-Link's recommendation for the module |
| C1 | 470 µF | 220 µF, 5,000 h at 105 °C | Inside the 100–220 µF range |
| C7 (EN) | 100 nF | 47 nF | 1.0 ms rise |
| C8 (RST) | 100 nF | 10 nF | 0.22 ms rise; EN now follows RST |
| R9 | 220 Ω | 100 Ω | 4–7 mA in the blue LED, under the 12 mA pin limit |

![C7 and C8 in v3.2](/assets/img/posts/relay-v32/v32-arranque-rc.png)

Halving per 10 °C, 5,000 h at 105 °C is about 110,000 h at 60 °C, some 12 years. An estimate, not a promise.

## The second side cost too much

The first v3.2 solved the lack of room the obvious way. There were 4.75 mm between the protection parts and the output track, not enough for the sensor under my own rules, so the optocoupler went under the supply module and later the current sensor went under the relay. Eleven SMD parts on the bottom.

![Two-sided v3.2 layout, bottom side](/assets/img/posts/relay-v32/v32-doblecara-bottom.png)

The bare PCB costs the same either way. Assembly does not: a second side adds another setup and another stencil, about **34 USD per order** at JLCPCB's published Standard PCBA rates. On a short run that fixed cost is shared by very few boards.

So everything moved to the top:

| Change | Effect |
|---|---|
| New 7 mm band above the supply module | Holds the mains sensor and the ADC divider, next to GPIO14 and TOUT |
| Bottom edge 2.5 mm lower | The current sensor fits under the relay on the top side |
| Board 66.5 × 54 → **66.5 × 63.5 mm** | Paid in area instead of assembly |
| Sensor primary wired reversed | On the top side the package is mirrored; this keeps the reviewed current path, and RMS ignores the sign |
| Enclosure regenerated | Posts and vents moved |

![Two-sided v3.2 layout, top side](/assets/img/posts/relay-v32/v32-doblecara-top.png)

![Final v3.2, bottom side with no parts](/assets/img/posts/relay-v32/v32-pcb-bottom.png)

The board grew from 49 to 63.5 mm in two steps: 5 mm for the snubber, then 9.5 mm to go single-sided. Cost was bought with size.

Two other constraints shaped it: there is no SMD X2 capacitor in the assembly catalogue, so the snubber capacitor is through-hole; and two layers set the 10 A ceiling and the thermal compromise at the current sensor.

## What v3.2 still does not do

No voltage measurement and no under or overvoltage protection. No start peak measurement. No fuse for the load: an external breaker of 10 A or less is mandatory and, for a compressor, must ride through 35–55 A (C curve or equivalent). It does not switch neutral, and protective earth goes straight to the appliance, not through the board. No certification.

Bench plan before it gets near the food: scope the 3.3 V and 5 V rails, time a mains cut to contact opening, check the current scale with a clamp meter, scope the contact opening on the compressor, and take temperatures after an hour under load.

## Datasheet: v3.2 as a whole

**Prototype, not fabricated, not certified.** Source: **[D]** component datasheet, **[C]** calculated, **[M]** measured on the CAD design (not on a board), **[E]** estimated, **[FW]** firmware constant.

| Absolute maximum | Limit | Source |
|---|---|---|
| Mains, line to neutral, continuous | 140 VAC rms | [D] |
| Load current, continuous | 10 A rms | [C] |
| Contact inrush peak | 100 A | [D] |
| 5 V header pin (mains disconnected) | 5.5 V | [D] |
| TX, RX, IO0, RST | −0.3 to 3.6 V | [D] |
| Current per GPIO | 12 mA | [D] |

| Operating condition | Min. | Typ. | Max. | Unit | Source |
|---|---|---|---|---|---|
| Mains voltage | 100 | 115 | 127 | VAC | [C] |
| Mains frequency | 47 | 50/60 | 63 | Hz | [E] |
| Ambient in enclosure | 0 | 25 | 40 | °C | [E] |
| Humidity, non-condensing | 5 | | 85 | % | [D] |

| Electrical (25 °C, 115 VAC) | Min. | Typ. | Max. | Unit | Source |
|---|---|---|---|---|---|
| 5 V rail | | 5.0 | | V | [D] |
| 5 V current available | | | 600 | mA | [D] |
| 5 V load, relay closed and transmitting | | 285 | | mA | [C] |
| 3.3 V rail | 3.201 | 3.300 | 3.399 | V | [D] |
| Mains power, relay open / closed | | 0.8 / 1.4 | | W | [E] |
| Coil current | | 80 | | mA | [D] |
| Contact operate time | | | 15 | ms | [D] |
| Mains-loss release, from last edge | 40 | | 50 | ms | [FW] |
| Current range | −20 | | +20 | A | [D] |
| Scale at ADC | | 17.5 | | mV/A | [C] |
| Current update period | | 2.3 | | s | [FW] |
| Snubber current, relay closed, 60 Hz | | 4.5 | | mA | [C] |

| Load type | Maximum recommended at 120 VAC | Source |
|---|---|---|
| Resistive | 10 A (1,200 W) | [C] |
| Incandescent or halogen | 5 A (600 W) | [D] |
| Switch-mode supplies, LED drivers | 5 A (600 W) | [E] |
| Compressor or motor | 1/2 HP; 10 A running, 60 A locked rotor | [D] |

| Isolation | Value | Source |
|---|---|---|
| Mains to low voltage, pours / tracks and pads | at least 4.50 / 6.55 mm | [M] |
| Between mains nets (except same-potential pairs) | at least 2.13 mm | [M] |
| Relay input to output, creepage | at least 3.02 mm | [M] |
| Mains copper to edge and slots | at least 2.04 mm | [M] |
| Relay coil to contact | 8 mm, 6,000 VAC | [D] |
| Supply module / optocoupler / current sensor | 2,500 VAC / 5,000 Vrms / 4,800 Vrms | [D] |

| Mechanical and radio | Value | Source |
|---|---|---|
| Size | 66.5 × 63.5 × 1.6 mm | [M] |
| Antenna cut-out | 7.6 × 25.7 mm | [M] |
| Height above / below board | about 16 / 3.3 mm | [D] / [M] |
| Build | FR-4, 2 layers, 35 µm, parts on one side | [M] |
| Mounting | 2 × M2 | [M] |
| Radio | 802.11 b/g/n, 2.4 GHz, +20/+17/+14 dBm | [D] |
| Interfaces | Web page, REST API, ESP-NOW, OTA | [FW] |

---

The hardware is open (CERN-OHL-W v2), and I designed it with Claude Code, with independent review rounds that found real mistakes before I paid for them. If a distance, a calculation or an assumption here is wrong, tell me before I order v3.2.

Before this: [what happened when v3.1 came back](/blog/2026/the-board-came-back/).
