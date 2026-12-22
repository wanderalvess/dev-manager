import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRelease, parseSections, type ChangelogSource } from './changelog-fragments';

const FRAGMENTS_DIR = 'changelog';
const IGNORED_FILES = new Set(['README.md']);

export interface CommandResult {
  ok: boolean;
  lines: string[];
}

function readFragments(root: string): { fragments: ChangelogSource[]; errors: string[] } {
  const dir = join(root, FRAGMENTS_DIR);
  const names = existsSync(dir) ? readdirSync(dir).filter((name) => !IGNORED_FILES.has(name)).sort() : [];
  const errors = names
    .filter((name) => !name.endsWith('.md'))
    .map((name) => `${FRAGMENTS_DIR}/${name}: só são aceitos arquivos .md nesta pasta.`);
  const fragments = names
    .filter((name) => name.endsWith('.md'))
    .map((name) => ({ name: `${FRAGMENTS_DIR}/${name}`, content: readFileSync(join(dir, name), 'utf8') }));
  return { fragments, errors };
}

export function checkChangelog(root: string): CommandResult {
  const { fragments, errors } = readFragments(root);
  const all = [...errors, ...fragments.flatMap((fragment) => parseSections(fragment).errors)];
  if (all.length > 0) return { ok: false, lines: [...all, `Formato explicado em ${FRAGMENTS_DIR}/README.md.`] };
  return { ok: true, lines: [`Novidades no formato certo: ${fragments.length} arquivo(s).`] };
}

export function releaseChangelog(root: string, date: string): CommandResult {
  const { fragments, errors } = readFragments(root);
  if (errors.length > 0) return { ok: false, lines: [...errors, 'Nada foi alterado.'] };

  const changelogPath = join(root, 'CHANGELOG.md');
  const version = String(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version);
  const result = buildRelease({ changelog: readFileSync(changelogPath, 'utf8'), fragments, version, date });
  if (!result.ok) return { ok: false, lines: [...result.errors, 'Nada foi alterado.'] };

  writeFileSync(changelogPath, result.changelog, 'utf8');
  for (const fragment of fragments) rmSync(join(root, fragment.name));
  return {
    ok: true,
    lines: [result.section, `${result.items} item(ns) na versão ${version}; ${fragments.length} arquivo(s) reunido(s) e apagado(s).`]
  };
}

function localDate(now: Date): string {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

function main(command: string | undefined): void {
  const root = process.cwd();
  if (command !== 'check' && command !== 'release') {
    console.error('Uso: tsx scripts/changelog.ts <check|release>');
    process.exitCode = 2;
    return;
  }
  const result = command === 'check' ? checkChangelog(root) : releaseChangelog(root, localDate(new Date()));
  const print = result.ok ? console.log : console.error;
  result.lines.forEach((line) => print(line));
  if (!result.ok) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv[2]);
