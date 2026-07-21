import { X } from 'lucide-react';
import type { AlertEvent } from '../types/expression';

interface AlertBannerProps {
  alert: AlertEvent | null;
  onDismiss: () => void;
}

export default function AlertBanner({ alert, onDismiss }: AlertBannerProps) {
  if (!alert) {
    return null;
  }

  return (
    <div className="alert-banner" role="alert">
      <div>
        <strong>Facial tension detected</strong>
        <span>Relax your brow, soften your eyes, and unclench your jaw.</span>
      </div>
      <button type="button" onClick={onDismiss} aria-label="Dismiss alert">
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
