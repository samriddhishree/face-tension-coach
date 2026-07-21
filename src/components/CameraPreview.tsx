import { Camera, CameraOff } from 'lucide-react';
import { forwardRef } from 'react';

interface CameraPreviewProps {
  isMonitoring: boolean;
  error: string | null;
}

const CameraPreview = forwardRef<HTMLVideoElement, CameraPreviewProps>(
  ({ isMonitoring, error }, videoRef) => {
    return (
      <section className="preview-shell" aria-label="Camera preview">
        <video ref={videoRef} className="camera-preview" autoPlay playsInline muted />
        {!isMonitoring && (
          <div className="preview-placeholder">
            <Camera size={42} aria-hidden="true" />
            <span>Camera idle</span>
          </div>
        )}
        {error && (
          <div className="preview-error">
            <CameraOff size={22} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </section>
    );
  },
);

CameraPreview.displayName = 'CameraPreview';

export default CameraPreview;
