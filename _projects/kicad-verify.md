---
title: kicad-verify
repo: kicad-verify
order: 2
related: smartrele
year: 2026
description: A verification gate for KiCad boards, for AI agents as well as the CLI and CI. It reports what is wrong, what it could not check, and why.
tags: [Python, KiCad, CI, AI agents]
---

## The problem

DRC and ERC pass on boards with a reversed LED, a 1.8 V regulator on a 3.3 V rail, or Gerbers exported before the last track moved. And an AI agent editing a board needs a verdict it can act on, not a log to interpret.

## How it works

Every requirement has a **source** (datasheet, fab capability, standard or design intent) and a **verification method**, and ends in one of four states:

| VERIFIED | FAILED | NOT_VERIFIABLE | NOT_RUN |
|---|---|---|---|
| checked, no defect | a real defect | missing input or partial coverage | nothing checked it |

Nothing is VERIFIED by default. Gates (`dev`, `fab`, `release`) decide from those states.

```
kicad-verify [full] rele-esp12f
Requirements: 41 applicable  VERIFIED 26  FAILED 5  NOT_VERIFIABLE 0  NOT_RUN 10
  FAIL CIR-POL-001: 1 polarity error
       - D2 (LED relay): anode resolves to GND — reversed, it will never light
Gate fab: BLOCKED by 4
```

## Built for agents

- **Machine-readable verdicts:** exit code + JSON report with the input each requirement still needs.
- **No silent passes:** a check that can't decide says so, and names what's missing.
- **Evidence the agent can't invent:** the independent reviewer must quote the project files, and code re-checks every quote.
- **`verify --fast` in ~4 s**, so it runs after every edit. Claude Code hooks included.

## Results

Defects seeded into a board that was actually fabricated ([SmartRele](/projects/smartrele/)): **21 of 23 block the fab gate**, and the unmodified board passes. The two that slip through are named in `docs/RESULTS.md`, and the built-in fab profiles still ship marked `confirmed: false`.

On a new design, the [LoadPilot LP-H1](/projects/loadpilot/) board (not fabricated yet), the independent reviewer found **four real defects before ordering**: a back-feed path into the regulator, two missing TVS diodes and a missing 1 µF capacitor that the RS232 chip's ESD rating depends on. Without the parts' datasheets it could not confirm any of its six requirements. With 13 datasheets it passed four of them. Its evidence quotes were re-checked against the cited files, and the code discarded the ones it could not find. Figures and costs are in `docs/RESULTS.md`.

> No tool can prove a board works. VERIFIED means "no defect of this kind, within this coverage".
