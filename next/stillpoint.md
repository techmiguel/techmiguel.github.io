---
layout: next
title: "Stillpoint Care: what's coming next"
seo_title: "Stillpoint Care: telecare with ceiling radar sensors, no camera and no wearable (design, not fabricated yet) | Miguel Angel González Muñoz"
permalink: /projects/stillpoint/next/
project: stillpoint
product: Stillpoint Care
updated: 2026-12-30
description: "Stillpoint turned into a telecare system for people who live alone: radar sensors on the ceiling and a hub that calls an alarm centre, with no camera and no button to wear. Design complete, not fabricated (yet)."
---

<div class="mc-product">
  <svg class="mc-device" viewBox="0 0 200 150" role="img" aria-label="Line drawing of the system: a round ceiling sensor seen from below at the top, and a rectangular hub with a large round button and a smaller one at the bottom.">
    <ellipse cx="100" cy="30" rx="44" ry="13" class="lid"/>
    <path d="M56 30 V40 A44 13 0 0 0 144 40 V30"/>
    <ellipse cx="100" cy="42" rx="18" ry="5" class="lid-in"/>
    <path d="M36 82 H164 A8 8 0 0 1 172 90 V132 A8 8 0 0 1 164 140 H36 A8 8 0 0 1 28 132 V90 A8 8 0 0 1 36 82 Z"/>
    <circle cx="78" cy="111" r="19" class="lid"/>
    <circle cx="78" cy="111" r="24" class="lid-in"/>
    <circle cx="126" cy="111" r="9"/>
    <path d="M148 98 v26 M154 98 v26 M160 98 v26"/>
  </svg>
  <div>
    <ul class="mc-feats">
      <li>One ceiling sensor per room: bedroom, bathroom, corridor or living room</li>
      <li>No camera, no microphone and no button to wear</li>
      <li>Calls for help when someone falls and does not get up</li>
      <li>Night alert when someone leaves the bed and does not come back</li>
      <li>Alert on a bathroom stay that goes on too long</li>
      <li>Alert on unusual inactivity for that home’s own routine</li>
      <li>Hub with a big red button and hands-free voice over 4G to the alarm centre, Wi-Fi as backup</li>
      <li>Encrypted link on the European social-alarm band, through walls and floors</li>
      <li>Replaceable battery in the hub, designed for 72 hours without mains</li>
      <li>Decided in the home: no raw radar data leaves it</li>
    </ul>
    <p class="mc-note">Not a medical device and not on sale. Every feature is a target until the bench confirms it.</p>
  </div>
</div>

<p class="mc-sub mc-inside">Two boards do the work: the sensor on the ceiling and the hub in the living room. Tap a part to see what it does.</p>
{% include care-sensor-board.html %}
{% include care-hub-board.html %}

<h2 class="nx-h2">Where it stands</h2>

<p class="mc-sub">The sensor, the hub, their firmware, a test alarm centre and both enclosures are designed and checked in CI. Nothing has been built or tried with people. This is the state as of 30 December 2026.</p>

<div class="nx-state">
  <div class="ok">
    <h3>Checked, without hardware</h3>
    <ul>
      <li>Sensor board rev B (Ø78 mm) and hub board rev A (150 × 100 mm): ERC and DRC clean, every connection routed, no schematic/board differences.</li>
      <li>Sensor and hub-radio firmware build against the Silicon Labs SDK with the real radio library; the sensor image uses about 70 % of its RAM.</li>
      <li>The care rules in C give exactly the same events as the Python reference on 18 recorded test streams, and every simulated room scenario gives its expected alerts.</li>
      <li>Hub firmware: alarm logic, 4G modem, event queue and alarm-centre protocol tested on the PC; the signed release image verifies and an altered one is refused.</li>
      <li>On the PC, a simulated fall goes from the sensor’s radio code to the hub and on to a test alarm centre over encrypted links.</li>
      <li>Both enclosures checked against the boards’ 3D models.</li>
    </ul>
  </div>
  <div class="gap">
    <h3>Not done yet</h3>
    <ul>
      <li>No board is fabricated (yet). Nothing has been measured with people, real radar data or a real home.</li>
      <li>The sensor’s fabrication gate stays closed until two footprints, the accelerometer and the humidity sensor, are checked against the makers’ drawings.</li>
      <li>The 868 MHz radio runs on a stand-in configuration and does not transmit until the real one is generated.</li>
      <li>Inactivity alert, in simulation: the false-alert limit is met, but the median alert comes 4.4 h after a faint, against a 2 h target.</li>
      <li>In simulation, sitting up or lying down in bed can still raise a false fall alert.</li>
      <li>4G voice has not been tried on any operator; battery life and call audio are not measured.</li>
    </ul>
  </div>
</div>

<h2 class="nx-h2">Roadmap</h2>

<ol class="mc-road nx-road">
  <li class="is-done"><span>Oct 2026</span>Stillpoint: radar chain, board and enclosure designed<em>Done · design</em></li>
  <li class="is-done"><span>Dec 2026</span>Care designed: sensor, hub, firmware, test alarm centre, enclosures<em>Done · in CI</em></li>
  <li class="is-now"><span>Jan 2027</span>Close the open design points listed above<em>Next</em></li>
  <li><span>Feb–Mar 2027</span>Radar bench on the evaluation kit in two real rooms<em>Planned</em></li>
  <li><span>Mar–Apr 2027</span>The whole chain on the kit, next to a commercial radar sensor<em>Planned</em></li>
  <li><span>May–Jul 2027</span>Radio and hub on development boards, 4G voice on two operators<em>Planned</em></li>
  <li><span>Aug–Oct 2027</span>Own boards built and brought up<em>Planned</em></li>
  <li><span>Nov 2027–Feb 2028</span>Validation: 30 sensor-days, consented fall campaign, EMC and radio pre-tests<em>Planned</em></li>
  <li><span>2028</span>Pilot with a telecare provider, then CE marking<em>Planned</em></li>
</ol>
<p class="nx-road-note">Each bench step ends in a written go or no-go before the next one starts. Dates are the plan, not a promise; a step moves to "done" only when its result is measured.</p>
