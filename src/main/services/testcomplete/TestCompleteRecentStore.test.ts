import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TestCompleteResult, TestCompleteRun, TestCompleteStatus } from '../../../shared/testCompleteTypes';
import { TestCompleteRecentStore } from './TestCompleteRecentStore';

const run = (startedAt: number, statuses: TestCompleteStatus[] = ['passed', 'failed']): TestCompleteRun => ({
  fileName: `log-${startedAt}.mht`,
  suite: 'SUITE_VENDAS',
  machine: 'QA-AUTO-01',
  user: 'qa.exemplo',
  testCompleteVersion: '15.0',
  startedAt,
  durationMinutes: 10,
  errorMessages: 1,
  scenarios: statuses.map((status, i) => ({ name: `C${i}`, areas: ['Venda'], status, errors: [] })),
  scenariosWithoutDetail: 0
});
const resultOf = (...runs: TestCompleteRun[]): TestCompleteResult => ({
  runs,
  logs: runs.map(({ fileName }) => ({ filePath: `C:\\logs\\${fileName}`, sizeBytes: 10, problem: null }))
});

let dir: string;
let clock: number;
let store: TestCompleteRecentStore;
beforeEach(() => {
  dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tc-recents-')), 'resultados');
  clock = 0;
  store = new TestCompleteRecentStore(dir, () => ++clock);
});
afterEach(() => fs.rmSync(path.dirname(dir), { recursive: true, force: true }));

describe('TestCompleteRecentStore', () => {
  it('começa vazio, sem criar a pasta', async () => {
    expect(await store.list()).toEqual([]);
    await store.clear();
    expect(fs.existsSync(dir)).toBe(false);
  });

  it('resume pela última execução e devolve o resultado inteiro ao reabrir', async () => {
    const result = resultOf(run(1000), run(2000, ['passed', 'passed', 'passed', 'failed']));
    await store.save(result);
    const [recent] = await store.list();
    expect(recent).toMatchObject({ suite: 'SUITE_VENDAS', runs: 2, startedAt: 2000, passed: 3, total: 4, savedAt: 1 });
    expect(await store.get(recent.id)).toEqual(result);
  });

  it('mantém só os últimos, do mais novo para o mais antigo', async () => {
    const small = new TestCompleteRecentStore(dir, () => ++clock, 3);
    for (let i = 1; i <= 5; i++) await small.save(resultOf(run(i)));
    expect((await small.list()).map((recent) => recent.startedAt)).toEqual([5, 4, 3]);
    expect(fs.readdirSync(dir)).toHaveLength(3);
  });

  it('analisar os mesmos logs de novo sobe o resultado na lista, sem repetir', async () => {
    await store.save(resultOf(run(1000)));
    await store.save(resultOf(run(2000)));
    await store.save(resultOf(run(1000)));
    expect((await store.list()).map((recent) => recent.startedAt)).toEqual([1000, 2000]);
  });

  it('a lista pedida durante a gravação já traz o resultado novo', async () => {
    const saving = store.save(resultOf(run(1000)));
    expect(await store.list()).toHaveLength(1);
    await saving;
  });

  it('guarda os dois quando um log novo é salvo com o nome do anterior', async () => {
    const sameName = (startedAt: number) => ({ ...resultOf(run(startedAt)), logs: [{ filePath: 'C:\\logs\\ultimo.mht', sizeBytes: 1, problem: null }] });
    await store.save(sameName(1000));
    await store.save(sameName(2000));
    expect(await store.list()).toHaveLength(2);
  });

  it('ignora arquivo corrompido ou de outro formato, e Apagar todas leva junto', async () => {
    await store.save(resultOf(run(1000)));
    const [{ id }] = await store.list();
    const name = (digit: string) => path.join(dir, `${digit.repeat(32)}.json`);
    fs.writeFileSync(name('a'), '{"format":1,');
    fs.writeFileSync(name('b'), JSON.stringify({ format: 0, savedAt: 1, runs: [run(1)], logs: [{}] }));
    fs.writeFileSync(name('c'), JSON.stringify({ format: 1, savedAt: 1, runs: [{}], logs: [{}] }));
    fs.writeFileSync(name('e'), JSON.stringify({ format: 1, savedAt: 1, runs: [run(1)], logs: [{}] }));
    fs.writeFileSync(`${name('d')}.parcial`, '{');
    fs.writeFileSync(path.join(dir, 'outro.txt'), 'não é do Hub');
    expect((await store.list()).map((recent) => recent.id)).toEqual([id]);
    expect(await store.get('a'.repeat(32))).toBeNull();
    await store.clear();
    expect(fs.readdirSync(dir)).toEqual(['outro.txt']);
    expect(await store.get(id)).toBeNull();
  });

  it('não lê fora da pasta de resultados', async () => {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, '..', 'config.json'), JSON.stringify({ format: 1, savedAt: 1, ...resultOf(run(1)) }));
    expect(await store.get('../config')).toBeNull();
  });
});
