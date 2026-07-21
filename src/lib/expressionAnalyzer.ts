import type { AnalyzerSettings, ExpressionMetrics } from '../types/expression';

type Point = {
  x: number;
  y: number;
};

type RawFeatures = {
  browGap: number;
  mouthCornerDelta: number;
  foreheadLineIntensity: number;
  faceLineIntensity: number;
};

const neutralMetrics: ExpressionMetrics = {
  browPinch: 0,
  mouthDownturn: 0,
  foreheadLineIntensity: 0,
  faceLineIntensity: 0,
  tensionScore: 0,
};

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function average(values: number[]): number {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function scoreAgainstTenseSamples(
  current: number,
  relaxed: number,
  tenseValues: number[],
  fallbackRange: number,
): number {
  if (tenseValues.length === 0) {
    return clamp01((current - relaxed) / fallbackRange);
  }

  return Math.max(...tenseValues.map((tense) => scoreBetween(current, relaxed, tense, fallbackRange)));
}

function scoreBetween(current: number, relaxed: number, tense: number, fallbackRange: number): number {
  const range = tense - relaxed;

  if (Math.abs(range) < 0.01) {
    return clamp01((current - relaxed) / fallbackRange);
  }

  return clamp01((current - relaxed) / range);
}

function smoothMetrics(frames: ExpressionMetrics[]): ExpressionMetrics {
  return {
    browPinch: average(frames.map((frame) => frame.browPinch)),
    mouthDownturn: average(frames.map((frame) => frame.mouthDownturn)),
    foreheadLineIntensity: average(frames.map((frame) => frame.foreheadLineIntensity)),
    faceLineIntensity: average(frames.map((frame) => frame.faceLineIntensity)),
    tensionScore: average(frames.map((frame) => frame.tensionScore)),
  };
}

export class FaceExpressionAnalyzer {
  private readonly frames: ExpressionMetrics[] = [];
  private readonly maxFrames = 18;
  private canvas = document.createElement('canvas');
  private context = this.canvas.getContext('2d', { willReadFrequently: true });
  private relaxedBaseline: RawFeatures | null = null;
  private tenseBaselines: RawFeatures[] = [];

  analyze(
    landmarks: Point[] | undefined,
    video: HTMLVideoElement,
    settings: Pick<AnalyzerSettings, 'sensitivity' | 'focusSignals'>,
  ): ExpressionMetrics {
    if (!landmarks?.length || !this.context) {
      this.frames.length = 0;
      return neutralMetrics;
    }

    const raw = this.getRawFeatures(landmarks, video);
    const relaxed = this.relaxedBaseline;
    const tenseSamples = this.tenseBaselines;
    const browPinch = relaxed && tenseSamples.length > 0
      ? scoreAgainstTenseSamples(
          raw.browGap,
          relaxed.browGap,
          tenseSamples.map((tense) => tense.browGap),
          -0.035,
        )
      : relaxed
      ? clamp01((relaxed.browGap - raw.browGap) / 0.035)
      : clamp01((0.24 - raw.browGap) / 0.06);
    const mouthDownturn = relaxed && tenseSamples.length > 0
      ? scoreAgainstTenseSamples(
          raw.mouthCornerDelta,
          relaxed.mouthCornerDelta,
          tenseSamples.map((tense) => tense.mouthCornerDelta),
          0.07,
        )
      : relaxed
      ? clamp01((raw.mouthCornerDelta - relaxed.mouthCornerDelta) / 0.07)
      : clamp01((raw.mouthCornerDelta - 0.025) / 0.09);
    const foreheadLineIntensity = relaxed && tenseSamples.length > 0
      ? scoreAgainstTenseSamples(
          raw.foreheadLineIntensity,
          relaxed.foreheadLineIntensity,
          tenseSamples.map((tense) => tense.foreheadLineIntensity),
          0.45,
        )
      : relaxed
      ? clamp01((raw.foreheadLineIntensity - relaxed.foreheadLineIntensity) / 0.45)
      : raw.foreheadLineIntensity;
    const faceLineIntensity = relaxed && tenseSamples.length > 0
      ? scoreAgainstTenseSamples(
          raw.faceLineIntensity,
          relaxed.faceLineIntensity,
          tenseSamples.map((tense) => tense.faceLineIntensity),
          0.45,
        )
      : relaxed
      ? clamp01((raw.faceLineIntensity - relaxed.faceLineIntensity) / 0.45)
      : raw.faceLineIntensity;
    const scores = {
      browPinch,
      mouthDownturn,
      foreheadLineIntensity,
      faceLineIntensity,
    };
    const activeSignals =
      settings.focusSignals.length > 0 ? settings.focusSignals : (Object.keys(scores) as Array<keyof typeof scores>);
    const rawScore = average(activeSignals.map((signal) => scores[signal]));
    const sensitivityBoost = 0.75 + settings.sensitivity * 0.5;
    const metrics = {
      browPinch,
      mouthDownturn,
      foreheadLineIntensity,
      faceLineIntensity,
      tensionScore: clamp01(rawScore * sensitivityBoost),
    };

    this.frames.push(metrics);
    if (this.frames.length > this.maxFrames) {
      this.frames.shift();
    }

    return smoothMetrics(this.frames);
  }

  reset(): void {
    this.frames.length = 0;
  }

  calibrateRelaxedFace(landmarks: Point[], video: HTMLVideoElement): void {
    this.relaxedBaseline = this.getRawFeatures(landmarks, video);
    this.reset();
  }

  calibrateTenseFace(landmarks: Point[], video: HTMLVideoElement): void {
    this.tenseBaselines.push(this.getRawFeatures(landmarks, video));
    this.reset();
  }

  hasRelaxedCalibration(): boolean {
    return this.relaxedBaseline !== null;
  }

  hasTenseCalibration(): boolean {
    return this.tenseBaselines.length > 0;
  }

  getTenseCalibrationCount(): number {
    return this.tenseBaselines.length;
  }

  private getRawFeatures(landmarks: Point[], video: HTMLVideoElement): RawFeatures {
    const faceWidth = Math.max(0.001, distance(landmarks[234], landmarks[454]));
    const browGap = distance(landmarks[55], landmarks[285]) / faceWidth;
    const mouthCenterY = (landmarks[13].y + landmarks[14].y) / 2;
    const cornerY = (landmarks[61].y + landmarks[291].y) / 2;

    return {
      browGap,
      mouthCornerDelta: (cornerY - mouthCenterY) / faceWidth,
      foreheadLineIntensity: this.measureForeheadLineIntensity(video, landmarks, faceWidth),
      faceLineIntensity: this.measureFaceLineIntensity(video, landmarks, faceWidth),
    };
  }

  private measureForeheadLineIntensity(
    video: HTMLVideoElement,
    landmarks: Point[],
    faceWidth: number,
  ): number {
    if (!this.context || video.videoWidth === 0 || video.videoHeight === 0) {
      return 0;
    }

    const glabellaX = ((landmarks[55].x + landmarks[285].x) / 2) * video.videoWidth;
    const browY = ((landmarks[55].y + landmarks[285].y) / 2) * video.videoHeight;
    const cropWidth = Math.max(24, faceWidth * video.videoWidth * 0.42);
    const cropHeight = Math.max(18, cropWidth * 0.46);
    const sourceX = Math.max(0, glabellaX - cropWidth / 2);
    const sourceY = Math.max(0, browY - cropHeight * 0.85);
    const width = Math.min(cropWidth, video.videoWidth - sourceX);
    const height = Math.min(cropHeight, video.videoHeight - sourceY);

    return this.measureGradient(video, sourceX, sourceY, width, height, 48, 28);
  }

  private measureFaceLineIntensity(
    video: HTMLVideoElement,
    landmarks: Point[],
    faceWidth: number,
  ): number {
    if (!this.context || video.videoWidth === 0 || video.videoHeight === 0) {
      return 0;
    }

    const centerX = landmarks[1].x * video.videoWidth;
    const centerY = ((landmarks[2].y + landmarks[152].y) / 2) * video.videoHeight;
    const cropWidth = Math.max(36, faceWidth * video.videoWidth * 0.9);
    const cropHeight = Math.max(36, cropWidth * 0.55);
    const sourceX = Math.max(0, centerX - cropWidth / 2);
    const sourceY = Math.max(0, centerY - cropHeight * 0.25);
    const width = Math.min(cropWidth, video.videoWidth - sourceX);
    const height = Math.min(cropHeight, video.videoHeight - sourceY);

    return this.measureGradient(video, sourceX, sourceY, width, height, 56, 36);
  }

  private measureGradient(
    video: HTMLVideoElement,
    sourceX: number,
    sourceY: number,
    width: number,
    height: number,
    targetWidth: number,
    targetHeight: number,
  ): number {
    if (!this.context || width < 8 || height < 8) {
      return 0;
    }

    this.canvas.width = targetWidth;
    this.canvas.height = targetHeight;
    this.context.drawImage(video, sourceX, sourceY, width, height, 0, 0, targetWidth, targetHeight);
    const pixels = this.context.getImageData(0, 0, targetWidth, targetHeight).data;
    let totalGradient = 0;
    let samples = 0;

    for (let y = 1; y < targetHeight - 1; y += 1) {
      for (let x = 1; x < targetWidth - 1; x += 1) {
        const index = (y * targetWidth + x) * 4;
        const left = (y * targetWidth + x - 1) * 4;
        const right = (y * targetWidth + x + 1) * 4;
        const up = ((y - 1) * targetWidth + x) * 4;
        const down = ((y + 1) * targetWidth + x) * 4;
        const grayX =
          Math.abs(pixels[right] - pixels[left]) +
          Math.abs(pixels[right + 1] - pixels[left + 1]) +
          Math.abs(pixels[right + 2] - pixels[left + 2]);
        const grayY =
          Math.abs(pixels[down] - pixels[up]) +
          Math.abs(pixels[down + 1] - pixels[up + 1]) +
          Math.abs(pixels[down + 2] - pixels[up + 2]);

        totalGradient += grayX * 0.55 + grayY * 0.45 + pixels[index] * 0;
        samples += 1;
      }
    }

    return clamp01((totalGradient / Math.max(1, samples) - 22) / 44);
  }
}
