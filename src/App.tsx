import { useEffect, useRef, useState } from 'react';
import AlertBanner from './components/AlertBanner';
import CameraPreview from './components/CameraPreview';
import Controls from './components/Controls';
import StatusPanel from './components/StatusPanel';
import { FaceExpressionAnalyzer } from './lib/expressionAnalyzer';
import { createFaceLandmarker, detectFaceLandmarks } from './lib/faceLandmarker';
import {
  canNotify,
  requestNotificationPermission,
  sendTensionNotification,
} from './lib/notifications';
import { playAlertSound } from './lib/sound';
import type { AlertEvent, AnalyzerSettings, ExpressionMetrics, FaceStatus } from './types/expression';

const defaultMetrics: ExpressionMetrics = {
  browPinch: 0,
  mouthDownturn: 0,
  foreheadLineIntensity: 0,
  faceLineIntensity: 0,
  tensionScore: 0,
};

const defaultSettings: AnalyzerSettings = {
  sensitivity: 0.55,
  durationThresholdMs: 2000,
  cooldownMs: 60000,
  focusSignals: ['browPinch', 'mouthDownturn', 'foreheadLineIntensity', 'faceLineIntensity'],
};

const scoreThreshold = 0.58;
type CalibrationMode = 'relaxed' | 'tense';

export default function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationRef = useRef<number | null>(null);
  const analyzerRef = useRef(new FaceExpressionAnalyzer());
  const landmarkerRef = useRef<Awaited<ReturnType<typeof createFaceLandmarker>> | null>(null);
  const settingsRef = useRef(defaultSettings);
  const soundEnabledRef = useRef(true);
  const notificationsEnabledRef = useRef(false);
  const tensionStartedAtRef = useRef<number | null>(null);
  const lastAlertAtRef = useRef(0);
  const calibrationPendingRef = useRef<CalibrationMode | null>(null);

  const [isMonitoring, setIsMonitoring] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<ExpressionMetrics>(defaultMetrics);
  const [status, setStatus] = useState<FaceStatus>('neutral');
  const [settings, setSettings] = useState(defaultSettings);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(canNotify() ? Notification.permission : 'unsupported');
  const [activeAlert, setActiveAlert] = useState<AlertEvent | null>(null);
  const [isRelaxedCalibrated, setIsRelaxedCalibrated] = useState(false);
  const [tenseCalibrationCount, setTenseCalibrationCount] = useState(0);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    notificationsEnabledRef.current = notificationsEnabled;
  }, [notificationsEnabled]);

  useEffect(() => stopMonitoring, []);

  async function startMonitoring() {
    if (isMonitoring || isLoading) {
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      const [landmarker, stream] = await Promise.all([
        landmarkerRef.current ?? createFaceLandmarker(),
        navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        }),
      ]);

      landmarkerRef.current = landmarker;
      streamRef.current = stream;

      const video = videoRef.current;
      if (!video) {
        throw new Error('Video preview is unavailable.');
      }

      video.srcObject = stream;
      await video.play();
      analyzerRef.current.reset();
      tensionStartedAtRef.current = null;
      setIsMonitoring(true);
      runLoop();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Unable to start camera.';
      setError(message);
      stopStream();
    } finally {
      setIsLoading(false);
    }
  }

  function stopMonitoring() {
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }

    stopStream();
    analyzerRef.current.reset();
    tensionStartedAtRef.current = null;
    setIsMonitoring(false);
    setStatus('neutral');
    setMetrics(defaultMetrics);
  }

  function stopStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }

  function runLoop() {
    const video = videoRef.current;
    const landmarker = landmarkerRef.current;

    if (!video || !landmarker || !streamRef.current) {
      return;
    }

    const result = detectFaceLandmarks(landmarker, video);
    const landmarks = result.faceLandmarks[0];

    if (!landmarks) {
      analyzerRef.current.reset();
      tensionStartedAtRef.current = null;
      setStatus('no face');
      setMetrics(defaultMetrics);
    } else {
      if (calibrationPendingRef.current) {
        if (calibrationPendingRef.current === 'relaxed') {
          analyzerRef.current.calibrateRelaxedFace(landmarks, video);
          setIsRelaxedCalibrated(true);
        } else {
          analyzerRef.current.calibrateTenseFace(landmarks, video);
          setTenseCalibrationCount(analyzerRef.current.getTenseCalibrationCount());
        }

        calibrationPendingRef.current = null;
        tensionStartedAtRef.current = null;
      }

      const nextMetrics = analyzerRef.current.analyze(landmarks, video, settingsRef.current);
      setMetrics(nextMetrics);
      updateStatusAndAlerts(nextMetrics);
    }

    animationRef.current = requestAnimationFrame(runLoop);
  }

  function updateStatusAndAlerts(nextMetrics: ExpressionMetrics) {
    const now = performance.now();
    const isTense = nextMetrics.tensionScore >= scoreThreshold;

    if (!isTense) {
      tensionStartedAtRef.current = null;
      setStatus(nextMetrics.tensionScore >= scoreThreshold * 0.68 ? 'possible frown' : 'neutral');
      return;
    }

    tensionStartedAtRef.current ??= now;
    const sustainedMs = now - tensionStartedAtRef.current;

    if (sustainedMs < settingsRef.current.durationThresholdMs) {
      setStatus('possible frown');
      return;
    }

    setStatus('sustained frown');
    if (now - lastAlertAtRef.current < settingsRef.current.cooldownMs) {
      return;
    }

    lastAlertAtRef.current = now;
    const alert = { score: nextMetrics.tensionScore, timestamp: Date.now() };
    setActiveAlert(alert);
    window.setTimeout(() => setActiveAlert((current) => (current === alert ? null : current)), 9000);

    if (soundEnabledRef.current) {
      playAlertSound();
    }

    if (notificationsEnabledRef.current) {
      sendTensionNotification(nextMetrics.tensionScore);
    }
  }

  async function toggleNotifications(enabled: boolean) {
    if (!enabled) {
      setNotificationsEnabled(false);
      return;
    }

    const permission = await requestNotificationPermission();
    setNotificationPermission(permission);
    setNotificationsEnabled(permission === 'granted');
  }

  function calibrateRelaxedFace() {
    calibrationPendingRef.current = 'relaxed';
  }

  function calibrateTenseFace() {
    calibrationPendingRef.current = 'tense';
  }

  return (
    <main>
      <AlertBanner alert={activeAlert} onDismiss={() => setActiveAlert(null)} />
      <header>
        <div>
          <p className="eyebrow">On-device webcam coaching</p>
          <h1>Face Tension Coach</h1>
        </div>
        <p className="privacy-note">All analysis stays local. No upload, recording, or storage.</p>
      </header>

      <div className="app-layout">
        <CameraPreview ref={videoRef} isMonitoring={isMonitoring} error={error} />
        <aside>
          <StatusPanel status={status} metrics={metrics} isLoading={isLoading} />
          <Controls
            isMonitoring={isMonitoring}
            settings={settings}
            soundEnabled={soundEnabled}
            notificationsEnabled={notificationsEnabled}
            notificationPermission={notificationPermission}
            isRelaxedCalibrated={isRelaxedCalibrated}
            tenseCalibrationCount={tenseCalibrationCount}
            onStart={startMonitoring}
            onStop={stopMonitoring}
            onCalibrateRelaxed={calibrateRelaxedFace}
            onCalibrateTense={calibrateTenseFace}
            onSettingsChange={setSettings}
            onSoundChange={setSoundEnabled}
            onNotificationsChange={toggleNotifications}
          />
        </aside>
      </div>
    </main>
  );
}
