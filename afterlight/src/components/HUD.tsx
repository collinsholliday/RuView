/**
 * AFTERLIGHT — heads-up display.
 */

import { useStore } from '../state/useStore';
import type { QualityPreset } from '../state/store';

type HUDProps = {
  deviceType: string;
  cameraMode: string;
  quality: string;
  renderScale: number;
  fps: number;
  onToggleCamera: () => void;
  onQuality: (p: QualityPreset) => void;
  onRenderScale: (s: number) => void;
  onTogglePause: () => void;
  onOpenJournal: () => void;
  interactNear: boolean;
};

export const HUD = ({
  deviceType,
  cameraMode,
  quality,
  renderScale,
  fps,
  onToggleCamera,
  onQuality,
  onRenderScale,
  onTogglePause,
  onOpenJournal,
  interactNear,
}: HUDProps) => {
  const preset = quality === 'auto' ? 'auto (adaptive)' : quality;

  return (
    <div id="al-ui">
      <div className="al-topbar">
        <button className="al-btn" onClick={onToggleCamera}>
          Camera: {cameraMode === 'first' ? 'First-person' : 'Third-person'}
          <span className="al-hint">(C)</span>
        </button>
        <button className="al-btn" onClick={onTogglePause}>
          {useStore((s) => s.paused) ? 'Resume' : 'Pause'}
          <span className="al-hint">(Esc)</span>
        </button>
        <button className="al-btn" onClick={onOpenJournal}>
          Journal
          <span className="al-hint">(J)</span>
        </button>
        <div className="al-chip">
          {deviceType === 'webgpu' ? 'WebGPU' : 'WebGL2'}
          {' · '}
          {preset}
        </div>
        <div className="al-chip">
          {Math.round(renderScale * 100)}% render
          <span className="al-hint">· {fps} fps</span>
        </div>
      </div>

      <div className="al-hud">
        <div className="corner top-left">
          <div className="panel">
            <div style={{ fontWeight: 800, color: '#60e6c8', letterSpacing: '1px', fontSize: '11px', textTransform: 'uppercase', marginBottom: 6 }}>
              AFTERLIGHT
            </div>
            <div>WASD / joystick — move</div>
            <div>Drag / pointer lock — look</div>
            <div>E — speak to companion</div>
            <div>J — discovery journal</div>
            <div>C — switch camera</div>
            <div className="dim">4K capture only when supported — see banner above</div>
          </div>
        </div>
        <div className="corner top-right" style={{ alignItems: 'flex-end' }}>
          <div className="panel">
            <div style={{ fontWeight: 700, color: '#bfe3ff', marginBottom: 6 }}>Quality</div>
            <button
              className="al-btn"
              style={{ width: '100%', marginBottom: 6 }}
              onClick={() => onQuality('mobile')}
            >
              Mobile
            </button>
            <button
              className="al-btn"
              style={{ width: '100%', marginBottom: 6 }}
              onClick={() => onQuality('desktop')}
            >
              Desktop
            </button>
            <button
              className="al-btn"
              style={{ width: '100%' }}
              onClick={() => onQuality('auto')}
            >
              Auto (adaptive)
            </button>
            <div style={{ marginTop: 8, fontSize: '11.5px', color: 'rgba(255,255,255,0.6)' }}>
              Render scale:{' '}
              <button
                className="al-btn"
                style={{ padding: '2px 8px', fontSize: '11px', marginLeft: 6 }}
                onClick={() => onRenderScale(Math.max(0.25, renderScale - 0.25))}
              >
                −
              </button>
              {Math.round(renderScale * 100)}%
              <button
                className="al-btn"
                style={{ padding: '2px 8px', fontSize: '11px', marginLeft: 6 }}
                onClick={() => onRenderScale(Math.min(2, renderScale + 0.25))}
              >
                +
              </button>
            </div>
          </div>
        </div>
      </div>

      {interactNear && (
        <div className="al-interact">
          <div>Mysterious companion</div>
          <kbd>E</kbd> Speak
        </div>
      )}
    </div>
  );
};
