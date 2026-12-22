import fs from 'fs';
import path from 'path';
import type { RecordingSaveResult } from '../../shared/recordingTypes';
import { videoExtensionOf } from '../services/evidence/evidenceUtils';
import { recordingFileBase } from './rdpRecordingName';
import { isSafeLocalPath } from './security';

/** Pasta escolhida pelo usuário, ou null quando não informada. Recusa caminho relativo e de rede (UNC). */
export function customRecordingFolder(folder: unknown): string | null {
  if (typeof folder !== 'string' || !folder.trim()) return null;
  const trimmed = folder.trim();
  if (!isSafeLocalPath(trimmed) || !path.isAbsolute(trimmed)) throw new Error('use uma pasta local, com o caminho completo');
  return path.normalize(trimmed);
}

function writeUnique(dir: string, base: string, ext: string, data: Buffer): string {
  fs.mkdirSync(dir, { recursive: true });
  for (let n = 1; ; n++) {
    const file = path.join(dir, `${base}${n > 1 ? `-${n}` : ''}.${ext}`);
    if (fs.existsSync(file)) continue;
    fs.writeFileSync(file, data, { flag: 'wx' });
    return file;
  }
}

/** Salva na pasta escolhida; se ela falhar (pendrive retirado, sem permissão), salva na padrão e informa o motivo. */
export function saveRecordingFile(input: { data: Buffer; name: unknown; folder: unknown; defaultDir: string; now: Date }): RecordingSaveResult {
  if (!input.data.length) throw new Error('Gravação vazia.');
  const base = recordingFileBase(input.name, input.now);
  const ext = videoExtensionOf(input.data);
  try {
    const custom = customRecordingFolder(input.folder);
    if (custom) return { file: writeUnique(custom, base, ext, input.data) };
  } catch (err) {
    return { file: writeUnique(input.defaultDir, base, ext, input.data), folderError: err instanceof Error ? err.message : String(err) };
  }
  return { file: writeUnique(input.defaultDir, base, ext, input.data) };
}
