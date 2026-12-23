import { describe, expect, it } from 'vitest';
import { describeStop, parseLogLevel, infrCheckCommands, multilineCommand, parseEnvCheckOutput, summarizeEnvCheck, wtaHostPort, type InfrContainerCheck } from './infrEnvCheck';

const OUTPUT = `@@c oracle-suporte_38
running|healthy|0|2026-10-30T20:40:00Z|oracle-winthor:11.2.0.2-xe
@@ports
1521/tcp -> 0.0.0.0:1540
@@logs
DATABASE IS READY TO USE!
@@c wta-suporte_38
running||0|2026-10-30T20:41:00Z|linux-winthor:40-debian
@@ports
8080/tcp -> 0.0.0.0:8087
8080/tcp -> [::]:8087
@@logs
Karaf started
@@c wsh-suporte_38
restarting||4|2026-10-30T20:44:00Z|wsh:1.40
@@ports
@@logs
Validando dependências do WTA...
Versão exigida 1.40.2.1, instalada 1.40.0.1 (winthor-integracao-config)
`;

describe('verificação do ambiente', () => {
  it('lê estado, health, reinícios, portas e log de cada container', () => {
    const cs = parseEnvCheckOutput(OUTPUT, 'suporte_38');
    expect(cs.map((c) => [c.role, c.state, c.health, c.restarts])).toEqual([
      ['oracle', 'running', 'healthy', 0],
      ['wta', 'running', undefined, 0],
      ['wsh', 'restarting', undefined, 4]
    ]);
    expect(wtaHostPort(cs[1].ports)).toBe(8087);
    expect(cs[2].logTail.at(-1)).toContain('Versão exigida');
  });

  it('container que não existe vem como MISSING', () => {
    const cs = parseEnvCheckOutput('@@c oracle-x\nMISSING\n@@ports\n@@logs\n', 'x');
    expect(cs.every((c) => !c.exists)).toBe(true);
    expect(summarizeEnvCheck(cs).status).toBe('missing');
  });

  it('falha aponta o motivo do log (o WSH recusando a versão do WTA)', () => {
    const s = summarizeEnvCheck(parseEnvCheckOutput(OUTPUT, 'suporte_38'), { url: 'http://localhost:8087/', status: 200 });
    expect(s.status).toBe('fail');
    expect(s.title).toBe('Falhou: WSH');
    expect(s.detail).toContain('Versão exigida 1.40.2.1');
  });

  it('sem container, o build que falhou explica o motivo; sem falha conhecida, segue o resumo de sempre', () => {
    const missing = parseEnvCheckOutput('', 'a');
    const failed = { path: '/tmp/x', exists: true, failure: 'Unable to resolve root', stage: 'Step 3/9', tail: ['x'] };
    expect(summarizeEnvCheck(missing, undefined, failed)).toMatchObject({ status: 'fail', title: 'O build falhou antes de criar os containers' });
    expect(summarizeEnvCheck(missing, undefined, { ...failed, failure: undefined }).status).toBe('missing');
  });

  it('script da criação que parou com [ERRO] depois de criar só o banco: falha, não "subindo" para sempre (erro do Nathan)', () => {
    const oracle: InfrContainerCheck = { role: 'oracle', container: 'oracle-homolog', exists: true, state: 'running', restarts: 0, ports: [], logTail: [] };
    const cs = [oracle, { ...oracle, role: 'wta' as const, container: 'wta-homolog', exists: false }, { ...oracle, role: 'wsh' as const, container: 'wsh-homolog', exists: false }];
    const log = { path: '/tmp/x', exists: true, failure: '[ERRO] Flag desconhecida: --version', stage: '4/5 WTA wta-homolog', tail: ['x'] };
    const s = summarizeEnvCheck(cs, undefined, log);
    expect(s).toMatchObject({ status: 'fail', title: 'A criação parou antes de terminar' });
    expect(s.detail).toContain('Criado: Banco Oracle. Falta: WTA, WSH.');
    expect(s.detail).toContain('Flag desconhecida: --version');
    // Sem marcador do script (ex.: linha ORA- solta), segue como "subindo"; e sem log, também
    expect(summarizeEnvCheck(cs, undefined, { ...log, failure: 'ORA-01089: immediate shutdown' }).status).toBe('starting');
    expect(summarizeEnvCheck(cs).status).toBe('starting');
  });

  it('no ar só com os três rodando e o WTA respondendo; senão, subindo', () => {
    const ok: InfrContainerCheck[] = ['oracle', 'wta', 'wsh'].map((role) => ({ role: role as any, container: `${role}-a`, exists: true, state: 'running', restarts: 0, ports: [], logTail: [] }));
    expect(summarizeEnvCheck(ok, { url: 'u', status: 302 }).status).toBe('ok');
    const semHttp = summarizeEnvCheck(ok, { url: 'u', error: 'ECONNREFUSED' });
    expect(semHttp.status).toBe('starting');
    expect(semHttp.detail).toContain('WTA ainda não responde (ECONNREFUSED)');
    // WSH ausente: com a criação em andamento (há log) ainda é esperado; sem log é opcional (ver infrEnvCheckStuck.test.ts)
    const emAndamento = { path: '/tmp/x.log', exists: true, tail: ['[4/5] WTA'] };
    const semWsh = summarizeEnvCheck([ok[0], ok[1], { ...ok[2], exists: false }], { url: 'u', status: 200 }, emAndamento);
    expect(semWsh).toMatchObject({ status: 'starting', title: 'Subindo: 2 de 3 no ar' });
    expect(summarizeEnvCheck([ok[0], ok[1], { ...ok[2], exists: false }], { url: 'u', status: 200 }).status).toBe('ok');
  });

  it('comandos para copiar ou executar, só com nome válido', () => {
    const cmds = infrCheckCommands('suporte_38', 8087);
    expect(cmds.map((c) => c.id)).toEqual(['ps', 'logs-oracle', 'logs-wta', 'logs-wsh', 'karaf-client', 'oracle-locks', 'truststore-wta', 'truststore-wsh', 'fix-log-level', 'wta-http']);
    expect(cmds[0].command).toBe('docker ps -a --filter name=suporte_38');
    expect(cmds[9].command).toContain('http://localhost:8087/');
    expect(infrCheckCommands('suporte_38').map((c) => c.id)).not.toContain('wta-http');
    expect(infrCheckCommands('x; rm -rf /')).toEqual([]);
  });

  it('comando longo da criação em várias linhas, uma opção por linha', () => {
    expect(multilineCommand('./new_version_env.sh --version 40 --name a')).toBe('./new_version_env.sh \\\n  --version 40 \\\n  --name a');
  });
});

