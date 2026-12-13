---
title: "What my mains relay measures"
permalink: /lab/relay/
layout: lab
year: 2026
description: "Two interactive diagrams of my ESP-12F mains relay: start-up sequence, and what the ACS724 current sensor and EL817 mains detector report."
---

# What my mains relay measures

A Wi-Fi relay for a refrigerator compressor. Two isolated sensors: an **ACS724** for load current and an **EL817** optocoupler that says whether the mains is there. Drag the sliders.

{% include relay-demo.html %}

**Design values for v3.2, computed from datasheets and firmware. That board is not fabricated yet, so nothing on this page is a measurement.** The design decisions behind it are in [the post]({{ '/blog/2026/mains-relay-design-decisions/' | relative_url }}); the schematic and firmware are in the [repository](https://github.com/techmiguel/smartRele/tree/v3.2-fridge).
