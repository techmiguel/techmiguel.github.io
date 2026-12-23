---
title: Gesture Recognition
seo_title: "Gesture recognition on ESP32-S3 with an IMU and TensorFlow Lite Micro | Miguel Angel González Muñoz"
repo: gesture-recognition
order: 6
related: neo
year: 2026
description: "End-to-end embedded AI: IMU gesture recognition on an ESP32-S3, from data capture and training to on-device inference. 98.0 % test accuracy on a time-block split with no shared samples, fixed sensor mount."
tags: [TinyML, IMU, TFLite Micro, ESP32-S3]
image: https://raw.githubusercontent.com/techmiguel/gesture-recognition/main/server_python_capture_data/training_results.png
status: "evaluated offline"
status_es: "evaluado fuera de la placa"
status_kind: "design"
description_es: "IA embebida de principio a fin: reconocimiento de gestos con un IMU en un ESP32-S3, desde la captura de datos y el entrenamiento hasta la inferencia en el dispositivo. 98,0 % de acierto en una partición por bloques de tiempo sin muestras compartidas, con el sensor en un montaje fijo."
---

## What it is

A 5-class directional gesture classifier (up, down, left, right, rest) running fully on an ESP32-S3 with an MPU6050. The whole pipeline is included: capture firmware, labeling server, training script and inference firmware.

```
1. Capture:   MPU6050 100 Hz → ESP32-S3 → WebSocket → labeling server → CSV
2. Train:     CSV → Conv1D ×2 → TFLite float32 (+ int8 copy) → C array
3. Inference: MPU6050 → last 1 s every 100 ms → TFLite Micro → one decision per gesture
```

## Model

Two Conv1D blocks (~110 K parameters) on 1-second windows of 6-axis data. Conv1D because a directional sweep is defined by the *sequence* of accelerations: an MLP throws the time order away, and Conv2D would invent adjacency between unrelated sensor axes.

## Engineering decisions

- **float32 by default, int8 as a build option.** The default firmware writes the normalised window straight into a float32 input tensor (437 KB model). The int8 version, quantised from the same trained model, is 119 KB and predicts the same class on all 201 holdout windows; on the block split, retrained over 5 seeds, it gets 972 of 990 right against 973 for float32. Built with `GR_MODEL_INT8=1`, the firmware quantises the input with the tensor's own scale and zero point. Neither model has been timed on the chip yet.
- **A sliding window, one decision per gesture.** Back-to-back 1-second windows cut most gestures in two, so the firmware classifies the last 100 samples every 100 ms and a small decider turns the stream of predictions into one decision per gesture, about 1 s after it ends. Replaying the holdout as continuous streams through the same C++ on a PC: 197 of 201 correct with the sliding window, against 153 with back-to-back windows. When only the last movement is kept, after rest, as in the on-device test, it drops to 176–179 of 201, because the training windows were captured differently. These are simulations on recorded data, not runs on the board.
- **Tensor arena in PSRAM.** 300 KB doesn't fit in the internal DRAM left after FreeRTOS and Wi-Fi, so it's allocated with `ps_malloc()` and checked immediately.
- **Only the ops the graph needs** are registered — including the hidden ones TFLite Micro needs to lower Conv1D into Conv2D.

## Results

**98.0 % ± 0.4 %** over 5 training seeds on a time-block test split: the last 20 % of each gesture's captures (198 windows), with every window that shares an IMU sample with training removed. The original random split gave 98.5 % (198/201), but there overlapping windows could land on both sides. Errors are between *up* and *down*, plus 4 of 990 predictions of *right*; left and rest are never confused.

The model was trained and evaluated with the IMU in one fixed mount. Behaviour in other orientations has not been tested.

## Not measured yet

Latency, memory and accuracy on the board. The firmware prints `Invoke()` time, arena use, free heap and dropped samples, and a scripted session (20 trials per class, three people) is ready to score it. Until those logs are in the repository, every figure on this page is offline.

## The board

A 34 × 54 mm, two-layer board with the same ESP32-S3 configuration as the devkit (WROOM-1-N8R8, octal PSRAM) and the same MPU-6050, so the dataset and both firmwares carry over. It adds USB-C, a 1S LiPo charger and power path, and user buttons and LEDs. ERC and DRC are clean and the [kicad-verify](/projects/kicad-verify/) fab gate passes with its waivers listed. The routing came from an autorouter and still needs a review by hand, and the CPL rotations are unchecked in the fab's viewer. Design only, not fabricated (yet): [`hardware/RESULTS.md`](https://github.com/techmiguel/gesture-recognition/blob/main/hardware/RESULTS.md).
