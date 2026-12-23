import { describe, expect, it } from 'vitest';
import { jdbcOracleEndpoint, parseGetServiceJson, pickLocalWinthorServices, wshDbUrlFromProperties } from './localWinthorEnv';

describe('jdbcOracleEndpoint', () => {
  it('lê host e porta nas formas service name e SID', () => {
    expect(jdbcOracleEndpoint('jdbc:oracle:thin:@//localhost:1538/FREEPDB1')).toEqual({ host: 'localhost', port: 1538 });
    expect(jdbcOracleEndpoint('jdbc:oracle:thin:@10.0.0.5:1521:ORCL')).toEqual({ host: '10.0.0.5', port: 1521 });
    expect(jdbcOracleEndpoint('jdbc:oracle:thin:@srv/SVC')).toEqual({ host: 'srv', port: 1521 });
  });

  it('não adivinha com URL vazia ou que não é de host', () => {
    expect(jdbcOracleEndpoint(undefined)).toBeUndefined();
    expect(jdbcOracleEndpoint('jdbc:oracle:thin:@(DESCRIPTION=(ADDRESS=(HOST=x)(PORT=1)))')).toBeUndefined();
  });
});

describe('parseGetServiceJson', () => {
  it('lê uma lista de serviços', () => {
    const out = parseGetServiceJson('[{"Name":"WinThor","DisplayName":"WinThor Anywhere","Status":1},{"Name":"OracleServiceORCL","DisplayName":"OracleServiceORCL","Status":4}]');
    expect(out).toEqual([
      { name: 'WinThor', displayName: 'WinThor Anywhere', state: 'STOPPED' },
      { name: 'OracleServiceORCL', displayName: 'OracleServiceORCL', state: 'RUNNING' }
    ]);
  });

  it('aceita um objeto só (o PowerShell não devolve lista quando há um serviço)', () => {
    expect(parseGetServiceJson('{"Name":"WinThor","DisplayName":"WinThor Anywhere","Status":2}')).toEqual([{ name: 'WinThor', displayName: 'WinThor Anywhere', state: 'START_PENDING' }]);
  });

  it('devolve vazio para saída vazia ou que não é JSON', () => {
    expect(parseGetServiceJson('')).toEqual([]);
    expect(parseGetServiceJson('Get-Service : erro')).toEqual([]);
  });

  it('marca estado desconhecido', () => {
    expect(parseGetServiceJson('{"Name":"WinThor","Status":7}')[0].state).toBe('UNKNOWN');
  });
});

describe('pickLocalWinthorServices', () => {
  const s = (name: string, state: 'RUNNING' | 'STOPPED') => ({ name, state });

  it('acha cada peça pelos nomes da máquina do time', () => {
    const picked = pickLocalWinthorServices([
      s('OracleVssWriterORCL', 'RUNNING'),
      s('OracleServiceORCL', 'RUNNING'),
      s('OracleOraDb11g_home1_32bitTNSListener', 'RUNNING'),
      s('OracleJobSchedulerORCL', 'RUNNING'),
      s('winthor-integracao-core', 'STOPPED'),
      s('WinThor', 'STOPPED')
    ]);
    expect(picked.oracle.service?.name).toBe('OracleServiceORCL');
    expect(picked.oracle.sid).toBe('ORCL');
    expect(picked.oracle.listener?.name).toBe('OracleOraDb11g_home1_32bitTNSListener');
    expect(picked.wtaService?.name).toBe('WinThor');
    expect(picked.wsh.service?.name).toBe('winthor-integracao-core');
  });

  it('com duas instâncias do Oracle, fica com a que está rodando', () => {
    const picked = pickLocalWinthorServices([s('OracleServiceXE', 'STOPPED'), s('OracleServiceWINT', 'RUNNING')]);
    expect(picked.oracle.sid).toBe('WINT');
  });

  it('não confunde outros serviços que começam com winthor', () => {
    const picked = pickLocalWinthorServices([s('winthor-smartlink', 'RUNNING')]);
    expect(picked.wtaService).toBeUndefined();
    expect(picked.wsh.service).toBeUndefined();
  });
});

describe('wshDbUrlFromProperties', () => {
  it('lê a URL', () => {
    expect(wshDbUrlFromProperties('# x\ndb.datasource.url=jdbc:oracle:thin:@SERVIDOR:1521/WINT\ndb.datasource.password=segredo')).toBe('jdbc:oracle:thin:@SERVIDOR:1521/WINT');
  });

  it('descarta usuário e senha embutidos na URL', () => {
    expect(wshDbUrlFromProperties('db.datasource.url = jdbc:oracle:thin:user/senha@host:1521:ORCL')).toBe('jdbc:oracle:thin:@host:1521:ORCL');
  });

  it('desfaz o escape do Java (\\:) para ler a porta e descartar a senha', () => {
    const url = wshDbUrlFromProperties('db.datasource.url=jdbc\\:oracle\\:thin\\:@//localhost\\:1538/FREEPDB1');
    expect(url).toBe('jdbc:oracle:thin:@//localhost:1538/FREEPDB1');
    expect(jdbcOracleEndpoint(url)).toEqual({ host: 'localhost', port: 1538 });
    expect(wshDbUrlFromProperties('db.datasource.url=jdbc\\:oracle\\:thin\\:user/senha@host\\:1521\\:ORCL')).toBe('jdbc:oracle:thin:@host:1521:ORCL');
  });

  it('sem a propriedade devolve undefined', () => {
    expect(wshDbUrlFromProperties('db.datasource.username=x')).toBeUndefined();
  });
});
