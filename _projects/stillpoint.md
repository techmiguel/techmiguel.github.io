---
title: Stillpoint
seo_title: "Stillpoint: open-hardware 60 GHz radar ceiling sensor design | Miguel Angel González Muñoz"
repo: stillpoint
order: 5
related: kicad-verify
year: 2026
description: A 60 GHz radar ceiling sensor designed to count people, read their posture, find someone lying still by their breathing and report falls, with no camera and no cloud. Open-hardware design, complete but not fabricated (yet).
tags: [60 GHz radar, Matter, KiCad, C]
image: /assets/img/stillpoint/og.jpg
cover: false
coming_next: /projects/stillpoint/next/
status: "not fabricated (yet)"
status_es: "sin fabricar (todavía)"
status_kind: "design"
description_es: "Un sensor de techo con radar de 60 GHz diseñado para contar personas, leer su postura, encontrar a alguien inmóvil por su respiración y avisar de caídas, sin cámara y sin nube. Diseño de hardware abierto completo, sin fabricar (todavía)."
---

<div class="sp-state">
  <span class="sp-state-dot" aria-hidden="true"></span>
  <p><strong>Design complete, not fabricated (yet).</strong> The board, enclosure, firmware and model are finished and checked in CI. No board has been fabricated yet and nothing has been measured with people, so every figure on this page comes from the design, the simulator or the linker. <a href="https://github.com/techmiguel/stillpoint/blob/main/docs/status.md">What is verified and what is not</a>.</p>
</div>

<p class="sp-claim">It sees the room.<br><span>It never sees you.</span></p>

Cameras on the ceiling feel like being watched. Fall pendants only work when someone remembers to wear them. Radar sensors already exist, but the ones on the market are known to lose a person who sits perfectly still, count a ceiling fan as a visitor and see ghosts in mirrors.

Stillpoint is a round board, 60 mm across, in a small puck on the ceiling. A 60 GHz radar measures distance and movement, not images. From that alone it is designed to know how many people are in the room, where they are, whether they are standing, sitting or lying, and whether someone has fallen. Everything is computed on the board and sent to your home system over Matter. There is no camera, no microphone, no cloud and no account.

<figure class="sp-room" aria-labelledby="sp-room-cap">
  <div class="sp-room-grid">
    <canvas role="img" aria-label="Top view of a 4 by 4 metre room seen from the ceiling sensor. One person sits still on a sofa and one lies still in bed; both are found by their breathing. A third person walks in, passes in front of the seated person, who is kept as occluded, then falls near a mirror. The fall is first suspected, then confirmed after four seconds on the floor, and clears after the person has been up for five seconds. A ceiling fan is ignored and the mirror reflection is rejected."></canvas>
    <div class="sp-panel">
      <p class="sp-panel-title">What a Matter controller would read</p>
      <dl>
        <dt>Occupancy</dt><dd data-out="occ">occupied</dd>
        <dt>People</dt><dd data-out="count">3</dd>
        <dt>Zone “bed”</dt><dd data-out="bed">occupied</dd>
        <dt>Fall alert</dt><dd data-out="fall">false</dd>
        <dt>Fall state</dt><dd data-out="fallstate">none</dd>
      </dl>
      <ul class="sp-key">
        <li><i class="k-on"></i>person, tracked</li>
        <li><i class="k-hid"></i>hidden, kept</li>
        <li><i class="k-br"></i>breathing</li>
        <li><i class="k-fall"></i>fall</li>
      </ul>
      <p class="sp-panel-foot"><span class="js-sp-clock">t = 0.0 s</span><button type="button" class="sp-btn js-sp-play">pause</button></p>
    </div>
  </div>
  <figcaption id="sp-room-cap">An illustration drawn in your browser from a script, not recorded data. It shows the behaviour the design is built for, in a 4 × 4 m room: two people found while perfectly still, a walker who briefly hides one of them, a fan and a mirror that are not counted, and a fall that is reported only after the person stays on the floor.</figcaption>
</figure>

## What it is designed to do

