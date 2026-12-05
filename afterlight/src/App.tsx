/**
 * AFTERLIGHT — React shell.
 *
 * Mounts the PlayCanvas canvas full-screen and renders all UI overlays on top.
 * The 3D engine owns the scene; React owns HUD, dialogue, journal, pause and
 * settings. Session state lives in src/state/store.ts.
 */

import { useEffect, useRef, useCallback, useState } from 'react';
import { createAfterlightApp } from './playcanvas/core';
import type { AfterlightApp, DeviceInfo } from './playcanvas/core';
import { store, useStore } from './state/useStore';
import {
  DIALOGUE,
  START_NODE,
  JOURNAL_AWARDS,
  type DialogueNode,
} from './playcanvas/dialogue';
import { HUD } from './components/HUD';
import { DialoguePanel } from './components/DialoguePanel';
import { Journal } from './components/Journal';
import { PauseMenu } from './components/PauseMenu';
import { CaptureBanner } from './components/CaptureBanner';
import { Credits } from './components/Credits';
import { TouchControls } from './components/TouchControls';
import { Loading } from './components/Loading';
import { ErrorPanel } from './components/ErrorPanel';
import './index.css';

const flagToEntry: Record<string, { id: string; title: string; body: string }> = {
  metCompanion: JOURNAL_AWARDS.metCompanion,
  promisedReturn: JOURNAL_AWARDS.promisedReturn,
  monolithSeen: JOURNAL_AWARDS.monolithSeen,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const appRef = useRef<AfterlightApp | null>(null);
  const rafRef = useRef<number>(0);
  const errorRef = useRef<Error | null>(null);
  const [interactNear, setInteractNear] = useState(false);
  const [loading, setLoading] = useState(true);

  const cameraMode = useStore((s) => s.cameraMode);
  const quality = useStore((s) => s.quality);
  const capture = useStore((s) => s.capture);
  const paused = useStore((s) => s.paused);
  const showJournal = useStore((s) => s.showJournal);
  const dialogueNode = useStore((s) => s.dialogueNode);
  const dialogueHistory = useStore((s) => s.dialogueHistory);
  const flags = useStore((s) => s.flags);
  const journal = useStore((s) => s.journal);
  const renderScale = useStore((s) => s.renderScale);
  const fps = useStore((s) => s.fps);

  // Award journal entries for newly-set dialogue flags.
  const awardByFlags = useCallback(() => {
    Object.entries(flagToEntry).forEach(([flagKey, entry]) => {
      if (flags[flagKey] && !store.hasJournal(entry.id)) {
        store.addJournal(entry);
      }
    });
  }, [flags]);

  // Init PlayCanvas app
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let started = false;
    (async () => {
      setLoading(true);
      try {
        const instance = await createAfterlightApp(canvas);
        appRef.current = instance;
        await instance.ready;
        started = true;
        setLoading(false);
        store.setFps(60);
      } catch (e) {
        errorRef.current = e as Error;
        setLoading(false);
      }
    })();

    return () => {
      cancelAnimationFrame(rafRef.current);
      if (started) appRef.current?.destroy();
    };
  }, []);

  // Interact event (E key / proximity)
  useEffect(() => {
    const onInteract = () => {
      const instance = appRef.current;
      if (!instance || paused) return;
      const { near } = instance.getInteractState();
      if (near) {
        store.setDialogueNode(START_NODE);
        awardByFlags();
      }
    };
    window.addEventListener('al:interact', onInteract);
    return () => window.removeEventListener('al:interact', onInteract);
  }, [paused, awardByFlags]);

  // UI tick: fps + proximity + journal awards
  useEffect(() => {
    const instance = appRef.current;
    if (!instance) return;
    const tick = () => {
      store.setFps(instance.getFps());
      const { near } = instance.getInteractState();
      setInteractNear(near && !dialogueNode && !paused);
      awardByFlags();
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [awardByFlags, dialogueNode, paused]);

  const setCameraMode = useCallback(
    (m: 'first' | 'third') => {
      store.setCameraMode(m);
      appRef.current?.setCameraMode(m);
    },
    [],
  );

  const toggleCamera = useCallback(() => {
    const next = cameraMode === 'first' ? 'third' : 'first';
    setCameraMode(next);
  }, [cameraMode, setCameraMode]);

  const handleQuality = useCallback(
    (p: 'mobile' | 'desktop' | 'auto') => {
      store.setQuality(p);
      appRef.current?.setQuality(p);
    },
    [],
  );

  const handleRenderScale = useCallback((s: number) => {
    store.setRenderScale(s);
    appRef.current?.setRenderScale(s);
  }, []);

  const togglePause = useCallback(() => {
    const next = !paused;
    store.setPaused(next);
    appRef.current?.setPause(next);
  }, [paused]);

  const toggleJournal = useCallback(() => {
    store.setShowJournal(!showJournal);
  }, [showJournal]);

  const handleDialogueChoice = useCallback(
    (choiceId: string) => {
      const node = DIALOGUE[dialogueNode as string];
      if (!node || !node.choices) return;
      const choice = node.choices.find((c) => c.id === choiceId);
      if (!choice) return;
      if (choice.set) {
        Object.entries(choice.set).forEach(([k, v]) => store.setFlag(k, v));
      }
      awardByFlags();
      store.addDialogueHistory(choice.next);
      store.setDialogueNode(choice.next);
    },
    [dialogueNode, awardByFlags],
  );

  const closeDialogue = useCallback(() => store.setDialogueNode(null), []);

  const handleCapture = async () => {
    const instance = appRef.current;
    if (!instance) return;
    const info: DeviceInfo = instance.getDeviceInfo();
    if (!info.can4k) {
      store.setCapture({ enabled: false, reason: info.reason });
      return;
    }
    store.setCapture({ enabled: true });
    try {
      const blob = await instance.captureFrame();
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'afterlight-4k-capture.png';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } finally {
      store.setCapture({ enabled: false });
    }
  };

  if (errorRef.current) {
    return (
      <ErrorPanel error={errorRef.current} onRetry={() => window.location.reload()} />
    );
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <canvas
        ref={canvasRef}
        id="al-canvas"
        aria-label="AFTERLIGHT 3D scene"
        tabIndex={0}
      />
      {!loading ? (
        <>
          <HUD
            deviceType={appRef.current!.deviceType}
            cameraMode={cameraMode}
            quality={quality}
            renderScale={renderScale}
            fps={fps}
            onToggleCamera={toggleCamera}
            onQuality={handleQuality}
            onRenderScale={handleRenderScale}
            onTogglePause={togglePause}
            onOpenJournal={toggleJournal}
            interactNear={interactNear}
          />
          {(capture.available || capture.enabled) && (
            <CaptureBanner
              available={capture.available}
              enabled={capture.enabled}
              reason={capture.reason}
              onCapture={handleCapture}
              canCapture={capture.available && !capture.enabled}
            />
          )}
          {dialogueNode ? (
            <DialoguePanel
              node={DIALOGUE[dialogueNode] as DialogueNode}
              onChoice={handleDialogueChoice}
              onClose={closeDialogue}
              history={dialogueHistory}
            />
          ) : null}
          {showJournal ? (
            <Journal entries={journal} onClose={toggleJournal} />
          ) : null}
          {paused ? <PauseMenu onResume={togglePause} /> : null}
          <TouchControls
            onMove={(x, z) => appRef.current?.setMove(x, z)}
            onLook={(dx, dy) => appRef.current?.setLook(dx, dy)}
          />
          <Credits />
        </>
      ) : (
        <Loading />
      )}
    </div>
  );
}
