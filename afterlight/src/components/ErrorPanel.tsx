/**
 * AFTERLIGHT — error panel (rendered if the 3D engine fails to start).
 */

type ErrorPanelProps = {
  error: Error;
  onRetry: () => void;
};

export const ErrorPanel = ({ error, onRetry }: ErrorPanelProps) => {
  return (
    <div className="al-error show">
      <h2>AFTERLIGHT — 3D scene unavailable</h2>
      <p>
        {error.message}
        <br />
        <br />
        The prototype requires WebGPU or WebGL2. If your device supports neither,
        the scene cannot render. Remote Poly Haven assets may also be blocked by
        network/CORS; the world is designed to fall back to procedural materials.
      </p>
      <button className="al-btn primary" onClick={onRetry}>
        Retry
      </button>
    </div>
  );
};
