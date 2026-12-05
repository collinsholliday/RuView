/**
 * AFTERLIGHT — 4K capture banner. Honestly gated to device capability.
 */

type CaptureBannerProps = {
  available: boolean;
  enabled: boolean;
  reason?: string;
  onCapture: () => void;
  canCapture: boolean;
};

export const CaptureBanner = ({
  available,
  enabled,
  reason,
  onCapture,
  canCapture,
}: CaptureBannerProps) => {
  return (
    <div className={`al-capture-banner ${available ? 'on' : 'off'} ${enabled ? 'show' : ''}`}>
      <span
        className={`al-chip ${available ? 'ok' : 'bad'}`}
        style={{ padding: '4px 10px', fontSize: 11.5 }}
      >
        {available ? '4K capture available' : '4K capture not available'}
      </span>
      <span style={{ fontSize: 12, color: available ? '#bef0e8' : '#fca5a5' }}>
        {available ? '3840×2160 capture ready' : (reason ?? 'unsupported on this device')}
      </span>
      {canCapture && (
        <button
          className="al-btn primary"
          style={{ padding: '6px 12px', fontSize: 12 }}
          onClick={onCapture}
        >
          Download 4K screenshot
        </button>
      )}
      {enabled && available && !canCapture && (
        <span style={{ fontSize: 11.5, color: '#bef0e8', marginLeft: 8 }}>
          rendering…
        </span>
      )}
    </div>
  );
};
