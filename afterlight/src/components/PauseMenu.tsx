/**
 * AFTERLIGHT — pause menu.
 */

type PauseMenuProps = {
  onResume: () => void;
};

export const PauseMenu = ({ onResume }: PauseMenuProps) => {
  return (
    <div className="al-modal">
      <div className="card">
        <h2>Paused</h2>
        <p>The valley waits. Your position and the companion&rsquo;s memory are kept for this session.</p>
        <button className="al-btn primary" style={{ width: '100%' }} onClick={onResume}>
          Resume
        </button>
        <div style={{ marginTop: 14, fontSize: 12.5, color: 'rgba(255,255,255,0.6)' }}>
          Camera: WASD + look · E speak · J journal · C switch first/third person
        </div>
      </div>
    </div>
  );
};
