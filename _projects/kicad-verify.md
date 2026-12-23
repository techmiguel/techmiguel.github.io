---
title: kicad-verify
seo_title: "kicad-verify: verification gate for KiCad PCBs, for CI and AI agents | Miguel Angel González Muñoz"
repo: kicad-verify
order: 4
related: smartrele
year: 2026
description: A verification gate for KiCad boards, for AI agents as well as the CLI and CI. It reports what is wrong, what it could not check, and why.
tags: [Python, KiCad, CI, AI agents]
status: "on PyPI"
status_es: "en PyPI"
status_kind: "ok"
proof: "Blocked 21 of 23 defects seeded into a fabricated board, while the unmodified board passes."
proof_es: "Bloqueó 21 de 23 defectos sembrados en una placa fabricada, y la placa sin modificar pasa."
image: "/assets/img/og.png"
cover: false
description_es: "Un filtro de verificación para placas KiCad, para agentes de IA además de la línea de comandos y la CI. Dice qué está mal, qué no pudo comprobar y por qué."
diy: try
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

On a new design, the [LoadPilot LP-H1](/projects/loadpilot/) board, not fabricated (yet), the independent reviewer found **four real defects before ordering**: a back-feed path into the regulator, two missing TVS diodes and a missing 1 µF capacitor that the RS232 chip's ESD rating depends on. Without the parts' datasheets it could not confirm any of its six requirements. With 13 datasheets it passed four of them. Its evidence quotes were re-checked against the cited files, and the code discarded the ones it could not find. Figures and costs are in `docs/RESULTS.md`.

It has since run on four more boards that are not fabricated (yet): [NEO](/projects/neo/) Lite and Compact, [barnowl](/projects/barnowl/)'s low-power board and a machine-monitoring sensor module. Each run is in `docs/RESULTS.md`, with which findings were real defects on the board and which were false positives or gaps in the tool.

## Version 0.9.0

- **`diff REV_A REV_B`** reports what a change introduced, resolved or moved, finding by finding.
- **`agent-review`** has an agent classify every finding as a real defect, noise, intended design or one for a human, each backed by quotes the code re-checks. With `--fix` it applies the proven fixes to a copy, re-runs the full verifier on it, and discards the copy if anything new appears.
- **`bench`** runs a folder of boards against hand-confirmed verdicts and reports recall, known noise and unlabelled findings, so every change to the tool is judged against them.
- New checks: controlled impedance from the board's own stackup, silkscreen left on pads, and an audit of the project's own ERC and DRC settings.

## Try it

It runs locally, with no account or API key, on boards saved by KiCad 8, 9 or 10. You need Python 3.10 or newer; the full gate also needs KiCad 10's `kicad-cli` (if it is not on your `PATH`, point `KICAD_CLI` at it).

```
pip install kicad-verify
kicadverify setup                               # downloads the pinned analysis engine
```

**Boards to try it on, ready to download:**

- **[SmartRele v3.1 (zip, 4.5 MB)](https://github.com/techmiguel/smartRele/archive/refs/tags/v3.1.zip):** the fabricated board, with its own `verification/pcb/` already set up. Unzip it and run the fab gate (needs KiCad 10):

  ```
  kicadverify verify smartRele-3.1 --gate fab
  ```

- **[kicad-verify with ten public example boards (zip, 11 MB)](https://github.com/techmiguel/kicad-verify/archive/refs/heads/main.zip):** KiCad 7 to 10, two to six layers, mains, RF and FPGA designs, with their licences. The fast checks run without KiCad installed:

  ```
  kicadverify verify --fast kicad-verify-main/examples/openevse
  ```

**On your own board:**

```
kicadverify init path/to/project --ci github    # creates verification/pcb/ and a GitHub Actions workflow
kicadverify verify path/to/project --gate fab   # ready to fabricate?
```

On a two-layer board the full run takes 10 to 20 s, and `verify --fast` about 4 s. What you should see:

- **A summary line** with how many requirements are VERIFIED, FAILED, NOT_VERIFIABLE and NOT_RUN, then each failure with the part and net it concerns, like the reversed LED above.
- **A gate verdict** and an exit code: 0 the gate passes, 1 blocked, 2 the requirement set has errors, 3 no KiCad project found.
- **Reports** in `verification/pcb/reports/`: `verification_report.md` to read and `verify_report.json` for CI or an agent.

Expect the first run on a new board to block, the example boards included. That is the tool working: each NOT_VERIFIABLE requirement names the input it needs, such as your fab's limits, the critical pins from the datasheets or the mounting holes. Provide it, or exclude the requirement with a reason.

> No tool can prove a board works. VERIFIED means "no defect of this kind, within this coverage".
