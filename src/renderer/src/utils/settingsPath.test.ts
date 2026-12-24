import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { SETTINGS_SECTIONS } from '../components/settings/settingsSections';
import { settingsPath } from './settingsPath';

describe('settingsPath', () => {
  it('monta o caminho com o nome da seção no menu', () => {
    expect(settingsPath('dirs')).toBe(`Configurações › ${SETTINGS_SECTIONS.dirs.label}`);
    expect(settingsPath('debug')).toBe('Configurações › Ambiente de debug');
  });

  it('acrescenta o detalhe quando informado', () => {
    expect(settingsPath('karaf', 'Credenciais')).toBe('Configurações › Karaf › Credenciais');
  });
});

const LABELS = Object.values(SETTINGS_SECTIONS).map((section) => section.label);
/** "Configurações › Acessibilidade" é das configurações do Windows, não do Hub. */
const WINDOWS_PATHS = ['Acessibilidade'];

/** Caminhos "Configurações › X" de um texto cujo X não é uma seção, ou que usam outro separador. */
export function wrongSettingsPaths(source: string): string[] {
  return source
    .split('\n')
    .filter((line) => !/^\s*(\/\/|\/?\*)/.test(line))
    .flatMap((line) => [...line.replace(/&amp;/g, '&').matchAll(/Configurações (>|›|→|&gt;) (.{1,40})/g)])
    .filter(([, separator, rest]) => {
      if (rest.startsWith('${') || WINDOWS_PATHS.some((name) => rest.startsWith(name))) return false;
      return separator !== '›' || !LABELS.some((label) => rest.startsWith(label));
    })
    .map((match) => match[0]);
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

describe('textos que citam Configurações', () => {
  it('reconhece seção que não existe e separador diferente', () => {
    expect(wrongSettingsPaths("'Veja Configurações → Módulos.'")).toHaveLength(1);
    expect(wrongSettingsPaths("'Veja Configurações → Karaf.'")).toHaveLength(1);
    expect(wrongSettingsPaths('<p>Configurações › IA &amp; LLM</p>')).toEqual([]);
    expect(wrongSettingsPaths('// Configurações → Módulos')).toEqual([]);
  });

  it('a interface e o código compartilhado só citam seções que existem', () => {
    const src = path.resolve(__dirname, '../../..');
    const wrong = ['renderer/src', 'shared']
      .flatMap((dir) => sourceFiles(path.join(src, dir)))
      .flatMap((file) => wrongSettingsPaths(readFileSync(file, 'utf-8')).map((text) => `${path.relative(src, file)}: ${text}`));
    expect(wrong).toEqual([]);
  });
});
