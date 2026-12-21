import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AppSettings } from '../../shared/types';
import { EvidenceService } from './EvidenceService';

const PNG = Buffer.from('89504e470d0a1a0a', 'hex');
const PNG2 = Buffer.from('89504e470d0a1a0a00', 'hex');

describe('EvidenceService.setStepImage', () => {
  let root: string;
  const make = () =>
    new EvidenceService({
      rootDir: root,
      getSettings: () => ({}) as AppSettings,
      fetchImpl: (() => Promise.reject(new Error('sem rede'))) as unknown as typeof fetch,
      renderPdf: async () => Buffer.from('%PDF'),
      now: () => new Date(2026, 0, 2, 3, 4, 5)
    });

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'evid-img-'));
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  const setup = () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-9', kind: 'qa' });
    const withSteps = svc.addCaseSteps(s.id, [{ title: 'Abrir a rotina' }, { title: 'Gravar o pedido' }]);
    return { svc, id: s.id, steps: withSteps.steps };
  };

  it('grava o print no passo escolhido, sem criar passo novo', () => {
    const { svc, id, steps } = setup();
    const updated = svc.setStepImage(id, steps[1].id, PNG);
    expect(updated.steps).toHaveLength(2);
    expect(updated.steps[0].screenshot).toBeUndefined();
    const name = updated.steps[1].screenshot!;
    expect(name).toMatch(/^passo-02-[0-9a-f]{4}\.png$/);
    expect(fs.readFileSync(path.join(root, ...id.split('__').slice(0, 1), id.split('__')[1], name)).equals(PNG)).toBe(true);
  });

  it('troca o print: o arquivo anterior some e o marcador antigo também', () => {
    const { svc, id, steps } = setup();
    const first = svc.setStepImage(id, steps[0].id, PNG).steps[0].screenshot!;
    const second = svc.setStepImage(id, steps[0].id, PNG2).steps[0];
    expect(second.screenshot).not.toBe(first);
    const dir = path.join(root, id.split('__')[0], id.split('__')[1]);
    expect(fs.existsSync(path.join(dir, first))).toBe(false);
    expect(fs.readFileSync(path.join(dir, second.screenshot!)).equals(PNG2)).toBe(true);
    expect(second.marker).toBeUndefined();
  });

  it('recusa passo inexistente e imagem vazia', () => {
    const { svc, id, steps } = setup();
    expect(() => svc.setStepImage(id, 'nao-existe', PNG)).toThrow('Passo não encontrado.');
    expect(() => svc.setStepImage(id, steps[0].id, Buffer.alloc(0))).toThrow('Imagem vazia.');
  });
});
