# Face Tension Coach

Browser-only React app that uses the webcam and MediaPipe FaceLandmarker to detect sustained frowning and facial tension on-device.

## Setup

```bash
npm install
npm run dev
```

Open the local Vite URL and allow camera access when prompted.

## Privacy

All analysis runs locally in the browser. The app does not upload, record, store, or send video frames anywhere. Frames are read only while the page is open and monitoring is active.

## How It Works

- `getUserMedia` asks for webcam permission and streams video into the page.
- MediaPipe Tasks Vision FaceLandmarker extracts face landmarks.
- `FaceExpressionAnalyzer` uses deterministic heuristics:
  - sensitive inner eyebrow distance for brow pinch
  - mouth corner position for downturn
  - local grayscale gradient intensity around the forehead/glabella
  - local grayscale gradient intensity around the rest of the face
- Focus controls let you choose which signals drive alert scoring.
- Calibration lets you capture a relaxed face and multiple tense faces. Tense samples are scored relative to relaxed, and live scores rise when they match or exceed any calibrated tense pattern.
- Scores are smoothed across recent frames.
- Alerts fire only after the selected score stays above the threshold for the configured duration, with a cooldown between alerts.

## Alerts

The app can show an in-page banner, play a short Web Audio beep, and send a browser notification.

Browser notification permission is requested only after clicking the notifications control. Notifications depend on browser support, OS settings, site permission, and whether the browser allows notifications for the current tab state.

## Production Notes

Camera access requires a secure context in production, so deploy over HTTPS. `localhost` is treated as secure by modern browsers during development.

If the tab is in the background, browsers may throttle timers, animation frames, camera access, or notifications. Monitoring accuracy and alert timing may be reduced in background tabs. If the tab is closed, monitoring stops.

## Limitations

This app is a lightweight coach, not a medical or diagnostic tool. Landmark heuristics vary with lighting, camera angle, glasses, face shape, facial hair, and camera quality. Adjust sensitivity and duration for your setup.