describe('causa da parada (docker inspect ampliado)', () => {
  const stopped = (inspect: string, extra = '') =>
    parseEnvCheckOutput(`@@c wta-x\n${inspect}\n@@ports\n@@logs\nfim\n${extra}`, 'x').find((c) => c.role === 'wta')!;

  it('lê código de saída, OOMKilled e FinishedAt', () => {
    const c = stopped('exited||0|2026-12-08T14:00:00Z|linux-winthor:40-debian|1|false|2026-12-08T14:01:30Z|');
    expect(c).toMatchObject({ state: 'exited', exitCode: 1, oomKilled: false, finishedAt: '2026-12-08T14:01:30Z' });
    expect(c.stateError).toBeUndefined();
    expect(describeStop(c)).toContain('saiu com código 1');
  });

  it('State.Error com | fica inteiro', () => {
    const c = stopped('exited||0|2026-12-08T14:00:00Z|img|126|false|2026-12-08T14:01:30Z|failed: a|b|c');
    expect(c.stateError).toBe('failed: a|b|c');
  });

  it('linha antiga, sem os campos novos, continua válida', () => {
    const c = stopped('running|healthy|2|2026-12-08T14:00:00Z|img');
    expect(c).toMatchObject({ state: 'running', restarts: 2 });
    expect(c.exitCode).toBeUndefined();
    expect(c.oomKilled).toBeUndefined();
    expect(describeStop(c)).toBeUndefined();
  });

  it('container que nunca parou não tem FinishedAt, e rodando não tem parada', () => {
    const c = stopped('running||0|2026-12-08T14:00:00Z|img|0|false|0001-01-01T00:00:00Z|');
    expect(c.finishedAt).toBeUndefined();
    expect(describeStop(c)).toBeUndefined();
  });

  it('137: OOMKilled=true é memória; sem OOM é docker stop', () => {
    expect(describeStop(stopped('exited||0|2026-12-08T14:00:00Z|img|137|true|2026-12-08T14:01:30Z|'))).toContain('OOMKilled');
    expect(describeStop(stopped('exited||0|2026-12-08T14:00:00Z|img|137|false|2026-12-08T14:01:30Z|'))).toContain('docker stop');
  });

  it('lê as linhas do entrypoint e do tail', () => {
    const c = stopped(
      'exited||0|2026-12-08T14:00:00Z|img|1|false|2026-12-08T14:01:30Z|',
      "@@entry\n[ERRO] Variável obrigatória 'DB_USER' não definida no wta.env.\ntail: x: cannot seek to offset 0: Bad file descriptor\n"
    );
    expect(c.entryLines).toHaveLength(2);
  });
});

