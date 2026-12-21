---
title: Lab
permalink: /lab/
layout: lab
year: 2026
description: Small interactive experiments — the real model, the real measurements, running in the page.
---

# Lab

Interactive pieces built from the projects rather than about them: the same model, the same measurements, running in the browser.

<div class="grid" style="margin-top:32px">
  <a class="card" href="{{ '/lab/stillpoint/' | relative_url }}">
    <div class="card-head"><h3>A fall, in radio echoes</h3><span class="meta">2026</span></div>
    <p>Stillpoint's firmware compiled to WebAssembly and fed by its own radar simulator. Walk, sit or fall in a room and see what it reports. Simulated radar: the board is not fabricated (yet).</p>
    <p class="tags">60 GHz radar · WebAssembly · TinyML</p>
  </a>
  <a class="card" href="{{ '/lab/relay/' | relative_url }}">
    <div class="card-head"><h3>What my mains relay measures</h3><span class="meta">2026</span></div>
    <p>The relay's start-up sequence and what its current sensor and mains detector report. Design values from datasheets and firmware, not yet measurements.</p>
    <p class="tags">ESP8266 · Mains · Sensors</p>
  </a>
  <a class="card" href="{{ '/lab/wakeword/' | relative_url }}">
    <div class="card-head"><h3>Hola NEO, frame by frame</h3><span class="meta">2026</span></div>
    <p>NEO's wake word running in the page: MFCC, CNN and threshold, with a real clip or your own voice.</p>
    <p class="tags">ESP32-S3 · TinyML · Audio</p>
  </a>
  <a class="card" href="{{ '/lab/autonomy/' | relative_url }}">
    <div class="card-head"><h3>How long does NEO last?</h3><span class="meta">2026</span></div>
    <p>Per-state currents measured with an INA219, turned into days of battery — and into the reason listening is 99 % of the budget.</p>
    <p class="tags">Power · Measurement · ESP32-S3</p>
  </a>
  <a class="card" href="{{ '/lab/loadpilot/' | relative_url }}">
    <div class="card-head"><h3>A day with three relays</h3><span class="meta">2026</span></div>
    <p>LoadPilot's rule engine — compiled from the firmware and checked against it — deciding what stays on during a blackout.</p>
    <p class="tags">ESP8266 · Rules · Solar</p>
  </a>
</div>
