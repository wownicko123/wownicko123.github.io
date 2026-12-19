# Real driving footage and detector provenance

Video: **JAAD 2.0, video_0084**. Credit: JAAD dataset — Amir Rasouli,
Iuliia Kotseruba and John K. Tsotsos, York University.

Source: https://github.com/ykotseruba/JAAD/tree/d2feeac998366e47ecc54e5533c8a3fa61141dda
Dataset: https://data.nvision2.eecs.yorku.ca/JAAD_dataset/

The official JAAD 2.0 README licenses its video clips under **Creative Commons
Attribution 4.0 International**: https://creativecommons.org/licenses/by/4.0/
The separate pedestrian annotations are MIT-licensed; see the included notice.

Changes: the complete ten-second video was resized from 1920×1080 to 1280×720,
encoded as H.264 at its original 30fps and stripped of audio. No frames were
reordered or generated. The poster is a frame from that adapted clip.
Prediction and annotation overlays are drawn separately by the site.

Cite: Rasouli, Kotseruba and Tsotsos (2017), *Are They Going to Cross? A Benchmark
Dataset and Baseline for Pedestrian Crosswalk Behavior*, ICCVW, pp.206–213.

Detector: torchvision's published **Faster R-CNN MobileNetV3-Large FPN, COCO_V1**,
run locally on CPU at ten sampled frames per second. The model code is
BSD-3-Clause; its notice is included. The checkpoint is not distributed here.
https://docs.pytorch.org/vision/stable/models/generated/torchvision.models.detection.fasterrcnn_mobilenet_v3_large_fpn.html

All boxes and scores are actual recorded detector outputs. A score threshold
changes the displayed outputs; it does not run, retrain or calibrate the model.
The outputs include mistakes, including an early interior-mirror false alarm.
The detector does not assign persistent IDs. IDs on reference boxes belong to
human dataset tracks. No facial identification, demographic inference, metric
depth, vehicle speed, braking or collision prediction is performed.
