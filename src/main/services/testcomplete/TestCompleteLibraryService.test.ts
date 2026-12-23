import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_TESTCOMPLETE_SETTINGS } from '../../../shared/testCompleteSettings';
import type { TestCompleteSettings } from '../../../shared/testCompleteSettings';
import { writeFakeProject } from './testing/fakeTestCompleteProject';
import { TestCompleteLibraryService } from './TestCompleteLibraryService';

let root: string;
let folder: string;
let cache: string;
let settings: TestCompleteSettings;
const pause = vi.fn(async () => undefined);
const service = (version = '1.0.0') => new TestCompleteLibraryService(cache, version, pause);
const read = (s = service()) => s.read(settings, 'a');
/** Marca o que está guardado: só some se o Hub ler os scripts de novo. */
const mark = () => {
  const stored = JSON.parse(fs.readFileSync(cache, 'utf-8'));
  for (const project of Object.values<{ entries: Record<string, { steps: number }> }>(stored)) {
    for (const entry of Object.values(project.entries)) entry.steps = 999;
  }
  fs.writeFileSync(cache, JSON.stringify(stored));
};
const stepsOf = async (s = service()) => Object.values(await read(s)).map((e) => e.steps);

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-biblioteca-'));
  folder = writeFakeProject(root);
  cache = path.join(root, 'dados', 'biblioteca.json');
  settings = { ...EMPTY_TESTCOMPLETE_SETTINGS, projects: [{ id: 'a', routine: 'Rotina A', folder }] };
});

afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

describe('TestCompleteLibraryService', () => {
  it('resume cada cenário e grava em arquivo próprio', async () => {
    const entries = Object.values(await read());
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({ steps: 12, changesData: true, checkedTables: ['NOTA_SAIDA', 'ITEM_SAIDA'], errors: [] });
    expect(fs.readFileSync(cache, 'utf-8')).not.toContain('senha-falsa');
  });

  it('não relê os cenários quando nada mudou', async () => {
    await read();
    mark();
    expect(await stepsOf()).toEqual([999, 999]);
  });

  it.each([
    ['um script', () => fs.appendFileSync(path.join(folder, 'Script', 'Venda.sd'), '\n')],
    ['uma planilha', () => fs.utimesSync(path.join(folder, 'DDT', 'Vendas.xls'), new Date(2020, 0, 1), new Date(2020, 0, 1))]
  ])('relê quando muda %s', async (_, change) => {
    await read();
    mark();
    change();
    expect(await stepsOf()).not.toContain(999);
  });

  it('relê quando o Hub muda de versão e ignora um arquivo guardado estragado', async () => {
    await read();
    mark();
    expect(await stepsOf(service('2.0.0'))).not.toContain(999);
    fs.writeFileSync(cache, '{');
    expect(await stepsOf()).toHaveLength(2);
  });

  it('marca só os cenários que usam uma planilha corrompida', async () => {
    fs.writeFileSync(path.join(folder, 'DDT', 'Vendas.xls'), 'isto não é uma planilha');
    const entries = Object.values(await read());
    expect(entries.map((e) => e.errors.length > 0)).toEqual([true, false]);
    expect(entries[0].errors[0]).toContain('Vendas.xls');
  });

  it('devolve a vez para a janela no meio de uma leitura longa', async () => {
    let now = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => (now += 50));
    await read();
    expect(pause).toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});