<div class="sp-caps">
  <div class="sp-cap">
    <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="3"/><path d="M8 8a11 11 0 0 0 0 16M24 8a11 11 0 0 1 0 16M4 4a17 17 0 0 0 0 24M28 4a17 17 0 0 1 0 24"/></svg>
    <h3>Sees the room, never the person</h3>
    <p>The radar measures how far things are and how they move. There is no image to leak, no camera and no microphone on the board.</p>
  </div>
  <div class="sp-cap">
    <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="4"/><circle cx="16" cy="16" r="9" opacity=".6"/><circle cx="16" cy="16" r="14" opacity=".3"/></svg>
    <h3>Finds people who do not move</h3>
    <p>Someone reading or asleep is found by the few millimetres their chest moves as they breathe, so a still person does not vanish from the count.</p>
  </div>
  <div class="sp-cap">
    <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="8" cy="9" r="3"/><path d="M8 13v8M5 26l3-5 3 5"/><circle cx="17" cy="12" r="3"/><path d="M17 16v5h5v5"/><circle cx="25" cy="23" r="2.5"/><path d="M14 27h14"/></svg>
    <h3>Counts, places and reads posture</h3>
    <p>How many people, where each one is, and whether they stand, sit or lie, all from one stream of data. No modes to switch between.</p>
  </div>
  <div class="sp-cap">
    <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 4 2 28h28Z"/><path d="M16 13v7M16 23v1.5"/></svg>
    <h3>Reports falls, never hides them</h3>
    <p>A fall is confirmed after 4 s still on the floor. If the sensor cannot verify it, the fall is reported as <em>uncertain</em>, never silenced.</p>
  </div>
  <div class="sp-cap">
    <svg viewBox="0 0 32 32" aria-hidden="true"><rect x="9" y="9" width="14" height="14"/><path d="M13 5v4M19 5v4M13 23v4M19 23v4M5 13h4M5 19h4M23 13h4M23 19h4"/></svg>
    <h3>Runs on the board, talks Matter</h3>
    <p>All the processing runs on the sensor's own chip. Results go out over Matter on Thread, so Home Assistant and other Matter hubs see it with no cloud or account.</p>
  </div>
  <div class="sp-cap">
    <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M11 9 4 16l7 7M21 9l7 7-7 7M18 6l-4 20"/></svg>
    <h3>Open, down to the last file</h3>
    <p>Schematic and board in KiCad, enclosure in FreeCAD, firmware in C and the Python reference it is tested against. CERN-OHL-S-2.0.</p>
  </div>
</div>

## Where radar sensors fail, and what Stillpoint does instead

Commercial radar sensors are known for a handful of failures. Stillpoint started from that list. Each failure has a design answer, and each answer is a regression test that runs in CI on simulated rooms.

<div class="sp-fails">
  <div class="sp-fail">
    <svg viewBox="0 0 160 96" role="img" aria-label="A walker passes between the sensor and a seated person, who stays tracked"><rect class="s-sensor" x="12" y="44" width="8" height="8"/><path class="s-ray" d="M20 48h108"/><circle class="s-still" cx="134" cy="48" r="6"/><circle class="s-breath" cx="134" cy="48" r="13"/><circle class="s-breath" cx="134" cy="48" r="20"/><circle class="s-walk" cx="76" cy="40" r="6"/><path class="s-arrow" d="M76 50v26m-5-6 5 6 5-6"/></svg>
    <div>
      <h3>A still person vanishes when someone walks past</h3>
      <p>Breathing is tracked on its own path, separate from motion. A person hidden behind someone closer is kept as <em>occluded</em>, for up to two minutes if they were seen breathing. Only next to a door is a track dropped quickly.</p>
      <p class="sp-test">test_still_person_survives_occlusion</p>
    </div>
  </div>
  <div class="sp-fail">
    <svg viewBox="0 0 160 96" role="img" aria-label="A ceiling fan marked as an interferer, not a person"><g class="s-fan"><circle cx="80" cy="48" r="4"/><path d="M80 48 104 36M80 48 68 72M80 48 68 24"/></g><circle class="s-zone" cx="80" cy="48" r="32"/><path class="s-cross" d="M128 40l16 16m0-16-16 16"/></svg>
    <div>
      <h3>A fan counts as a person</h3>
      <p>Something that keeps moving in one place but never breathes is learned as an interferer and left out of the count. In the simulated room the fan counts as a person for its first 20 s, until it is learned.</p>
      <p class="sp-test">test_fan_becomes_interferer</p>
    </div>
  </div>
  <div class="sp-fail">
    <svg viewBox="0 0 160 96" role="img" aria-label="A person next to a mirror and the rejected ghost behind it"><path class="s-wall" d="M96 10v76"/><circle class="s-walk" cx="64" cy="48" r="6"/><circle class="s-ghost" cx="128" cy="48" r="6"/><path class="s-cross" d="M120 40l16 16m0-16-16 16"/><path class="s-ray" d="M70 48h20"/></svg>
    <div>
      <h3>Mirrors and windows create ghosts</h3>
      <p>A reflection shows up as a second person behind the glass. Detections outside the room's walls are dropped, and a farther track that copies the movement of a closer one is recognised as a reflection and not counted.</p>
      <p class="sp-test">test_mirror_ghost_not_counted</p>
    </div>
  </div>
  <div class="sp-fail">
    <svg viewBox="0 0 160 96" role="img" aria-label="Timeline of a fall: the drop raises a suspected fall, confirmed after four seconds still on the floor"><path class="s-walk-l" d="M20 62V34"/><circle class="s-walk" cx="20" cy="27" r="5"/><path class="s-drop" d="M30 30q14 4 20 28"/><path class="s-down" d="M56 60h22"/><circle class="s-walk" cx="83" cy="59" r="4"/><rect class="s-sus" x="52" y="70" width="50" height="6"/><rect class="s-conf" x="102" y="70" width="50" height="6"/><text x="52" y="90" class="s-t s-sm">suspected</text><text x="106" y="90" class="s-t s-sm">confirmed</text><text x="104" y="62" class="s-t">+4 s</text></svg>
    <div>
      <h3>A fall that cannot be verified goes unreported</h3>
      <p>A sudden drop, or the model, raises a <em>suspected</em> fall. After 4 s still on the floor it is <em>confirmed</em>. If someone blocks the view during that time, the result is <em>uncertain</em>, and that is reported too.</p>
      <p class="sp-test">DecisionTest</p>
    </div>
  </div>