describe('nível de log, porta do Karaf e comandos novos (fase 2)', () => {
  it('lê o nível de log e quem publica a porta do console', () => {
    const out =
      '@@c wta-x\nrunning||0|2026-12-08T14:00:00Z|img|0|false|0001-01-01T00:00:00Z|\n@@ports\n@@logs\nfim\n@@level\nlog4j2.rootLogger.level = trace\n@@owners\nwta-outro\n';
    const w = parseEnvCheckOutput(out, 'x').find((c) => c.role === 'wta')!;
    expect(w.logLevel).toBe('TRACE');
    expect(w.portOwners).toEqual(['wta-outro']);
    expect(parseLogLevel(['# nada'])).toBeUndefined();
    expect(parseLogLevel(['log4j2.rootLogger.level=INFO'])).toBe('INFO');
  });

  it('sem os dados, o nível e os donos da porta ficam ausentes', () => {
    const w = parseEnvCheckOutput('@@c wta-x\nrunning||0|2026-12-08T14:00:00Z|img\n@@ports\n@@logs\n@@level\n@@owners\n', 'x').find((c) => c.role === 'wta')!;
    expect(w.logLevel).toBeUndefined();
    expect(w.portOwners).toBeUndefined();
  });

  it('karaf-client usa o container do ambiente; oracle-locks só lê; o nível de log é só para copiar', () => {
    const list = infrCheckCommands('dev', 8087);
    const by = (id: string) => list.find((c) => c.id === id)!;
    expect(by('karaf-client').command).toBe('docker exec -it -e JAVA_HOME=/opt/pcsist/produtos/winthor-jdk wta-dev /opt/pcsist/produtos/winthor/bin/client');
    expect(by('oracle-locks').command).toContain('oracle-dev');
    expect(by('oracle-locks').command).toContain(String.raw`v\$session`);
    expect(by('oracle-locks').command).not.toMatch(/\b(delete|update|drop|alter system|kill)\b/i);
    expect(by('oracle-locks').copyOnly).toBeUndefined();
    expect(by('truststore-wsh').command).toBe(
      'docker exec wsh-dev sh -c "/opt/java/openjdk/bin/keytool -list -keystore /opt/java/openjdk/lib/security/cacerts -storepass changeit | grep -i \'^ca-\' || echo \'Nenhuma CA extra no truststore do WSH\'"'
    );
    expect(by('truststore-wta').command).toContain('docker exec wta-dev sh -c');
    expect(by('truststore-wta').command).toContain('/opt/pcsist/produtos/winthor-jdk/jre/lib/security/cacerts');
    for (const id of ['truststore-wta', 'truststore-wsh']) {
      expect(by(id).copyOnly).toBeUndefined();
      expect(by(id).command).not.toMatch(/-(import|delete|storepasswd|keypasswd)/i);
    }
    expect(by('fix-log-level').copyOnly).toBe(true);
    expect(by('fix-log-level').command).toContain('.bak');
    expect(by('fix-log-level').command).toContain('INFO');
  });
});
