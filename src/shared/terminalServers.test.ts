import { describe, expect, it } from 'vitest';
import {
  buildRdpFileContent,
  credentialTarget,
  groupServers,
  isValidRdpHost,
  normalizeServerInput,
  rdpAddress,
  rdpUserName,
  searchServers
} from './terminalServers';
import type { TerminalServer } from './terminalServerTypes';

const server = (extra: Partial<TerminalServer> = {}): TerminalServer => ({ id: 's1', name: 'QA 38', host: 'qa38.exemplo.local', ...extra });

describe('isValidRdpHost', () => {
  it('aceita DNS, IP e IPv6; recusa espaço, porta e comando', () => {
    expect(isValidRdpHost('qa38.exemplo.local')).toBe(true);
    expect(isValidRdpHost('10.1.2.3')).toBe(true);
    expect(isValidRdpHost('fe80::1')).toBe(true);
    expect(isValidRdpHost('host com espaço')).toBe(false);
    expect(isValidRdpHost('host:3390')).toBe(false);
    expect(isValidRdpHost('a.com & calc')).toBe(false);
    expect(isValidRdpHost('')).toBe(false);
  });
});

describe('normalizeServerInput', () => {
  it('limpa os campos e tira a porta padrão', () => {
    const r = normalizeServerInput({ name: ' QA ', host: ' qa.local ', port: 3389, username: ' ana ', domain: 'EMP', password: 's3nha', notes: ' x ' });
    expect(r).toEqual({ ok: true, server: { id: '', name: 'QA', host: 'qa.local', port: undefined, username: 'ana', domain: 'EMP', password: 's3nha', groupId: undefined, notes: 'x' } });
  });

  it('recusa nome vazio, host ruim, porta fora da faixa e quebra de linha em usuário e senha', () => {
    expect(normalizeServerInput({ name: '', host: 'a.local' })).toMatchObject({ ok: false });
    expect(normalizeServerInput({ name: 'x', host: 'a b' })).toMatchObject({ ok: false });
    expect(normalizeServerInput({ name: 'x', host: 'a.local', port: 70000 })).toMatchObject({ ok: false });
    expect(normalizeServerInput({ name: 'x', host: 'a.local', username: 'ana\r\nfull address:s:evil' })).toMatchObject({ ok: false });
    expect(normalizeServerInput({ name: 'x', host: 'a.local', password: 'a\nb' })).toMatchObject({ ok: false });
    expect(normalizeServerInput({ name: 'x', host: 'a.local', domain: 'EMP\\X' })).toMatchObject({ ok: false });
  });

  it('mantém a porta diferente da padrão', () => {
    expect(normalizeServerInput({ name: 'x', host: 'a.local', port: 3390 })).toMatchObject({ ok: true, server: { port: 3390 } });
  });
});

describe('endereço, usuário e credencial', () => {
  it('monta host:porta e IPv6 entre colchetes', () => {
    expect(rdpAddress(server())).toBe('qa38.exemplo.local');
    expect(rdpAddress(server({ port: 3390 }))).toBe('qa38.exemplo.local:3390');
    expect(rdpAddress(server({ host: 'fe80::1', port: 3390 }))).toBe('[fe80::1]:3390');
  });

  it('usuário com e sem domínio', () => {
    expect(rdpUserName({ username: 'ana', domain: 'EMP' })).toBe('EMP\\ana');
    expect(rdpUserName({ username: 'ana' })).toBe('ana');
    expect(rdpUserName({ domain: 'EMP' })).toBe('');
  });

  it('alvo do cofre de credenciais', () => {
    expect(credentialTarget(server())).toBe('TERMSRV/qa38.exemplo.local');
    expect(credentialTarget(server({ host: '[fe80::1]' }))).toBe('TERMSRV/fe80::1');
  });
});

describe('buildRdpFileContent', () => {
  it('liga a reconexão automática e nunca grava a senha', () => {
    const text = buildRdpFileContent(server({ username: 'ana', domain: 'EMP', password: 'segredo123' }));
    expect(text).toContain('full address:s:qa38.exemplo.local');
    expect(text).toContain('username:s:EMP\\ana');
    expect(text).toContain('autoreconnection enabled:i:1');
    expect(text).not.toContain('segredo123');
    expect(text.endsWith('\r\n')).toBe(true);
  });

  it('sem usuário não escreve a linha de username', () => {
    expect(buildRdpFileContent(server())).not.toContain('username:');
  });
});

describe('searchServers e groupServers', () => {
  const list = [
    server({ id: '1', name: 'Zeta', groupId: 'g2' }),
    server({ id: '2', name: 'Alfa', groupId: 'g1', host: 'a.local' }),
    server({ id: '3', name: 'Beta', groupId: 'g1', notes: 'Homologação' }),
    server({ id: '4', name: 'Solto', groupId: 'apagado' })
  ];
  const groups = [{ id: 'g2', name: 'Produção' }, { id: 'g1', name: 'Homologação' }, { id: 'g3', name: 'Vazio' }];

  it('busca sem distinguir caixa nem acento', () => {
    expect(searchServers(list, 'homologacao').map((s) => s.id)).toEqual(['3']);
    expect(searchServers(list, '').length).toBe(4);
    expect(searchServers(list, 'a.local').map((s) => s.id)).toEqual(['2']);
  });

  it('agrupa em ordem alfabética, com órfãos em "Sem grupo" no fim', () => {
    const views = groupServers(list, groups);
    expect(views.map((v) => v.group?.name ?? null)).toEqual(['Homologação', 'Produção', 'Vazio', null]);
    expect(views[0].servers.map((s) => s.name)).toEqual(['Alfa', 'Beta']);
    expect(views[3].servers.map((s) => s.name)).toEqual(['Solto']);
  });
});

describe('login e opções no cadastro', () => {
  it('DOMÍNIO\\usuário no campo do usuário vira domínio e usuário', () => {
    const r = normalizeServerInput({ name: 'a', host: 'srv', username: 'SP01\\wanderson' });
    expect(r.ok && r.server).toMatchObject({ username: 'wanderson', domain: 'SP01' });
  });

  it('o domínio informado à parte tem prioridade', () => {
    const r = normalizeServerInput({ name: 'a', host: 'srv', username: 'SP01\\wanderson', domain: 'CORP' });
    expect(r.ok && r.server.domain).toBe('CORP');
  });

  it('guarda as opções fora do padrão e as leva ao .rdp', () => {
    const r = normalizeServerInput({ name: 'a', host: 'srv', options: { drives: true, clipboard: true } });
    if (!r.ok) throw new Error(r.error);
    expect(r.server.options).toEqual({ drives: true });
    const rdp = buildRdpFileContent(r.server);
    expect(rdp).toContain('drivestoredirect:s:*');
    expect(rdp).toContain('authentication level:i:2');
    expect(rdp.match(/redirectclipboard/g)).toHaveLength(1);
  });
});