</div>

<details class="sp-more">
  <summary>See the simulator output for these scenarios</summary>
  <p>Top view of truth against tracks, people counted over time, and the radar's range-Doppler map. These rooms are simulated, and the simulator is expected to be more forgiving than a real room.</p>
  <img src="/assets/img/stillpoint/sim-occlusion.webp" width="1430" height="505" loading="lazy" alt="Simulated occlusion scenario: a seated person stays tracked while a second person walks in front of them, and the count matches the truth">
  <img src="/assets/img/stillpoint/sim-fan.webp" width="1430" height="505" loading="lazy" alt="Simulated empty room with a running fan: the fan is counted as a person for the first 20 seconds, then learned as an interferer, and the count drops to zero">
  <img src="/assets/img/stillpoint/sim-mirror.webp" width="1430" height="505" loading="lazy" alt="Simulated room with a mirror: the reflection of a walking person is not counted">
</details>

## From radio echo to Matter, on the chip

Ten times a second the radar sends 32 short chirps from 60.0 to 61.25 GHz and listens with three antennas. The firmware turns those echoes into people, postures and alerts without leaving the board.

<ol class="sp-chain">
  <li><span class="sp-k">Radar frame</span><strong>3 antennas × 32 chirps × 128 samples, 10 times a second</strong><span>Distance resolution 12 cm, speeds up to ±3.5 m/s.</span></li>
  <li><span class="sp-k">Distance</span><strong>Range FFT</strong><span>Each echo is split into distance bins out to 7.7 m.</span></li>
  <li class="sp-split">
    <div><span class="sp-k">People who move</span><strong>Motion path</strong><span>Moving-target filter, Doppler, CFAR detection and angle from the three antennas.</span></div>
    <div><span class="sp-k">People who are still</span><strong>Micro-motion path</strong><span>10 s of phase per distance bin, searched for breathing.</span></div>
  </li>
  <li><span class="sp-k">Tracking</span><strong>Tracks with room logic</strong><span>Doors, walls, occlusion, ghosts and learned interferers.</span></li>
  <li><span class="sp-k">The contract</span><strong>66-byte feature record per person</strong><span>The same bytes in Python, in C and in the model's input, checked with a CRC.</span></li>
  <li><span class="sp-k">Posture and falls</span><strong>int8 neural network, 15,984 bytes, every 0.5 s</strong><span>Then a fail-safe decision: confirmed, suspected, uncertain or none.</span></li>
  <li><span class="sp-k">Output</span><strong>Matter over Thread</strong><span>Occupancy, occupancy per zone, a fall alert and an uncertainty flag on standard clusters; people count and fall state on a custom one.</span></li>
</ol>

The whole chain is portable C. It is estimated at about 1.5 million cycles per frame, around 20 % of the microcontroller, a figure still to be measured on the chip.

You can run it: [the Stillpoint lab](/lab/stillpoint/) compiles this firmware to WebAssembly and feeds it simulated rooms in your browser, where you can walk, sit or fall and see what it reports.

