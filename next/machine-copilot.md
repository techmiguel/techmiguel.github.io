---
layout: next
title: "machine-copilot Pro: what's coming next"
seo_title: "machine-copilot Pro: the next machine-copilot, a wireless motor health monitor (design, not fabricated yet) | Miguel Angel González Muñoz"
permalink: /projects/machine-copilot/next/
project: machine-copilot
product: machine-copilot Pro
updated: 2026-12-30
description: "A wireless health monitor for electric motors that you fit from the outside in minutes. It does not open, rewire or stop the motor. Design complete, not fabricated (yet)."
---

<div class="mc-product">
  <svg class="mc-device" viewBox="0 0 200 150" role="img" aria-label="Line drawing of the next node: a low rectangular capsule with rounded corners, a screwed battery lid on top and four corner lugs at the base.">
    <path d="M40 58 L100 30 L168 58 L108 86 Z" class="lid"/>
    <path d="M58 58 L100 39 L150 58 L108 77 Z" class="lid-in"/>
    <path d="M40 58 V106 L108 134 V86 M108 134 L168 106 V58"/>
    <path d="M34 104 L108 136 L174 104"/>
    <circle cx="40" cy="108" r="4"/><circle cx="108" cy="138" r="4"/><circle cx="168" cy="108" r="4"/>
    <path d="M104 138 v8 h8 v-8"/>
  </svg>
  <div>
    <ul class="mc-feats">
      <li>Screws onto the motor frame; no electrician, motor of any brand</li>
      <li>Wakes up by itself when the motor runs</li>
      <li>Rotor, bearing, imbalance and misalignment faults</li>
      <li>Speed and load, also on a variable-speed drive</li>
      <li>Estimated energy per motor, to rank them by consumption</li>
      <li>Every alert explained in one sentence, decided on the device</li>
      <li>LoRaWAN to a gateway in the plant, no cloud required</li>
      <li>Set up from a phone over NFC</li>
      <li>Replaceable battery, designed for 10 years or more</li>
      <li>Sealed enclosure designed for IP67</li>
    </ul>
    <p class="mc-note">Not on sale. Every feature is a target until the bench confirms it.</p>
  </div>
</div>

<p class="mc-sub mc-inside">Inside, one 66 × 50 mm board does the work. Tap a part to see what it does.</p>
{% include mc-board.html %}

<h2 class="nx-h2">Where it stands</h2>

<p class="mc-sub">The whole node is designed: the main board, the lid board with the NFC antenna, the firmware and the enclosure. It is the evolution of <a href="/projects/machine-copilot/">machine-copilot</a>, whose own module is still waiting for its bench test. This is what has been checked and what has not, as of 30 December 2026.</p>

<div class="nx-state">
  <div class="ok">
    <h3>Checked, without hardware</h3>
    <ul>
      <li>Main board and lid board: ERC and DRC clean, no schematic/board differences, and the kicad-verify fabrication gate passes, with every exception written down with its reason.</li>
      <li>Firmware: 28 C++ test cases (195 checks) and 21 Python tests pass on the PC; the STM32U585 image builds and links (77 KB of flash).</li>
      <li>Enclosure: 12 printable parts and every component checked for interference against the boards; first resonance about 470 Hz in simulation.</li>
    </ul>
  </div>
  <div class="gap">
    <h3>Not done yet</h3>
    <ul>
      <li>No board is fabricated (yet), and no firmware has run on the chip.</li>
      <li>The bench test on a real motor that decides whether the design goes ahead has not been run.</li>
      <li>The LoRaWAN dialogue has not been tried on a module; battery life and sleep current are estimates.</li>
      <li>Secure boot and signed updates are not written yet.</li>
    </ul>
  </div>
</div>

<h2 class="nx-h2">Roadmap</h2>

<ol class="mc-road nx-road">
  <li class="is-done"><span>2026</span>v1 module: firmware, portable core and board design<em>Done · in CI, bench pending</em></li>
  <li class="is-done"><span>Dec 2026</span>Pro node designed: boards, firmware and enclosure<em>Done · design checks pass</em></li>
  <li class="is-now"><span>Q1 2027</span>Bench tests on real motors, starting with the test that decides the design<em>Next</em></li>
  <li><span>Q2 2027</span>Diagnostics validated on recorded data from two motor sizes<em>Planned</em></li>
  <li><span>Q3 2027</span>Own boards built, enclosure and battery-life tests<em>Planned</em></li>
  <li><span>Q4 2027</span>Pilot with 10–20 nodes in working plants<em>Planned</em></li>
  <li><span>2028</span>Certification and first series<em>Planned</em></li>
</ol>
<p class="nx-road-note">Dates are the plan, not a promise. A step moves to "done" only when its result is measured.</p>
