import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IssueRunStore } from './IssueRunStore';

describe('IssueRunStore', () => {
  let root: string;
  let clock: Date;
  const make = () => new IssueRunStore(root, () => clock);

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'issue-run-'));
    clock = new Date(2026, 11, 21, 15, 42, 7);
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('cria o fluxo na etapa Issue, com o id da issue e do momento', () => {
    const run = make().create('WIN-1234');
    expect(run.id).toBe('WIN-1234__20261221-154207');
    expect(run).toMatchObject({ issueKey: 'WIN-1234', stage: 'issue', cases: [], zephyr: { status: 'idle', cases: [] }, jira: { status: 'idle', attached: [] } });
    expect(fs.existsSync(path.join(root, `${run.id}.json`))).toBe(true);
  });

  it('dois fluxos da mesma issue no mesmo segundo ganham ids diferentes', () => {
    const store = make();
    expect(store.create('WIN-1').id).not.toBe(store.create('WIN-1').id);
  });

  it('grava e lê de volta, atualizando o updatedAt', () => {
    const store = make();
    const run = store.create('WIN-1');
    clock = new Date(2026, 11, 21, 16, 0, 0);
    const saved = store.save({ ...run, stage: 'cases', cycleKey: 'WIN-C45', cases: [{ key: 'WIN-T1', name: 'Caso', selected: true }] });
    expect(saved.updatedAt).not.toBe(run.updatedAt);
    expect(store.get(run.id)).toMatchObject({ stage: 'cases', cycleKey: 'WIN-C45', cases: [{ key: 'WIN-T1', selected: true }] });
  });

  it('recusa id inválido, inclusive tentativa de sair da pasta', () => {
    const store = make();
    expect(() => store.get('../segredo')).toThrow(/inválido/);
    expect(() => store.delete('..\\x')).toThrow(/inválido/);
    expect(() => store.save({ ...store.create('WIN-1'), id: '../x' })).toThrow(/inválido/);
  });

  it('avisa quando o fluxo não existe', () => {
    expect(() => make().get('WIN-9__20260101-000000')).toThrow(/não encontrado/);
  });

  it('completa um arquivo antigo ou editado à mão', () => {
    const id = 'WIN-5__20260101-000000';
    fs.writeFileSync(path.join(root, `${id}.json`), JSON.stringify({ id, issueKey: 'WIN-5', stage: 'inexistente', cases: [null, { key: 'WIN-T1', name: 'a', selected: true }] }));
    expect(make().get(id)).toMatchObject({ stage: 'issue', cases: [{ key: 'WIN-T1' }], zephyr: { status: 'idle', cases: [] }, jira: { status: 'idle', attached: [] } });
  });

  it('lista do mais recente para o mais antigo e ignora arquivo ilegível', () => {
    const store = make();
    const first = store.create('WIN-1');
    clock = new Date(2026, 11, 22, 9, 0, 0);
    const second = store.save({ ...store.create('WIN-2'), cases: [{ key: 'WIN-T1', name: 'a', selected: true }, { key: 'WIN-T2', name: 'b', selected: false }] });
    fs.writeFileSync(path.join(root, 'lixo.json'), '{ nao e json');
    fs.writeFileSync(path.join(root, 'outro.txt'), 'x');
    const list = store.list();
    expect(list.map((i) => i.id)).toEqual([second.id, first.id]);
    expect(list[0]).toMatchObject({ issueKey: 'WIN-2', casesCount: 2, selectedCount: 1, zephyr: 'idle', jira: 'idle' });
  });

  it('apaga o fluxo e a lista de uma pasta que não existe é vazia', () => {
    const store = make();
    const run = store.create('WIN-1');
    store.delete(run.id);
    expect(store.list()).toEqual([]);
    expect(new IssueRunStore(path.join(root, 'nada')).list()).toEqual([]);
  });
});