## The board

<div class="sp-boards">
  <figure class="sp-board">
    <div class="sp-shot">
      <img src="/assets/img/stillpoint/iso-top.webp" width="1300" height="1067" loading="lazy" alt="3D render of the top side of the Stillpoint board: the Matter module at the edge, a level translator, the radar supply filters, the USB console chip, the USB-C connector and the 3.3 V regulator">
      <span class="sp-pin" style="left:50%;top:10%">1</span>
      <span class="sp-pin" style="left:44.5%;top:27%">2</span>
      <span class="sp-pin" style="left:66%;top:38%">3</span>
      <span class="sp-pin" style="left:44.5%;top:52%">4</span>
      <span class="sp-pin" style="left:34%;top:66%">5</span>
      <span class="sp-pin" style="left:64%;top:66%">6</span>
      <span class="sp-pin" style="left:87%;top:60%">7</span>
    </div>
    <figcaption>Top side, facing the ceiling</figcaption>
    <ol class="sp-legend">
      <li><strong>MGM260P</strong> module: EFR32MG26 microcontroller with Matter, Thread and its own antenna, kept clear of copper on every layer.</li>
      <li><strong>3.3 V → 1.8 V translator</strong> for the radar's SPI lines.</li>
      <li><strong>Supply filters</strong>: one ferrite and its capacitors per radar power domain.</li>
      <li><strong>7 µVrms low-noise regulator</strong> that powers the radar.</li>
      <li><strong>CP2102N</strong> USB console for logs and data at 3 Mbaud.</li>
      <li><strong>Vertical USB-C</strong>: power and data. The cable leaves through the lid into the ceiling.</li>
      <li><strong>3.3 V regulator</strong> with its thermal pad stitched to ground.</li>
    </ol>
  </figure>
  <figure class="sp-board">
    <div class="sp-shot">
      <img src="/assets/img/stillpoint/iso-bot.webp" width="1300" height="1063" loading="lazy" alt="3D render of the bottom side of the Stillpoint board: the 60 GHz radar chip with its antennas, the 80 MHz oscillator, the second level translator and the RGB status LED">
      <span class="sp-pin" style="left:52%;top:41%">8</span>
      <span class="sp-pin" style="left:40%;top:46%">9</span>
      <span class="sp-pin" style="left:28.5%;top:36%">10</span>
      <span class="sp-pin" style="left:51.5%;top:8%">11</span>
    </div>
    <figcaption>Bottom side, facing the room</figcaption>
    <ol class="sp-legend" start="8">
      <li><strong>Infineon BGT60TR13C</strong>: the 60 GHz radar, 1 transmit and 3 receive antennas in the package, a 0.5 mm-pitch BGA.</li>
      <li><strong>80 MHz oscillator</strong> (≤ 1 ps jitter), 4 mm from its ball.</li>
      <li><strong>Second translator</strong> for the radar's data and interrupt lines, so no radar line crosses another.</li>
      <li><strong>RGB status LED</strong>, seen through the enclosure.</li>
    </ol>
  </figure>
</div>

{% include spin.html slug="stillpoint" caption="Rev A from the KiCad model: click to pause, flip to see the radar side" alt="360 degree view of the Stillpoint board" %}

<dl class="sp-specs">
  <dt>Board</dt><dd>Ø60 mm, 4 layers, 1.6 mm, ENIG, JLCPCB standard process</dd>
  <dt>Radar</dt><dd>Infineon BGT60TR13C, 60 GHz FMCW, 1 TX / 3 RX, antennas in package</dd>
  <dt>MCU + radio</dt><dd>Silicon Labs MGM260P (EFR32MG26, Cortex-M33), Matter over Thread, Bluetooth for setup</dd>
  <dt>Power</dt><dd>USB-C 5 V, about 60 mA on average (estimated from datasheets)</dd>
  <dt>Debug</dt><dd>USB console, Tag-Connect SWD, 14 test points</dd>
</dl>

Three layout decisions do most of the work for the radar:

- **A quiet ground under the chip.** Layer 2 is solid ground. Layer 3 carries 3.3 V but has a ground island cut in right under the radar, and a custom design rule keeps every other net off the inner layers there.
- **Seven supplies, seven straight lanes.** Each radar power domain gets its own ferrite and its 100 nF → 1 µF → 10 µF capacitors in one straight line, smallest capacitor closest to the ball, as Infineon's reference filter asks.
- **No crossing lines.** The radar's control balls alternate inputs and outputs, so one level translator sits on each face. Every radar line runs straight.

