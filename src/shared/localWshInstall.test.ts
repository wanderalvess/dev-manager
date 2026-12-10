import { describe, expect, it } from 'vitest';
import { wshInstallerSupportsAuto, buildWshAutoInstallXml, buildWshDefaultsFile, savedWshAnswers, validateWshAnswers, wshAnswersFromConnection, WSH_DEFAULT_ANSWERS, type LocalWshAnswers } from './localWshInstall';

const ok: LocalWshAnswers = { ...WSH_DEFAULT_ANSWERS, version: '1.39.22.31', dbSid: 'WINT', dbUser: 'local', dbPassword: 'x<1' };

describe('validateWshAnswers', () => {
  it('aceita respostas completas e aponta o que falta', () => {
    expect(validateWshAnswers(ok)).toEqual([]);
    expect(validateWshAnswers({ ...ok, dbSid: '', wshPort: '0' })).toHaveLength(2);
    expect(validateWshAnswers({ ...ok, installPath: 'winthor' })).toHaveLength(1);
  });

  it('recusa SYS e SYSTEM, como o instalador', () => {
    expect(validateWshAnswers({ ...ok, dbUser: 'system' })).toEqual(['O instalador do WSH não aceita os usuários SYS e SYSTEM.']);
  });

  it('dispensa a senha com conexão salva', () => {
    expect(validateWshAnswers({ ...ok, dbPassword: '' })).toEqual(['Informe a senha do banco.']);
    const filled = wshAnswersFromConnection(ok, { id: 'c1', name: 'L', host: 'srv', port: 1522, database: 'ORCL', user: 'dono', hasPassword: true });
    expect(filled).toMatchObject({ dbHost: 'srv', dbPort: '1522', dbSid: 'ORCL', dbUser: 'dono', dbPassword: '', connectionId: 'c1' });
    expect(validateWshAnswers(filled)).toEqual([]);
  });
});

describe('arquivos do instalador', () => {
  it('monta os painéis na ordem do instalador, com a instalação completa', () => {
    const text = buildWshAutoInstallXml(ok, 'HASH');
    const order = ['preinstall', 'licence', 'installSelector', 'targetpanel.1', 'treepackspanel.1', 'panelConfigDataBase', 'installPanel.1', 'processPanel.1', 'complete', 'finish'].map((id) => text.indexOf(`id="${id}"`));
    expect(order.every((pos, i) => pos > 0 && (i === 0 || pos > order[i - 1]))).toBe(true);
    expect(text).toContain('<group name="1completa">');
    expect(text).toContain('<pack>InstallService</pack>');
    expect(text).toContain('<entry key="dbpassword" value="HASH"/>');
    expect(text).toContain('<entry key="wshport" value="8090"/>');
    expect(text).not.toContain(ok.dbPassword);
    expect(buildWshDefaultsFile()).toBe('INSTALL_GROUP=1completa\n');
  });

  it('o que vai para as Configurações não leva senha nem versão', () => {
    const saved = savedWshAnswers(ok);
    expect(saved).not.toHaveProperty('dbPassword');
    expect(saved).not.toHaveProperty('version');
  });
});

describe('wshInstallerSupportsAuto', () => {
  const field = (v: string) => `<field type="text" variable="${v}"/>`;
  const current = ['hostname', 'port', 'sid', 'dbusername', 'dbpassword', 'wshport'].map(field).join('');

  it('aceita o instalador que pede só o que o Hub responde, ignorando comentários', () => {
    expect(wshInstallerSupportsAuto(`<panel>${current}<!-- ${field('wtaurl')} --></panel>`)).toBe(true);
  });

  it('recusa instalador antigo, que pede outros dados', () => {
    expect(wshInstallerSupportsAuto(`<panel>${current.replace('wshport', 'wtaport')}${field('wtaurl')}</panel>`)).toBe(false);
  });
});
