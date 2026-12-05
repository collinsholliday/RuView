/**
 * AFTERLIGHT — local authored dialogue / state system.
 *
 * The companion is a scripted character. All dialogue, flags, and memory are
 * local to this session. Nothing is sent to any model or external service.
 * Flags set here are the same flags read by the UI and can later be read by a
 * local-model adapter (see src/ai/placeholder.ts).
 */

export type DialogueChoice = {
  id: string;
  label: string;
  next: string;
  /** Flags to set when this choice is taken. */
  set?: Record<string, boolean | number | string>;
  /** Only show this choice when all these flags are truthy. */
  require?: Record<string, unknown>;
};

export type DialogueNode = {
  id: string;
  speaker: 'companion';
  text: string;
  choices?: DialogueChoice[];
  /** Side effects when entering this node. */
  onEnter?: (flags: Record<string, unknown>) => void;
};

export const FLAGS = {
  MET: 'metCompanion',
  ASKED_ID: 'askedIdentity',
  ASKED_PLACE: 'askedPlace',
  PROMISED: 'promisedReturn',
  MONOLITH: 'monolithSeen',
  JOURNAL_OPENED: 'journalOpened',
} as const;

const setFlag = (flags: Record<string, unknown>, k: string, v: boolean | number | string) => {
  flags[k] = v;
};

export const DIALOGUE: Record<string, DialogueNode> = {
  start: {
    id: 'start',
    speaker: 'companion',
    text: 'You are awake. The valley is cold, and the river remembers names it will not speak.',
    choices: [
      { id: 'c1', label: 'Who are you?', next: 'identity', set: { [FLAGS.ASKED_ID]: true } },
      { id: 'c2', label: 'What is this place?', next: 'place', set: { [FLAGS.ASKED_PLACE]: true } },
      { id: 'c3', label: 'I need to keep moving.', next: 'bye' },
    ],
    onEnter: (flags) => {
      if (!flags[FLAGS.MET]) {
        setFlag(flags, FLAGS.MET, true);
      }
    },
  },
  identity: {
    id: 'identity',
    speaker: 'companion',
    text: 'I am a guardian of the monoliths. I have waited here longer than the stars have been bright.',
    choices: [
      { id: 'c4', label: 'Why wait?', next: 'wait' },
      { id: 'c5', label: 'Tell me about the monoliths.', next: 'monolith' },
      { id: 'c6', label: 'Back.', next: 'start' },
    ],
  },
  wait: {
    id: 'wait',
    speaker: 'companion',
    text: 'Because something is coming back. And when it does, someone should remember the valley.',
    choices: [
      { id: 'c7', label: 'I will remember.', next: 'promise', set: { [FLAGS.PROMISED]: true } },
      { id: 'c8', label: 'Back.', next: 'start' },
    ],
  },
  promise: {
    id: 'promise',
    speaker: 'companion',
    text: 'Then you are marked. The river will know your choice.',
    choices: [
      { id: 'c9', label: 'Back.', next: 'start' },
    ],
    onEnter: (flags) => {
      setFlag(flags, FLAGS.PROMISED, true);
    },
  },
  place: {
    id: 'place',
    speaker: 'companion',
    text: 'An old world. Obsidian and memory. The teal river is the only thing here that still flows.',
    choices: [
      { id: 'c10', label: 'Are the monoliths alive?', next: 'monolith' },
      { id: 'c11', label: 'Back.', next: 'start' },
    ],
  },
  monolith: {
    id: 'monolith',
    speaker: 'companion',
    text: 'They are waypoints left by a people who did not stay. Touch one and you hear a pulse older than stone.',
    choices: [
      { id: 'c12', label: 'I will find one.', next: 'monolith-pledge', set: { [FLAGS.MONOLITH]: true } },
      { id: 'c13', label: 'Back.', next: 'start' },
    ],
  },
  'monolith-pledge': {
    id: 'monolith-pledge',
    speaker: 'companion',
    text: 'Go. When you stand before it, I will be listening.',
    choices: [
      { id: 'c14', label: 'Back.', next: 'start' },
    ],
    onEnter: (flags) => {
      setFlag(flags, FLAGS.MONOLITH, true);
    },
  },
  bye: {
    id: 'bye',
    speaker: 'companion',
    text: 'Walk carefully. The obsidian cuts both ways.',
    choices: [
      { id: 'c15', label: 'Talk again.', next: 'start' },
    ],
  },
};

export const START_NODE = 'start';

/** Journal entries awarded for discoveries (keyed by dialogue flag). */
export const JOURNAL_AWARDS: Record<string, { id: string; title: string; body: string }> = {
  [FLAGS.MET]: {
    id: 'met-companion',
    title: 'The Companion',
    body: 'A luminous guardian waits by the teal river. It claims to guard the monoliths.',
  },
  [FLAGS.PROMISED]: {
    id: 'promise-keeper',
    title: 'A Promise Made',
    body: 'I told the companion I would remember the valley. It said I am marked.',
  },
  [FLAGS.MONOLITH]: {
    id: 'monolith-seen',
    title: 'The Monoliths',
    body: 'Distant waypoints of an unknown people. One pulse is older than stone.',
  },
};
