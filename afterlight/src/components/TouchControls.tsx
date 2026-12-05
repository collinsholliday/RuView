/**
 * AFTERLIGHT — touch controls (joystick + look region).
 */

import { useEffect, useRef, useCallback } from 'react';

type TouchControlsProps = {
  onMove?: (x: number, z: number) => void;
  onLook?: (dx: number, dy: number) => void;
};

export const TouchControls = ({
  onMove,
  onLook,
}: TouchControlsProps) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef<HTMLDivElement>(null);
  const lookRef = useRef<HTMLDivElement>(null);
  const active = useRef<{ [key: string]: { startX: number; startY: number; mode: 'move' | 'look' } }>({});

  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

  const updateStick = useCallback(
    (tx: number, ty: number) => {
      const base = baseRef.current;
      const stick = stickRef.current;
      if (!base || !stick) return;
      const rect = base.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const rx = clamp(tx - cx, -54, 54);
      const ry = clamp(ty - cy, -54, 54);
      stick.style.transform = `translate(${rx}px,${ry}px) translate(-50%,-50%)`;
      const radius = 54;
      const dx = rx / radius;
      // screen Y down; forward is negative Y in our convention
      const dz = -(ry / radius);
      if (onMove) onMove(dx, dz);
    },
    [onMove],
  );

  const handleStart = useCallback(
    (e: TouchEvent, mode: 'move' | 'look') => {
      for (const t of e.changedTouches) {
        active.current[t.identifier] = {
          startX: t.clientX,
          startY: t.clientY,
          mode,
        };
      }
    },
    [],
  );

  const handleMove = useCallback(
    (e: TouchEvent) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        const a = active.current[t.identifier];
        if (!a) continue;
        if (a.mode === 'move') {
          updateStick(t.clientX, t.clientY);
        } else if (a.mode === 'look' && onLook) {
          const dx = (t.clientX - a.startX) * 0.6;
          const dy = (t.clientY - a.startY) * 0.6;
          a.startX = t.clientX;
          a.startY = t.clientY;
          onLook(dx, dy);
        }
      }
    },
    [onLook, updateStick],
  );

  const handleEnd = useCallback(
    (e: TouchEvent) => {
      for (const t of e.changedTouches) {
        delete active.current[t.identifier];
      }
      // If no move touches remain, recenter stick.
      const hasMove = Object.values(active.current).some((a) => a.mode === 'move');
      if (!hasMove) {
        const stick = stickRef.current;
        if (stick) stick.style.transform = 'translate(-50%,-50%)';
        if (onMove) onMove(0, 0);
      }
    },
    [onMove],
  );

  useEffect(() => {
    const base = baseRef.current;
    const look = lookRef.current;
    if (!base || !look) return;
    base.addEventListener('touchstart', (e) => handleStart(e, 'move'), { passive: false });
    base.addEventListener('touchmove', handleMove, { passive: false });
    base.addEventListener('touchend', handleEnd);
    base.addEventListener('touchcancel', handleEnd);
    look.addEventListener('touchstart', (e) => handleStart(e, 'look'), { passive: false });
    look.addEventListener('touchmove', handleMove, { passive: false });
    look.addEventListener('touchend', handleEnd);
    look.addEventListener('touchcancel', handleEnd);
    return () => {
      base.removeEventListener('touchstart', (e) => handleStart(e, 'move'));
      base.removeEventListener('touchmove', handleMove);
      base.removeEventListener('touchend', handleEnd);
      base.removeEventListener('touchcancel', handleEnd);
      look.removeEventListener('touchstart', (e) => handleStart(e, 'look'));
      look.removeEventListener('touchmove', handleMove);
      look.removeEventListener('touchend', handleEnd);
      look.removeEventListener('touchcancel', handleEnd);
    };
  }, [handleStart, handleMove, handleEnd]);

  return (
    <>
      <div className="al-touch">
        <div className="al-touch-base" ref={baseRef}>
          <div className="al-touch-stick" ref={stickRef}></div>
        </div>
      </div>
      <div className="al-touch-look" ref={lookRef}>
        <div className="label">Look</div>
      </div>
    </>
  );
};
