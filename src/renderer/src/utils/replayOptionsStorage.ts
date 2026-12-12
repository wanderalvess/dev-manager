import { DEFAULT_REPLAY_OPTIONS, sanitizeReplayOptions, type EvidenceReplayOptions } from '../../../shared/evidenceReplayOptions';

const STORAGE_KEY = 'evidence.replayOptions';

/** Ajustes de cliques/reexecução salvos neste computador (localStorage). */
export function loadReplayOptions(): EvidenceReplayOptions {
  try {
    return sanitizeReplayOptions(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}'));
  } catch {
    return DEFAULT_REPLAY_OPTIONS;
  }
}

export function saveReplayOptions(options: EvidenceReplayOptions): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizeReplayOptions(options)));
}
