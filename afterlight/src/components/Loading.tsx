/**
 * AFTERLIGHT — loading overlay.
 */

export const Loading = () => {
  return (
    <div className="al-loading">
      <div className="spinner"></div>
      <div className="msg">Entering the valley…</div>
      <div className="sub">Loading Poly Haven assets (with procedural fallback)</div>
    </div>
  );
};
