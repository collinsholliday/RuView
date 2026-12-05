/**
 * AFTERLIGHT — session state store.
 *
 * Single source of truth for the vertical slice. Kept dependency-free (no
 * Zustand/Redux) so the project builds with React + PlayCanvas only. UI
 * components subscribe via `useStore` (defined in App) or by calling
 * `store.subscribe` directly.
 *
 * All dialogue/companion state is local and session-only: nothing is sent to
 * any model or external service. See src/ai/placeholder.ts for the future AI
 * integration seam.
 */

export type CameraMode = 'first' | 'third';
export type QualityPreset = 'mobile' | 'desktop' | 'auto';

export interface DialogueFlag {
  [key: string]: boolean | number | string;
}

export interface JournalEntry {
  id: string;
  title: string;
  body: string;
  discoveredAt: number;
}

export interface CaptureInfo {
  available: boolean;          // device can render 3840x2160
  enabled: boolean;            // user opted into 4K capture
  reason?: string;             // honest explanation when unavailable
  bestWidth: number;           // best supported width
  bestHeight: number;
}

export interface Settings {
  fov: number;
  sensitivity: number;
  invertY: boolean;
  sfx: number;
  music: number;
  cameraSway: boolean;
}

export interface AfterlightState {
  // Camera / input
  cameraMode: CameraMode;
  setCameraMode: (m: CameraMode) => void;

  // Quality / performance
  quality: QualityPreset;
  setQuality: (p: QualityPreset) => void;
  renderScale: number;          // 0.25 .. 2 (applied to canvas backbuffer)
  setRenderScale: (s: number) => void;
  fps: number;
  setFps: (f: number) => void;

  // 4K capture gating
  capture: CaptureInfo;
  setCapture: (info: Partial<CaptureInfo>) => void;

  // Dialogue / companion
  flags: DialogueFlag;
  setFlag: (key: string, value: boolean | number | string) => void;
  getFlag: (key: string) => unknown;
  dialogueNode: string | null;
  setDialogueNode: (id: string | null) => void;
  dialogueHistory: string[];    // node ids visited this session
  addDialogueHistory: (id: string) => void;

  // Journal
  journal: JournalEntry[];
  addJournal: (entry: Omit<JournalEntry, 'discoveredAt'>) => void;
  hasJournal: (id: string) => boolean;

  // Settings
  settings: Settings;
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;

  // Pause
  paused: boolean;
  setPaused: (p: boolean) => void;
  showJournal: boolean;
  setShowJournal: (v: boolean) => void;

  // LOD / distance bias from quality preset
  lodBias: number;
  setLodBias: (v: number) => void;
}

type Listener = () => void;

export const createStore = (
  initial: Partial<AfterlightState> = {},
): AfterlightState & { subscribe: (fn: Listener) => () => void } => {
  const listeners = new Set<Listener>();

  const state: AfterlightState = {
    cameraMode: 'third',
    setCameraMode: (m) => { s.cameraMode = m; notify(); },
    quality: 'auto',
    setQuality: (p) => { s.quality = p; s.lodBias = p === 'mobile' ? 1.5 : p === 'desktop' ? 0.6 : 1.0; notify(); },
    renderScale: 1,
    setRenderScale: (v) => { s.renderScale = Math.max(0.25, Math.min(2, v)); notify(); },
    fps: 60,
    setFps: (v) => { s.fps = v; notify(); },
    capture: {
      available: false,
      enabled: false,
      bestWidth: 1920,
      bestHeight: 1080,
      reason: undefined,
    },
    setCapture: (info) => { Object.assign(s.capture, info); notify(); },
    flags: {},
    setFlag: (k, v) => { s.flags[k] = v; notify(); },
    getFlag: (k) => s.flags[k],
    dialogueNode: null,
    setDialogueNode: (id) => { s.dialogueNode = id; if (id) s.addDialogueHistory(id); notify(); },
    dialogueHistory: [],
    addDialogueHistory: (id) => { if (!s.dialogueHistory.includes(id)) s.dialogueHistory.push(id); notify(); },
    journal: [],
    addJournal: (entry) => { s.journal.push({ ...entry, discoveredAt: Date.now() }); notify(); },
    hasJournal: (id) => !!s.journal.find((e) => e.id === id),
    settings: { fov: 75, sensitivity: 1.2, invertY: false, sfx: 0.8, music: 0.5, cameraSway: true },
    setSetting: (k, v) => { s.settings[k] = v; notify(); },
    paused: false,
    setPaused: (p) => { s.paused = p; notify(); },
    showJournal: false,
    setShowJournal: (v) => { s.showJournal = v; notify(); },
    lodBias: 1.0,
    setLodBias: (v) => { s.lodBias = v; notify(); },
    ...initial,
  } as AfterlightState;

  const s = state;
  const notify = () => listeners.forEach((l) => l());

  const subscribe = (fn: Listener) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  };

  // Attach subscribe so React components can hook in without re-exporting.
  const storeObj = state as AfterlightState & {
    subscribe: (fn: Listener) => () => void;
  };
  storeObj.subscribe = subscribe;
  return storeObj;
};
