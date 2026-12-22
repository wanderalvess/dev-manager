import { describe, expect, it } from 'vitest';
import { clipSegments, parseJiraMarkup } from './jiraMarkup';

const plain = (raw: string) => parseJiraMarkup(raw).map((s) => s.text).join('');
const styled = (raw: string, style: string) => parseJiraMarkup(raw).filter((s) => s.style === style).map((s) => s.text);

describe('parseJiraMarkup', () => {
  it('negrito do editor visual e crase não aparecem crus', () => {
    const raw = '📂 *{*}Insumos e Proveniência:{*}*\n - Tabela `PCVIGENCIANTSEFAZ`.\n*{*}Como{*}* Faturista\n - *1 (Valor Líquido):* Dado uma NF-e (`finNFe=1`)';
    expect(plain(raw)).toBe('📂 Insumos e Proveniência:\n - Tabela PCVIGENCIANTSEFAZ.\nComo Faturista\n - 1 (Valor Líquido): Dado uma NF-e (finNFe=1)');
    expect(styled(raw, 'bold')).toEqual(['Insumos e Proveniência:', 'Como', '1 (Valor Líquido):']);
    expect(styled(raw, 'code')).toEqual(['PCVIGENCIANTSEFAZ', 'finNFe=1']);
  });

  it('título, lista, link, cor, imagem e escape viram texto', () => {
    expect(plain('h3. Regras\n* um\n** dois\n{color:#ff0000}aviso{color}\n[doc|https://a.b/c]\n!tela.png|thumbnail!\nNF\\-e')).toBe(
      'Regras\n• um\n• dois\naviso\ndoc (https://a.b/c)\n[imagem tela.png]\nNF-e'
    );
  });

  it('asterisco de conta e curinga não viram negrito', () => {
    expect(plain('2*3*4 e SELECT * FROM a, b.* FROM')).toBe('2*3*4 e SELECT * FROM a, b.* FROM');
  });
});

describe('clipSegments', () => {
  it('corta pelo texto visível e avisa', () => {
    const r = clipSegments(parseJiraMarkup('*abc* defgh'), 6);
    expect(r).toEqual({ segments: [{ text: 'abc', style: 'bold' }, { text: ' de' }, { text: '…' }], clipped: true });
    expect(clipSegments([{ text: 'abc' }], 3).clipped).toBe(false);
  });
});
