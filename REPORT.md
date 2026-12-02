# Face Landmarks and a Virtual Piercing Try-On

Midterm report — Exploring Face Landmarks and Their Applications

## 1. Face landmarks: theory

A face landmark is a named point on the face (eye corner, nose tip, jaw contour). A set of them gives a compact, pose-aware description of face shape that later stages (makeup, glasses, piercings, drowsiness detection) can anchor to.

| Method | Points | How it works | Notes |
|---|---|---|---|
| dlib 68 | 68 (2D) | Kazemi & Sullivan's Ensemble of Regression Trees: start from a mean shape, then a cascade of gradient-boosted trees, each predicting a shape update from pixel-intensity differences. Needs a prior face detector (HOG + SVM). | Fast on CPU, small model. 2D only, weak at large yaw, no depth. |
| MediaPipe Face Mesh | 468 (+10 iris = 478), each with x, y and relative depth z | Two small CNNs: BlazeFace finds the face box, then a landmark network regresses all 3D points directly from the cropped face. The landmark model is seeded from the previous frame's points, so the detector only reruns when tracking is lost. | Real-time on phones and browsers (GPU delegate). Also outputs a 4×4 face transformation matrix (head pose). |
| 3DMM (Blanz & Vetter) | Dense mesh | Face = mean shape + PCA shape basis × α + expression basis × β, projected through a camera. Fitting finds α, β and pose that best explain the image. | Gives true 3D and works at larger poses. Fitting is slower and harder to make robust. |

**Real-time tracking.** Three ideas make per-frame landmarks usable on video:

1. *Track, don't re-detect.* The previous frame's landmarks define the next frame's crop (MediaPipe), so the heavy detector is skipped.
2. *Regression, not search.* A network or tree cascade predicts coordinates directly. This gives constant, predictable time per frame.
3. *Temporal filtering.* Raw landmarks jitter by a pixel or two, which is very visible on small jewelry. This project applies a One-Euro filter, a speed-adaptive low-pass filter. It smooths heavily when the face is still and lightly when it moves, which trades jitter against lag. Parameters here are `minCutoff = 1.5`, `beta = 0.1`.

**Limits that matter for this project.** The 478-point mesh ends at the cheek edge. It contains no ear landmarks, and it degrades when the head is turned far to the side. Section 3 explains how the app deals with this.

## 2. Application: Virtual Piercing Studio (web)

React + TypeScript + Vite, running fully in the browser. MediaPipe `FaceLandmarker` (WASM, GPU delegate with CPU fallback) tracks the face from the webcam or an uploaded portrait. All processing is on-device.

Pipeline per frame:

1. **Landmarks** — `detectForVideo` returns 478 points plus the transformation matrix (`src/hooks/useFaceTracking.ts`).
2. **Smoothing** — One-Euro filter per coordinate (`src/cv/oneEuroFilter.ts`).
3. **Head basis** — landmark 234↔454 gives the left/right axis `ex` and face width `W`; landmark 10↔152 gives the up axis `ey`. Both live in 3D (x, y, z·width), so the basis follows roll and yaw (`makeBasis` in `src/cv/zones.ts`).
4. **Anchors** — 16 piercing zones (lobe, upper lobe, helix, industrial, tragus, septum, nostril, eyebrow, labret). Face zones sit on real landmarks (nostril 129/358, septum 2, lip 18, brow 105/52, 334/282). Ear zones are offsets from the cheek-edge landmark, in face-width units, along the head basis.
5. **3D jewelry** — meshes modelled in Blender (`blender/build_jewelry.py` → `public/models/jewelry.glb`), rendered with three.js using the landmark depth, oriented by the head basis. Metal finishes use PBR materials with an environment map. The result is composited onto the camera frame.
6. **Extras** — face-mesh overlay toggle (tessellation and contours from `FaceLandmarker.FACE_LANDMARKS_*`), anchor guides, live HUD (FPS, tracking confidence, yaw, left/right symmetry), session statistics, photo capture.

Landmark-based measurements are also implemented in `src/cv/metrics.ts`: eye aspect ratio (EAR = (‖p2−p6‖ + ‖p3−p5‖) / (2‖p1−p4‖)), mouth aspect ratio, and head pose (pitch, yaw, roll) extracted from the transformation matrix. Pose feeds the HUD and the far-ear fade-out.

## 3. Ear tracking

Because the mesh has no ear points, ear jewelry is positioned by an estimate and then corrected by the user:

- **3D estimate.** Offset from the cheek-edge landmark (234 / 454), scaled by face width, along three head axes: outward, up and *back* (`back = ey × ex`, into the head). The back component matters: the ear sits 1–3 cm behind the cheek contour, so with outward/up offsets alone the jewelry slides onto the cheek in a three-quarter view. It follows roll, yaw and distance, but ear size and position differ between people.
- **Click calibration.** With a piercing selected, the user clicks the exact spot on the camera view. The app solves the offset (`dx`, `dy`) in the head's own axes and stores it. Because the offset is expressed in the head basis, the piercing stays on the ear as the head moves. This is a one-time step per piercing.
- **Face occluder.** The 478 landmarks are rebuilt into a triangle mesh (triangles recovered as 3-cycles of MediaPipe's tessellation edges). It is rendered depth-only, with no colour, before the jewelry. Anything behind the real face surface is hidden: the far ear's jewelry, stud posts, and the part of a ring that passes through skin.
- **Far-side fade.** Behind the face silhouette there is no mesh (back of head), so far-ear jewelry also fades out with yaw.
- **Orientation.** The piercing hole runs side to side through the lobe, so an ear hoop hangs face-on (plane spanned by the head's left-right and up axes, turned 10° for depth). It reads as a circle from the front and narrows to an ellipse as the head turns, as a real hoop does.
- **Earlobe mask.** The ear is not in the face mesh. Each ear hoop therefore gets a small depth-only ellipsoid at the piercing point, thin across the ear and tall and deep along it. It hides the section of wire inside and behind the lobe, so the ring looks threaded through the ear instead of pasted on top of it.

## 4. Limitations

- Ear positions are estimated and then user-calibrated. They are not detected, so large head turns (profile view) drift.
- Depth is MediaPipe's relative z. The earlobe mask is a fixed-size stand-in, not the user's real ear shape.
- Tracking "confidence" is a derived quality proxy (landmark stability plus a yaw penalty), not a model probability, because MediaPipe does not expose one.
- Not formally evaluated: no ground-truth accuracy numbers were measured.

## 5. Possible future work

Train or integrate a dedicated ear landmark model. Add a face-mesh depth mask for occlusion. Fit a 3DMM for more accurate head-space ear positions.

## References

- V. Kazemi, J. Sullivan, *One Millisecond Face Alignment with an Ensemble of Regression Trees*, CVPR 2014.
- Y. Kartynnik et al., *Real-time Facial Surface Geometry from Monocular Video on Mobile GPUs*, 2019 (MediaPipe Face Mesh).
- V. Bazarevsky et al., *BlazeFace: Sub-millisecond Neural Face Detection on Mobile GPUs*, 2019.
- V. Blanz, T. Vetter, *A Morphable Model for the Synthesis of 3D Faces*, SIGGRAPH 1999.
- G. Casiez, N. Roussel, D. Vogel, *1€ Filter: A Simple Speed-based Low-pass Filter for Noisy Input in Interactive Systems*, CHI 2012.
- T. Soukupová, J. Čech, *Real-Time Eye Blink Detection using Facial Landmarks*, 2016 (EAR).
