---
title: Gesture Recognition
repo: gesture-recognition
order: 6
related: neo
year: 2026
description: "End-to-end embedded AI: IMU gesture recognition on an ESP32-S3, from data capture and training to on-device inference. 98.0 % test accuracy on a time-block split with no shared samples, fixed sensor mount."
tags: [TinyML, IMU, TFLite Micro, ESP32-S3]
image: https://raw.githubusercontent.com/techmiguel/gesture-recognition/main/server_python_capture_data/training_results.png
---

## What it is

A 5-class directional gesture classifier (up, down, left, right, rest) running fully on an ESP32-S3 with an MPU6050. The whole pipeline is included: capture firmware, labeling server, training script and inference firmware.

```
1. Capture:   MPU6050 100 Hz → ESP32-S3 → WebSocket → labeling server → CSV
2. Train:     CSV → Conv1D ×2 → TFLite float32 → C array
3. Inference: MPU6050 → TFLite Micro on device → prediction @ 1 Hz
```

## Model

Two Conv1D blocks (~110 K parameters) on 1-second windows of 6-axis data. Conv1D because a directional sweep is defined by the *sequence* of accelerations: an MLP throws the time order away, and Conv2D would invent adjacency between unrelated sensor axes.

## Engineering decisions

- **float32, not int8.** Normalised values are written straight into the input tensor, which avoids quantisation loss on a 1,001-sample dataset. The cost is a 437 KB model instead of ~110 KB.
- **Tensor arena in PSRAM.** 300 KB doesn't fit in the internal DRAM left after FreeRTOS and Wi-Fi, so it's allocated with `ps_malloc()` and checked immediately.
- **Only the ops the graph needs** are registered — including the hidden ones TFLite Micro needs to lower Conv1D into Conv2D.

## Results

**98.0 % ± 0.4 %** over 5 training seeds on a time-block test split: the last 20 % of each gesture's captures (198 windows), with every window that shares an IMU sample with training removed. The original random split gave 98.5 % (198/201), but there overlapping windows could land on both sides. Errors are between *up* and *down*, plus 4 of 990 predictions of *right*; left and rest are never confused.

The model was trained and evaluated with the IMU in one fixed mount. Behaviour in other orientations has not been tested.
