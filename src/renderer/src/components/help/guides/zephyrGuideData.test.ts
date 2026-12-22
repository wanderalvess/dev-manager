import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { ZEPHYR_MAX_CASES } from '../../../../../shared/zephyrCases';
import { ZEPHYR_GUIDE_SECTIONS } from './zephyrGuideData';

describe('guia Casos e ciclos no Zephyr', () => {
  it('tem seções únicas e tabelas com o número certo de colunas', () => {
    const ids = ZEPHYR_GUIDE_SECTIONS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of ZEPHYR_GUIDE_SECTIONS) for (const b of s.blocks) if (b.kind === 'table') for (const r of b.rows) expect(r).toHaveLength(b.head.length);
  });

  it('cita o limite real de casos por envio', () => {
    expect(JSON.stringify(ZEPHYR_GUIDE_SECTIONS)).toContain(`${ZEPHYR_MAX_CASES} casos por envio`);
  });

  it('o documento do repositório tem as mesmas seções', () => {
    const doc = fs.readFileSync(path.resolve(__dirname, '../../../../../../docs/guia-jira-zephyr.md'), 'utf8');
    for (const s of ZEPHYR_GUIDE_SECTIONS) expect(doc).toContain(`## ${s.title}`);
  });
});
