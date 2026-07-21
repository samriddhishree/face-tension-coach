import type { ExpressionMetrics, FaceStatus } from '../types/expression';

interface StatusPanelProps {
  status: FaceStatus;
  metrics: ExpressionMetrics;
  isLoading: boolean;
}

const percent = (value: number) => `${Math.round(value * 100)}%`;

export default function StatusPanel({ status, metrics, isLoading }: StatusPanelProps) {
  return (
    <section className="status-panel" aria-label="Live status">
      <div>
        <span className="eyebrow">Live status</span>
        <strong className={`status-pill status-${status.replaceAll(' ', '-')}`}>
          {isLoading ? 'loading model' : status}
        </strong>
      </div>
      <div className="score-readout">
        <span>Selected score</span>
        <strong>{percent(metrics.tensionScore)}</strong>
      </div>
      <meter min="0" max="1" low={0.38} high={0.62} optimum={0.1} value={metrics.tensionScore} />
      <dl className="metric-grid">
        <div>
          <dt>Brow pinch</dt>
          <dd>{percent(metrics.browPinch)}</dd>
        </div>
        <div>
          <dt>Forehead lines</dt>
          <dd>{percent(metrics.foreheadLineIntensity)}</dd>
        </div>
        <div>
          <dt>Face lines</dt>
          <dd>{percent(metrics.faceLineIntensity)}</dd>
        </div>
        <div>
          <dt>Mouth</dt>
          <dd>{percent(metrics.mouthDownturn)}</dd>
        </div>
      </dl>
    </section>
  );
}