## The enclosure is part of the antenna

<figure class="sp-section">
  <svg viewBox="0 0 640 300" role="img" aria-labelledby="sp-sec-t">
    <title id="sp-sec-t">Cross-section of the ceiling puck: ceiling plate, shell, board with the radar on its bottom face, and the radome slab at the bottom with the radar's plus or minus 60 degree field of view passing through it.</title>
    <path class="x-ceil" d="M40 40h560"/>
    <path class="x-hatch" d="M60 40l-12-14M100 40l-12-14M140 40l-12-14M180 40l-12-14M220 40l-12-14M260 40l-12-14M300 40l-12-14M340 40l-12-14M380 40l-12-14M420 40l-12-14M460 40l-12-14M500 40l-12-14M540 40l-12-14M580 40l-12-14"/>
    <rect class="x-part" x="128" y="40" width="384" height="10"/>
    <path class="x-part" d="M158 50v104h324V50h-8v96H166V50z"/>
    <rect class="x-rad" x="166" y="146" width="308" height="8"/>
    <rect class="x-pcb" x="172" y="114" width="296" height="8"/>
    <rect class="x-chip" x="304" y="122" width="32" height="5"/>
    <rect class="x-usb" x="300" y="56" width="40" height="58"/>
    <path class="x-cone" d="M320 127 L38 290 M320 127 L602 290"/>
    <path class="x-arc" d="M250.7 167 A80 80 0 0 0 389.3 167"/>
    <g class="x-n">
      <circle cx="560" cy="45" r="15"/><text x="560" y="50">1</text>
      <circle cx="510" cy="100" r="15"/><text x="510" y="105">2</text>
      <path class="x-lead" d="M338 125 L408 100"/><circle cx="420" cy="96" r="15"/><text x="420" y="101">3</text>
      <circle cx="510" cy="150" r="15"/><text x="510" y="155">4</text>
      <circle cx="320" cy="236" r="15"/><text x="320" y="241">5</text>
      <circle cx="362" cy="76" r="15"/><text x="362" y="81">6</text>
    </g>
  </svg>
  <figcaption>Cross-section, close to scale.</figcaption>
  <ol class="sp-legend">
    <li><strong>Ceiling plate</strong>, Ø77 mm, screwed to the ceiling.</li>
    <li><strong>The puck</strong>: Ø65 mm, 24 mm tall, printed in natural PETG. The board rests on three supports and the lid clamps it with three posts at the same angles.</li>
    <li><strong>The radar</strong> on the board's bottom face, its antennas one wavelength (4.95 mm) above the radome.</li>
    <li><strong>The radome</strong>: the bottom of the shell is a flat slab half a wavelength thick inside the plastic, 1.48 mm, so 60 GHz passes through with about 0.15 dB of loss. That figure is calculated for an assumed permittivity of 2.8, not measured.</li>
    <li><strong>±60° field of view.</strong> The FreeCAD model loads the real board and checks that no plastic sits inside it: 0 mm³ of interference with the shell or the lid.</li>
    <li><strong>USB-C</strong> leaves through the lid, against the ceiling. No cable shows.</li>
  </ol>
</figure>

Printed PETG varies between batches, so the repository includes a stepped radome coupon to find the thickness that works best with the filament you actually have.

## How much of this is proven

Nothing on this page has met a real room yet. What has been checked is checked automatically on every change, and what is only estimated is labelled as such.

<div class="sp-ledger">
  <div class="sp-col is-ok">
    <h3>Checked in CI</h3>
    <ul>
      <li><strong>C firmware matches the Python reference</strong>Same people count on every frame, ≥ 99 % of feature records identical, same postures, fall decisions and alarm time. Built with gcc and clang, and run again under AddressSanitizer and UBSan.</li>
      <li><strong>The int8 network in C matches TensorFlow Lite</strong>0 mismatches over 32 windows × 4 outputs. The build fails if the model changes without its hash.</li>
      <li><strong>The board passes the kicad-verify fabrication gate</strong>30 of 49 requirements verified, 0 failed. Of the rest, 18 are an independent review and human sign-offs that wait for a real board.</li>
      <li><strong>The firmware builds for the real chip</strong>Against the Silicon Labs SDK. The job fails if the image stops fitting in the module.</li>
    </ul>
  </div>
  <div class="sp-col is-est">
    <h3>Estimated</h3>
    <ul>
      <li>About 20 % of the microcontroller per frame.</li>
      <li>About 60 mA on average, 410 mA peak.</li>
      <li>About 0.15 dB of loss through the radome.</li>
      <li>About 10 dBm EIRP at most, inside the 57–64 GHz band, enforced in firmware.</li>
    </ul>
  </div>
  <div class="sp-col is-no">
    <h3>Not tested yet</h3>
    <ul>
      <li>No board fabricated yet, no radar connected.</li>
      <li>No Matter build and no commissioning.</li>
      <li>No real radar data and no people, so no detection, posture or fall figure exists for the product.</li>
    </ul>
  </div>
