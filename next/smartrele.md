---
layout: next
title: "smartRele Pro: what's coming next"
seo_title: "smartRele Pro: DIN-rail smart relay and power monitor for commercial refrigeration (design, not fabricated yet) | Miguel Angel González Muñoz"
permalink: /projects/smartrele/next/
project: smartrele
product: smartRele Pro
updated: 2026-12-30
description: "The next SmartRele: a DIN-rail relay and power monitor for compressors, pumps and fans in shops and small plants, with a safety chain that firmware cannot override. Design complete, not fabricated (yet)."
---

<div class="mc-product">
  <svg class="mc-device" viewBox="0 0 200 150" role="img" aria-label="Line drawing of a three-module DIN-rail device seen from the front: a stepped front with a raised centre, terminal rows at the top and bottom and three small lights.">
    <path d="M44 20 H156 V130 H44 Z"/>
    <path d="M44 48 H156 M44 102 H156"/>
    <path d="M62 48 V40 H138 V48 M62 102 V110 H138 V102"/>
    <path d="M70 56 H130 V94 H70 Z" class="lid"/>
    <circle cx="82" cy="66" r="2.6" class="lid"/><circle cx="92" cy="66" r="2.6" class="lid"/><circle cx="102" cy="66" r="2.6" class="lid"/>
    <path d="M80 82 H120" class="lid-in"/>
    <circle cx="60" cy="31" r="5"/><circle cx="84" cy="31" r="5"/><circle cx="116" cy="31" r="5"/><circle cx="140" cy="31" r="5"/>
    <circle cx="72" cy="119" r="5"/><circle cx="100" cy="119" r="5"/><circle cx="128" cy="119" r="5"/>
    <path d="M30 70 H44 M156 70 H170 M30 80 H44 M156 80 H170"/>
  </svg>
  <div>
    <ul class="mc-feats">
      <li>DIN rail, three modules wide, for 230 V loads up to 16 A</li>
      <li>Made for commercial refrigeration, pumps and HVAC</li>
      <li>Cuts both line and neutral</li>
      <li>Class 0.2 energy metering for each machine</li>
      <li>Early warning of compressor, pump and fan faults, decided on the device</li>
      <li>Hardware safety chain the firmware cannot override</li>
      <li>Hardware overcurrent trip that does not wait for software</li>
      <li>Reinforced isolation between the mains and everything you can touch</li>
      <li>RS-485 Modbus and Wi-Fi; USB-C for service</li>
      <li>Energy counters and event log that survive power cuts</li>
    </ul>
    <p class="mc-note">Sold through refrigeration and HVAC installers, once it exists. Not on sale; every feature is a target until the bench confirms it.</p>
  </div>
</div>

<p class="mc-sub mc-inside">Inside, two stacked boards: the power board at the bottom and the control board behind the front cover. Tap a part to see what it does.</p>
{% include srp-power-board.html %}
{% include srp-control-board.html %}

<h2 class="nx-h2">Where it stands</h2>

<p class="mc-sub">Both boards, the firmware and the enclosure model are designed and checked on the computer. It builds on the <a href="/projects/smartrele/">SmartRele</a> v3.1, which is fabricated and works. This is the state as of 30 December 2026.</p>

<div class="nx-state">
  <div class="ok">
    <h3>Checked, without hardware</h3>
    <ul>
      <li>Power board (86.5 × 50 mm, 2 oz) and control board (57 × 49 mm): ERC clean, every pad’s net matches the schematic, DRC clean with custom isolation rules.</li>
      <li>Isolation measured on the filled copper: 6.6 mm from mains to the touchable side, against 5.5 mm clearance and 6.4 mm creepage required.</li>
      <li>Firmware: 156 tests in 11 suites pass on the PC with address and undefined-behaviour checks.</li>
      <li>Fault warnings on a synthetic load simulator: 100 % and 97.3 % detection on two held-out fault sets, with no alert on any healthy unit.</li>
      <li>Enclosure model with both boards: no interferences; wire, ferrule and screwdriver access checked.</li>
    </ul>
  </div>
  <div class="gap">
    <h3>Not done yet</h3>
    <ul>
      <li>Not fabricated (yet), not measured, not certified.</li>
      <li>The firmware has not been built for the ESP32-S3 yet, and 61 register addresses of the metering chip still have to be checked against its data sheet.</li>
      <li>The enclosure’s slot heights have to be measured on a sample; the board-to-board socket and the USB-C height are not confirmed.</li>
      <li>The fault warnings were tuned on simulated data only; no real start has been recorded.</li>
      <li>Isolation, surge, EMC and the 16 A heat run need a laboratory and real boards.</li>
    </ul>
  </div>
</div>

<h2 class="nx-h2">Roadmap</h2>

<ol class="mc-road nx-road">
  <li class="is-done"><span>2026</span>SmartRele v3.1 fabricated and working on the bench<em>Done · measured</em></li>
  <li class="is-done"><span>Dec 2026</span>smartRele Pro rev A designed: boards, firmware, enclosure<em>Done · design checks pass</em></li>
  <li class="is-now"><span>Next</span>Target firmware build, register check, enclosure sample measured<em>Next</em></li>
  <li><span>Then</span>First boards built and brought up, metering calibrated<em>Planned</em></li>
  <li><span>Then</span>Real starts recorded on compressors, pumps and fans<em>Planned</em></li>
  <li><span>Then</span>Laboratory: isolation, surge, EMC and 16 A heat run<em>Planned</em></li>
  <li><span>Then</span>Pilot with refrigeration installers, then CE marking<em>Planned</em></li>
</ol>
<p class="nx-road-note">No dates are set for smartRele Pro yet; the order is the plan. A step moves to "done" only when its result is measured.</p>
