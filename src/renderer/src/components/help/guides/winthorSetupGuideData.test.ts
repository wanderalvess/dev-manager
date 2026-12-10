import { describe, expect, it } from 'vitest';
import { SETUP_SECTIONS } from './winthorSetupGuideData';

describe('winthorSetupGuideData', () => {
  it('tem ids de seção únicos', () => {
    const ids = SETUP_SECTIONS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('não carrega segredos dos documentos de origem', () => {
    const text = JSON.stringify(SETUP_SECTIONS);
    for (const secret of ['54dde0f9', 'Winthor@123', 'large@2024', 'ABCDEF1234567890']) expect(text).not.toContain(secret);
  });

  it('as tabelas têm o número de colunas do cabeçalho', () => {
    for (const s of SETUP_SECTIONS)
      for (const b of s.blocks) if (b.kind === 'table') for (const r of b.rows) expect(r.length).toBe(b.head.length);
  });
});
