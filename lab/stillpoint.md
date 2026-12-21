---
title: "A fall, in radio echoes"
permalink: /lab/stillpoint/
layout: lab
year: 2026
description: Stillpoint's firmware (radar DSP, tracker, int8 network, fail-safe fall decision) compiled to WebAssembly and running in your browser on the simulator it is tested against. Walk, sit, lie down or fall in a simulated room and see what it would report.
---

# A fall, in radio echoes

[Stillpoint](/projects/stillpoint/) is a ceiling sensor designed to count people, read their posture and report falls with a 60 GHz radar instead of a camera. The board is not fabricated (yet), so there is no real radar data. What does exist is its firmware, and that is what runs below: the C from the repository, compiled to WebAssembly, reading the same kind of simulated radar frames it is tested against in CI. Pick a scene, or take over the room yourself.

{% include stillpoint-lab.html %}

## What you are looking at

Ten times a second the simulator produces what the radar chip would deliver: 3 antennas × 32 chirps × 128 samples of 12-bit ADC. From there on, everything is the firmware's own output.

- **Grey figures** are the simulated people, where they really are. The firmware never sees them; they are here so you can judge it.
- **Cyan dots** are moving-target detections, picked out of the range-Doppler map below. **Green circles** come from the breathing path: ten seconds of phase per distance cell, searched for a chest that moves a few millimetres.
- **Rings** are the tracker's tracks: cyan while they move, green when still and breathing, dashed when the person is hidden behind someone closer and kept on purpose, crossed out when the tracker has decided that something moves but never breathes.
- **The cards** show, for each person, the four outputs of the int8 network, the posture the fail-safe decision publishes from them (or *uncertain*, when the evidence is weak), and the fall state with its 4-second rule.
- **The 66-byte record** is what each track becomes, frame by frame, before the network sees it. It is the same record in the Python reference, in the firmware and on the wire, and its CRC is checked here, in your browser.

## Things to look for

- **A fall.** The fall starts at 5.0 s. At 5.4 s the network's fall output reads 1.00 and the fall is *suspected*. The person stays on the floor and is not moving, so four seconds later it is *confirmed* and the fall alert goes up, at 9.4 s. The posture card reads *uncertain* for most of the time on the floor: once a person stops moving the radar sees less of them, and the decision does not invent a posture it cannot back up. The fall stays reported anyway.
- **Into bed** and **a crouch** are the two look-alikes. Lying in bed is lying, but 0.7 m up, so the height rule never applies, and the network's fall output stays at zero. A crouch drops fast but is back up two seconds later. Neither raises a fall. In bed, the posture flickers between *lying*, *sitting* and *uncertain*: that is what the network and the decision produce on this scene, shown as it is.
- **Hidden.** B sits perfectly still, and a person who does not move is the slowest thing for the firmware to find: tracks on B appear and vanish for the first seconds, and B is first counted at 13.8 s. When A stands in front, B's ring turns dashed (kept, not dropped) and the count stays at two. When A leaves, look at the track numbers: B's track follows A out of the door and A's stays on B. From 13.8 s on the count is right; the labels are swapped, and a Matter controller, which only sees the count, would never know.
- **A fan** is counted as a person, lying down, for its first 20 s, then learned as an interferer and dropped from the count, with a hatched box over the zone it learned.
- **A mirror** never adds a second person. The walk past it does open two short fall suspicions, at 4.4 s and 5.4 s, while the track's measured height dips; each clears half a second later, without an alert.
- **Your room** runs live, one frame at a time, so what you do reaches the radar on the next frame, and it shows what the fixed scenes do not:
  - **Lie down slowly on the floor** and it is confirmed as a fall too. In the simulated training set nobody lies on the floor except after a fall, so the network has never seen it done on purpose.
  - **Fall in a corner** and the confirmation can wait for the breathing path to place the person on the floor, or end as *uncertain* after 15 s. Both raise the alert: a fall that cannot be verified is still reported.
  - **In some spots, lying down produces a second, phantom track** next to the person, and it is counted for half a minute.

  None of this is covered by the repository's tests yet. Finding it before there is a board is what the lab is for.

## Why the panel can be trusted

