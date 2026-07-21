import { Bell, BellOff, Pause, Play, ScanFace, Volume2, VolumeX } from 'lucide-react';
import type { AnalyzerSettings, FocusSignal } from '../types/expression';

const focusOptions: Array<{ id: FocusSignal; label: string }> = [
  { id: 'browPinch', label: 'Brow tense' },
  { id: 'mouthDownturn', label: 'Mouth' },
  { id: 'foreheadLineIntensity', label: 'Forehead lines' },
  { id: 'faceLineIntensity', label: 'Face lines' },
];

interface ControlsProps {
  isMonitoring: boolean;
  settings: AnalyzerSettings;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
  isRelaxedCalibrated: boolean;
  tenseCalibrationCount: number;
  onStart: () => void;
  onStop: () => void;
  onCalibrateRelaxed: () => void;
  onCalibrateTense: () => void;
  onSettingsChange: (settings: AnalyzerSettings) => void;
  onSoundChange: (enabled: boolean) => void;
  onNotificationsChange: (enabled: boolean) => void;
}

export default function Controls({
  isMonitoring,
  settings,
  soundEnabled,
  notificationsEnabled,
  notificationPermission,
  isRelaxedCalibrated,
  tenseCalibrationCount,
  onStart,
  onStop,
  onCalibrateRelaxed,
  onCalibrateTense,
  onSettingsChange,
  onSoundChange,
  onNotificationsChange,
}: ControlsProps) {
  function toggleFocusSignal(signal: FocusSignal) {
    const nextSignals = settings.focusSignals.includes(signal)
      ? settings.focusSignals.filter((value) => value !== signal)
      : [...settings.focusSignals, signal];

    onSettingsChange({
      ...settings,
      focusSignals: nextSignals.length > 0 ? nextSignals : [signal],
    });
  }

  return (
    <section className="controls-panel" aria-label="Monitoring controls">
      <div className="button-row">
        <button className="primary-button" type="button" onClick={onStart} disabled={isMonitoring}>
          <Play size={18} aria-hidden="true" />
          Start Monitoring
        </button>
        <button type="button" onClick={onStop} disabled={!isMonitoring}>
          <Pause size={18} aria-hidden="true" />
          Stop Monitoring
        </button>
      </div>

      <div className="button-row">
        <button type="button" onClick={onCalibrateRelaxed} disabled={!isMonitoring}>
          <ScanFace size={18} aria-hidden="true" />
          {isRelaxedCalibrated ? 'Recalibrate Relaxed' : 'Calibrate Relaxed'}
        </button>
        <button type="button" onClick={onCalibrateTense} disabled={!isMonitoring}>
          <ScanFace size={18} aria-hidden="true" />
          {tenseCalibrationCount > 0 ? `Add Tense (${tenseCalibrationCount})` : 'Add Tense'}
        </button>
      </div>

      <label>
        <span>Sensitivity</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={settings.sensitivity}
          onChange={(event) =>
            onSettingsChange({ ...settings, sensitivity: Number(event.currentTarget.value) })
          }
        />
        <strong>{Math.round(settings.sensitivity * 100)}%</strong>
      </label>

      <fieldset className="focus-fieldset">
        <legend>Focus signals</legend>
        <div className="focus-options">
          {focusOptions.map((option) => (
            <label className="checkbox-label" key={option.id}>
              <input
                type="checkbox"
                checked={settings.focusSignals.includes(option.id)}
                onChange={() => toggleFocusSignal(option.id)}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label>
        <span>Alert duration</span>
        <input
          type="number"
          min="0.5"
          max="10"
          step="0.5"
          value={settings.durationThresholdMs / 1000}
          onChange={(event) =>
            onSettingsChange({
              ...settings,
              durationThresholdMs: Number(event.currentTarget.value) * 1000,
            })
          }
        />
        <strong>sec</strong>
      </label>

      <label>
        <span>Cooldown</span>
        <input
          type="number"
          min="5"
          max="600"
          step="5"
          value={settings.cooldownMs / 1000}
          onChange={(event) =>
            onSettingsChange({ ...settings, cooldownMs: Number(event.currentTarget.value) * 1000 })
          }
        />
        <strong>sec</strong>
      </label>

      <div className="toggle-row">
        <button type="button" onClick={() => onSoundChange(!soundEnabled)} aria-pressed={soundEnabled}>
          {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          Sound
        </button>
        <button
          type="button"
          onClick={() => onNotificationsChange(!notificationsEnabled)}
          aria-pressed={notificationsEnabled}
        >
          {notificationsEnabled ? <Bell size={18} /> : <BellOff size={18} />}
          Notifications
        </button>
      </div>

      <p className="permission-note">Notification permission: {notificationPermission}</p>
    </section>
  );
}
