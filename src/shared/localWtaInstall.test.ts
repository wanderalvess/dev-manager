import { describe, expect, it } from 'vitest';
import { answersFromConnection, buildWtaAutoInstallXml, savedWtaAnswers, scrubSecret, validateWtaAnswers, wtaAnswerPorts, wtaGuidedRows, WTA_DEFAULT_ANSWERS, type LocalWtaAnswers } from './localWtaInstall';

const tns: LocalWtaAnswers = { ...WTA_DEFAULT_ANSWERS, tnsnamesPath: 'C:\\oracle\\network\\admin\\tnsnames.ora', alias: 'WINT', dbUser: 'local', dbPassword: 'se<nh&a"1', loja: 'loja1', empresa: 'emp' };
const direct: LocalWtaAnswers = { ...tns, useTns: false, dbHost: '10.0.0.5', dbPort: '1521', dbSid: 'ORCL' };

describe('validateWtaAnswers', () => {
  it('aceita respostas completas, por TNS ou por host', () => {
    expect(validateWtaAnswers(tns)).toEqual([]);
    expect(validateWtaAnswers(direct)).toEqual([]);
  });

  it('aponta o que falta em cada forma de conexão', () => {
    expect(validateWtaAnswers({ ...tns, alias: ' ' })).toEqual(['Escolha o alias do banco.']);
    expect(validateWtaAnswers({ ...direct, dbSid: '', dbPort: 'x' })).toHaveLength(2);
    expect(validateWtaAnswers(WTA_DEFAULT_ANSWERS).length).toBeGreaterThan(4);
  });

  it('recusa porta inválida, portas repetidas e pasta que não é do Windows', () => {
    expect(validateWtaAnswers({ ...tns, httpPort: '70000' })).toHaveLength(1);
    expect(validateWtaAnswers({ ...tns, sshPort: '80' })).toEqual(['As portas do WTA não podem se repetir.']);
    expect(validateWtaAnswers({ ...tns, installPath: '/opt/winthor' })).toHaveLength(1);
  });
});

describe('buildWtaAutoInstallXml', () => {
  it('monta os painéis na ordem do instalador, com TNS', () => {
    const xml = buildWtaAutoInstallXml(tns, 'CHAVE');
    const order = ['hello.panel', 'system.panel', 'database.panel', 'account.panel', 'server.panel', 'DefaultTargetPanel_6', 'packs.panel', 'summary.panel', 'install.panel', 'job.configuration', 'finish.panel'].map((id) => xml.indexOf(`id="${id}"`));
    expect(order.every((pos, i) => pos > 0 && (i === 0 || pos > order[i - 1]))).toBe(true);
    expect(xml).toContain('<entry key="isTNS" value="true"/>');
    expect(xml).toContain('<entry key="sid" value="WINT"/>');
    expect(xml).toContain('<entry key="loja" value="LOJA1"/>');
    expect(xml).toContain('<entry key="jwtKey" value="CHAVE"/>');
    expect(xml).toContain('<installpath>C:\\pcsist\\produtos\\winthor</installpath>');
    expect(xml).not.toContain('key="hostname"');
  });

  it('escapa a senha e usa host/porta/SID sem TNS', () => {
    const xml = buildWtaAutoInstallXml(direct, 'K');
    expect(xml).toContain('<entry key="dbpassword" value="se&lt;nh&amp;a&quot;1"/>');
    expect(xml).toContain('<entry key="hostname" value="10.0.0.5"/>');
    expect(xml).toContain('<entry key="sid" value="ORCL"/>');
    expect(xml).not.toContain('key="tnsnames"');
  });
});

describe('conexão salva', () => {
  const conn = { id: 'c1', name: 'Local', host: 'srv', port: 1522, database: 'WINT', user: 'dono', tnsAlias: 'WINT', hasPassword: true };

  it('preenche pelo alias quando há tnsnames e dispensa a senha', () => {
    const filled = answersFromConnection(tns, conn);
    expect(filled).toMatchObject({ useTns: true, alias: 'WINT', dbUser: 'dono', dbPassword: '', connectionId: 'c1' });
    expect(validateWtaAnswers(filled)).toEqual([]);
  });

  it('sem tnsnames usa endereço; sem senha salva, pede a senha', () => {
    const filled = answersFromConnection({ ...tns, tnsnamesPath: '' }, { ...conn, hasPassword: false });
    expect(filled).toMatchObject({ useTns: false, dbHost: 'srv', dbPort: '1522', dbSid: 'WINT', connectionId: undefined });
    expect(validateWtaAnswers(filled)).toEqual(['Informe a senha do banco.']);
  });

  it('o que vai para as Configurações não leva a senha', () => {
    expect(JSON.stringify(savedWtaAnswers(tns))).not.toContain(tns.dbPassword);
  });
});

describe('apoio', () => {
  it('lista as portas e o roteiro sem a senha', () => {
    expect(wtaAnswerPorts(tns)).toEqual([80, 8101, 1099, 61616]);
    const rows = wtaGuidedRows(tns);
    expect(rows.find((r) => r.label === 'Alias')?.value).toBe('WINT');
    expect(JSON.stringify(rows)).not.toContain(tns.dbPassword);
  });

  it('tira a senha da saída do instalador', () => {
    expect(scrubSecret('erro com abc123 aqui abc123', 'abc123')).toBe('erro com ******** aqui ********');
    expect(scrubSecret('nada', '')).toBe('nada');
  });
});