The firmware is not re-written for the page. [`tools/stillpoint/build.sh`](https://github.com/techmiguel/techmiguel.github.io/blob/main/tools/stillpoint/build.sh) compiles `firmware/src` of the [repository](https://github.com/techmiguel/stillpoint) to 77 KB of WebAssembly that imports nothing. A short glue file copies out what the firmware computed and does no processing of its own. The simulator is a port of `ml/radarref/sim.py`, the one the firmware is tested against.

Then [`tools/test_stillpoint_lab.mjs`](https://github.com/techmiguel/techmiguel.github.io/blob/main/tools/test_stillpoint_lab.mjs) runs every scene above, frame by frame, against references produced by the repository itself:

<pre tabindex="0" aria-label="Output of tools/test_stillpoint_lab.mjs"><code>scene       frames  ADC = sim.py   WASM = C (PC)   records   count = Py   person = Py   alarm WASM / C / Py
fall          300       300/300         300/300   300/300      100.0 %       100.0 %   9.4 / 9.4 / 9.4 s
bed           300       300/300         300/300   300/300      100.0 %       100.0 %   — / — / — s
crouch        300       300/300         300/300   300/300      100.0 %       100.0 %   — / — / — s
occlusion     700       700/700         700/700   700/700      100.0 %       100.0 %   — / — / — s
fan_empty     400       400/400         400/400   400/400      100.0 %       100.0 %   — / — / — s
mirror        160       160/160         160/160   160/160      100.0 %       100.0 %   — / — / — s
OK: the page runs the same samples and the same firmware as the repository
</code></pre>

1. **The simulator.** All 2,160 frames of 12-bit samples generated in JavaScript are identical to the ones `sim.py` generates (CRC-32 per frame).
2. **The firmware.** On every frame, the WebAssembly build publishes exactly what the same firmware compiled for a PC with gcc publishes: the count, and each person's posture, fall state and whether it was evaluated. Its 66-byte records are byte-identical.
3. **The Python reference.** Against the reference chain the firmware is developed from (numpy DSP and tracker, the int8 model run by TFLite's reference kernels, `decision.py`), the count, posture and fall state agree on every frame of every scene, and the fall alarm goes off on the same frame.

One change was needed. `sim.py` draws its noise from numpy's random generator, which a browser cannot reproduce. Here the noise comes from a counter-based hash, and [`tools/stillpoint/export_reference.py`](https://github.com/techmiguel/techmiguel.github.io/blob/main/tools/stillpoint/export_reference.py) runs `sim.py` with that same noise to produce the references. The scenes are the repository's, with a different draw of the same Gaussian noise, so these are not the exact frames its CI uses. The free room has no reference: it runs the same simulator and the same firmware on whatever you do.

## What this is not

- **Not real radar data.** The simulator draws a person as five points and a room as a few reflectors. A real room has multipath off every wall, furniture that moves, pets and curtains. The repository lists it as its first open risk: the simulator is expected to be optimistic, with real breathing weaker and multipath more complex.
- **Not a measurement of the product.** The network was trained on simulated data only. No detection, posture or fall figure exists for Stillpoint yet, and nothing on this page is one.
- **Not the chip's timing.** The times under the lab are this tab's. On the EFR32MG26 the chain is estimated at about 1.5 million cycles per frame, still to be measured.
- **Not a medical device.** A fall alert is a notification, never the only safety measure for a person.

## Same numbers as the chip

| Stage | Value |
|---|---|
| Radar frame | 3 RX × 32 chirps × 128 samples, 10 times a second; 12 cm range cells, ±3.5 m/s |
| Breathing path | 10 s of phase per range cell, searched every 0.5 s |
| Network | int8 CNN, 15,984 bytes, on a 20-frame window every 0.5 s; outputs standing, sitting, lying, fall |
| Fall suspected | fall output ≥ 0.5, or a drop faster than 0.8 m/s that ends below 0.55 m |
| Fall confirmed | 4 s after the suspicion, below 0.55 m and still for 2 s; *uncertain* if the person is hidden or it is not resolved in 15 s |
| Fall cleared | after 5 s back up, above 1.0 m |
| As WebAssembly | 77 KB of WebAssembly, no imports; 1.2 ms per frame (median) in Node.js, 22 ms on the frames that run the breathing path (p95) |

The thresholds are `decision.py`'s, mirrored in `decision.c`, and the browser runs `decision.c`.

---

Next experiment: [a day with three relays](/lab/loadpilot/) · [the wake word, frame by frame](/lab/wakeword/)
