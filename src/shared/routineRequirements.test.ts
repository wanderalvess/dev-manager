import { describe, expect, it } from 'vitest';
import { isWtaRequirement, parseRoutineDep } from './routineRequirements';

const dep = (alvo: string, opcao: string, versao: string, descricao: string) =>
  `<Dependencias><rotinaDep>${alvo}</rotinaDep><opcao>${opcao}</opcao><versao>${versao}</versao><versaowinthor>39.00</versaowinthor><descricao>${descricao}</descricao><dataDependencia>01/12/2026 18:13:15</dataDependencia></Dependencias>`;
const xml = (body: string) => `<?xml version='1.0' encoding='utf-8'?>\n<rotina>${body}<versaoWinthor>39.0</versaoWinthor><certificado>X</certificado></rotina>`;

describe('parseRoutineDep', () => {
  it('lê os objetos do WTA e as opções de rotinas antigas', () => {
    const items = parseRoutineDep(xml(dep('PCINFTAB.PC', '2752', '23.00.10.501', 'Tabela &lt;A&gt; &amp; tributária') + dep('PCMOV', '0', '9.0.14.000', 'TABELA - PCMOV')))!;
    expect(items).toEqual([
      { alvo: 'PCINFTAB.PC', opcao: '2752', versao: '23.00.10.501', descricao: 'Tabela <A> & tributária' },
      { alvo: 'PCMOV', opcao: '0', versao: '9.0.14.000', descricao: 'TABELA - PCMOV' }
    ]);
    expect(items.map(isWtaRequirement)).toEqual([false, true]);
  });

  it('nome com ponto (PERMISSAO_ACESSO.4116) é objeto do WTA', () => {
    expect(isWtaRequirement({ alvo: 'PERMISSAO_ACESSO.4116', opcao: '0', versao: '6.0.02.000', descricao: '' })).toBe(true);
  });

  it('sem dependências é lista vazia; outro conteúdo ou arquivo cortado é null', () => {
    expect(parseRoutineDep(xml(''))).toEqual([]);
    expect(parseRoutineDep('MZ binário')).toBeNull();
    expect(parseRoutineDep(xml(dep('PCMOV', '0', '9.0.14.000', '')).slice(0, -20))).toBeNull();
  });
});
