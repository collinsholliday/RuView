/**
 * AFTERLIGHT — AI integration placeholder.
 *
 * The companion in this vertical slice is driven by a LOCAL, authored
 * dialogue/state system (see src/playcanvas/dialogue.ts). It is NOT connected
 * to a live AI model, and nothing here pretends otherwise.
 *
 * This file defines a clean, dependency-free integration seam so a free or
 * low-cost local model (e.g. a WebLLM / transformers.js model bundled with the
 * app, or an on-device inference worker) can be wired in later. No API keys,
 * no paid API calls, no network dependence are required or assumed.
 */

export type CompanionMessage = {
  role: 'companion' | 'player';
  text: string;
  timestamp: number;
};

export interface CompanionAIAdapter {
  /** Human-readable name of the backend (e.g. "local-authored", "webllm"). */
  readonly name: string;
  /** Whether this backend is actually wired and able to respond. */
  readonly available: boolean;
  /**
   * Produce a companion reply given the player's last line and current
   * dialogue flags. Returns null when the adapter defers to authored dialogue.
   */
  generateReply?: (
    playerText: string,
    flags: Record<string, unknown>,
    history: CompanionMessage[],
  ) => Promise<string | null>;
}

/**
 * No-op adapter: always defers to the local authored dialogue system.
 * This is the active backend for the first vertical slice.
 */
export const LOCAL_AUTHORED_ADAPTER: CompanionAIAdapter = {
  name: 'local-authored',
  available: true,
  generateReply: async () => null,
};

/**
 * Placeholder for a future free/low-cost local model. Not implemented —
 * importing this will NOT make network calls or require keys. It exists to
 * document where an adapter would plug in.
 */
export class UnimplementedLocalModelAdapter implements CompanionAIAdapter {
  readonly name = 'unimplemented-local-model';
  readonly available = false;
  async generateReply(): Promise<string | null> {
    return null;
  }
}

/**
 * Current active adapter. Swap in a real local-model adapter here when one is
 * integrated. Never hardcode API keys; fetch configuration from the app bundle
 * or user consent, never from a paid endpoint by default.
 */
export const activeCompanionAI: CompanionAIAdapter = LOCAL_AUTHORED_ADAPTER;
