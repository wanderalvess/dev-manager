import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SqlErrorPanel } from './SqlErrorPanel';

const ORA_02291 = 'ORA-02291: integrity constraint (LOCAL.PCPARAMFILIAL_FK1) violated - parent key not found';
const INSERT = `INSERT INTO PCPARAMFILIAL (NOME, CODFILIAL, VALOR) VALUES ('ACEITA', '1', 'S')`;

describe('SqlErrorPanel', () => {
  it('mostra o erro original selecionável, com botões para copiar', () => {
    const html = renderToStaticMarkup(<SqlErrorPanel fallbackTitle="Falha" error={ORA_02291} sql={INSERT} connection={null} />);
    expect(html).toContain(ORA_02291);
    expect(html).toContain('select-text');
    expect(html).toContain('Copiar erro e SQL');
    expect(html).toContain('Como resolver');
  });

  it('erro desconhecido aparece com o título padrão e sem inventar solução', () => {
    const html = renderToStaticMarkup(<SqlErrorPanel fallbackTitle="Falha na execução do SQL" error="ORA-99999: algo novo" sql="" connection={null} />);
    expect(html).toContain('Falha na execução do SQL');
    expect(html).not.toContain('Como resolver');
    expect(html).not.toContain('Copiar erro e SQL');
  });
});
