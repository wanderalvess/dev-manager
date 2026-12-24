import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';

/** Só o executável nativo: um `claude.cmd` exigiria shell, com escape de argumentos. */
export function findClaudeExe(env: NodeJS.ProcessEnv, home: string, exists: (p: string) => boolean = fs.existsSync): string | null {
  const dirs = (env.PATH ?? env.Path ?? '').split(path.delimiter).filter(Boolean);
  const candidates = [
    path.join(home, '.local', 'bin', 'claude.exe'),
    ...dirs.map((dir) => path.join(dir, 'claude.exe')),
    ...[env.APPDATA ? path.join(env.APPDATA, 'npm') : '', ...dirs].filter(Boolean).map((dir) => path.join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'))
  ];
  return candidates.find((p) => exists(p)) ?? null;
}

export type ClaudeRunner = (args: string[]) => Promise<void>;

export const claudeRunner = (exe: string): ClaudeRunner => (args) =>
  new Promise((resolve, reject) => {
    execFile(exe, args, { windowsHide: true, timeout: 30_000 }, (err, stdout, stderr) => {
      if (err) reject(new Error(`O Claude Code recusou o registro: ${String(stderr || stdout || err.message).trim().slice(0, 300)}`));
      else resolve();
    });
  });