</div>

<figure class="sp-ram" aria-labelledby="sp-ram-cap">
  <p class="sp-ram-title" id="sp-ram-cap">Static RAM of the firmware on the MGM260P <span>(KiB, from the linker map, without Matter)</span></p>
  <div class="sp-ram-rows">
    <div class="sp-ram-row"><span>First build</span><span class="sp-ram-track"><span class="sp-ram-fill is-over" style="width:98.6%"></span><i style="left:85.3%"></i></span><b>591.5</b></div>
    <div class="sp-ram-row"><span>After 7 changes</span><span class="sp-ram-track"><span class="sp-ram-fill" style="width:51.9%"></span><span class="sp-ram-free" style="left:51.9%;width:33.4%"></span><i style="left:85.3%"></i></span><b>311.1</b></div>
  </div>
  <p class="sp-ram-note">The line is the module's 512 KiB. The first build did not fit. Seven changes to how the data is stored brought it to 311.1 KiB with byte-for-byte the same output on every simulated scene, leaving <strong>200.9 KiB for Matter</strong>. Whether that is enough is only known once Matter is compiled in. Flash: 91.0 KiB of 3,192 KiB.</p>
</figure>

<details class="sp-more">
  <summary>See the C-versus-Python comparison</summary>
  <p>The whole application in C against the Python reference on four simulated scenes. Top: fall state. Bottom: posture. The two lines lie on top of each other.</p>
  <img src="/assets/img/stillpoint/c-vs-python.webp" width="1764" height="546" loading="lazy" alt="Four plots of fall state and posture over time for the scenes fall, bed, crouch and occlusion; the C and Python lines match in every one, with the alarm at 9.4 s in both for the fall scene">
</details>

## What it would take to build one

The order matters: the board is ordered only after the processing chain works on evaluation kits, so any pin, clock or power change lands in the board first. The pass marks were fixed in October 2026, before any design work, and they are not adjusted to fit a result.

<ol class="sp-steps">
  <li><strong>Real radar data on a PC.</strong> Infineon's evaluation kit in two rooms, the Python reference tuned on real frames.</li>
  <li><strong>Firmware on the EFR32MG26 kit.</strong> Real radar settings, the Matter build, cycles per frame measured, commissioning with Home Assistant.</li>
  <li class="is-kill"><strong>Kill test.</strong> At least 7 days next to a commercial radar sensor, the Aqara FP2. If the prototype does not match it on presence, still people and false occupancy, the project stops or is re-planned in writing before any board is ordered.</li>
  <li><strong>Real data, real model.</strong> At least 12 people, 4 rooms and 150 falls on a crash mat, with consent. The model trained on simulated data is replaced.</li>
  <li><strong>Order rev A.</strong> Re-run the fabrication gate, check the assembly preview, source the radio module, print the radome coupon, bring the board up.</li>
  <li><strong>Final bench.</strong> 30 sensor-days of daily life next to the reference. Every result published with its sample size and its 95 % confidence interval.</li>
</ol>

<div class="sp-links">
  <a href="/lab/stillpoint/"><strong>Lab: the firmware in your browser</strong><span>The real chain on simulated rooms: walk, sit or fall and see what it reports</span></a>
  <a href="https://github.com/techmiguel/stillpoint/releases/tag/v1.0.0-design"><strong>Release v1.0.0-design</strong><span>Gerber, BOM, pick-and-place, schematic, STEP and print files</span></a>
  <a href="https://github.com/techmiguel/stillpoint/blob/main/docs/status.md"><strong>Status and risks</strong><span>What is verified, what is estimated, 12 open risks, the six steps</span></a>
  <a href="https://github.com/techmiguel/stillpoint#reproduce-the-results"><strong>Reproduce the results</strong><span>Every figure and file comes from a script in the repository</span></a>
</div>

> Not a medical device. A fall alert is a notification, never the only safety measure for a person.

<script src="{{ '/assets/js/stillpoint-room.js' | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
