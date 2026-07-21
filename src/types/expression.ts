export type FaceStatus = 'neutral' | 'possible frown' | 'sustained frown' | 'no face';

export interface ExpressionMetrics {
  browPinch: number;
  mouthDownturn: number;
  foreheadLineIntensity: number;
  faceLineIntensity: number;
  tensionScore: number;
}

export type FocusSignal =
  | 'browPinch'
  | 'mouthDownturn'
  | 'foreheadLineIntensity'
  | 'faceLineIntensity';

export interface AnalyzerSettings {
  sensitivity: number;
  durationThresholdMs: number;
  cooldownMs: number;
  focusSignals: FocusSignal[];
}

export interface AlertEvent {
  score: number;
  timestamp: number;
}
