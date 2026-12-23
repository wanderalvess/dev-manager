import type { LocalExternalDb, LocalServiceInfo, LocalWinthorStatus } from '../../../shared/localWinthorEnv';
import type { StackTopology } from './dockerContainerUtils';
import type { WinthorGuide } from './winthorGuide';

const up = (s?: LocalServiceInfo) => s?.state === 'RUNNING';
const NOT_INSTALLED = 'NÃO INSTALADO';

const dbAddress = (db: LocalExternalDb) => `${db.host}:${db.port}`;

/** O mesmo formato de topologia dos containers, lido dos serviços do Windows (sem container: as ferramentas de container somem). */
export function localStackTopology(status: LocalWinthorStatus | null): StackTopology {
  const oracle = status?.oracle ?? {};
  const wta = status?.wta ?? { httpOpen: false };
  const wsh = status?.wsh ?? {};

  // Sem Oracle instalado aqui, o banco que o WTA/WSH usa (container ou outro servidor) é o banco deste ambiente
  const external = oracle.service ? undefined : oracle.external;
  const oracleRunning = external ? external.reachable : up(oracle.service) && (!oracle.listener || up(oracle.listener));
  const wtaByService = up(wta.service);
  const wtaRunning = wtaByService || wta.httpOpen;
  const wshRunning = up(wsh.service);
  const wtaExists = Boolean(wta.service || wta.root);

  const oracleHint = external
    ? 'Em container ou outro servidor'
    : !oracle.service
    ? 'Serviço OracleService<SID> não encontrado'
    : up(oracle.service) && oracle.listener && !up(oracle.listener)
      ? `Listener parado (${oracle.listener.name})`
      : oracle.sid
        ? `SID ${oracle.sid}`
        : undefined;
  const wtaHint = !wtaExists
    ? 'Serviço WinThor não encontrado'
    : wtaByService
      ? 'Rodando pelo serviço'
      : wta.httpOpen
        ? `Serviço parado, mas a porta ${wta.httpPort} responde (karaf.bat ou container)`
        : 'Serviço parado';

  return {
    oracle: {
      container: null,
      name: external ? dbAddress(external) : (oracle.service?.name ?? 'OracleService'),
      running: oracleRunning,
      port: external ? String(external.port) : '1521',
      exists: Boolean(oracle.service || external),
      external: Boolean(external),
      hint: oracleHint,
      absentLabel: NOT_INSTALLED
    },
    wta: { container: null, name: wta.service?.name ?? 'WinThor', running: wtaRunning, port: wta.httpPort ? String(wta.httpPort) : '', exists: wtaExists, hint: wtaHint, absentLabel: NOT_INSTALLED },
    wsh: {
      container: null,
      name: wsh.service?.name ?? 'winthor-integracao-core',
      running: wshRunning,
      port: '',
      exists: Boolean(wsh.service),
      hint: wsh.service ? (wshRunning ? 'Rodando pelo serviço' : 'Serviço parado') : 'Serviço não encontrado',
      absentLabel: NOT_INSTALLED
    },
    isStackComplete: oracleRunning && wtaRunning && (!wsh.service || wshRunning),
    hasMissingDependency: (wtaRunning || wshRunning) && !oracleRunning
  };
}

const join = (names: string[]) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`);

/** "O que fazer agora" do ambiente local: o estado dos serviços do Windows e a próxima ação (subir, parar ou abrir o portal). */
export function computeLocalWinthorGuide(status: LocalWinthorStatus | null, error?: string, sequenceRunning = false): WinthorGuide {
  const t = localStackTopology(status);
  const done = [t.oracle.running, t.wta.running, t.wsh.running];
  const current = done.findIndex((d) => !d);
  const steps = ['Banco no ar', 'WTA no ar', 'WSH no ar'].map((label, index) => ({ label, state: done[index] ? ('done' as const) : index === current ? ('current' as const) : ('todo' as const) }));
  const base = { steps, secondary: [] };

  if (error) return { ...base, status: 'docker-off', tone: 'danger', title: 'Não consegui ler os serviços do Windows', detail: error };
  if (status && !status.supported) {
    return { ...base, status: 'wrong-runtime', tone: 'warning', title: 'O ambiente local só é lido no Windows', detail: status.note ?? 'Escolha Ambiente Docker no alto da tela.' };
  }

  const missing = [!t.oracle.exists && 'o banco Oracle', !t.wta.exists && 'o WTA (WinThor Anywhere)', !t.wsh.exists && 'o WSH (Winthor integracao core)'].filter(Boolean) as string[];
  const external = status?.oracle.service ? undefined : status?.oracle.external;
  if (!t.wta.exists && !t.wsh.exists && !t.oracle.exists) {
    return {
      ...base,
      status: 'not-created',
      tone: 'info',
      title: 'Não achei o ambiente WinThor instalado neste Windows',
      detail: 'Procurei os serviços do banco Oracle, do WTA e do WSH e não achei nenhum. O assistente mostra a ordem, o que o Hub instala por você e o que é por chamado.',
      primary: { id: 'create', label: 'Abrir o assistente' }
    };
  }
  if (sequenceRunning) {
    return { ...base, status: 'starting', tone: 'info', title: 'Trabalhando nos serviços do Windows…', detail: 'Acompanhe na faixa acima. O WTA leva alguns minutos até o portal responder.' };
  }
  // WTA e WSH que sobem antes do banco não se recuperam sozinhos: primeiro o banco
  if (external && !external.reachable) {
    return {
      ...base,
      status: 'partial',
      tone: 'danger',
      title: `O banco em ${dbAddress(external)} não responde`,
      detail: `É o banco configurado no ${external.from}, e não é um serviço deste Windows. Se ele está em container, ligue-o em Ambiente Docker; se é de outro servidor, confira a rede ou a VPN. Só depois ligue o WTA e o WSH.`,
      primary: { id: 'create', label: 'Abrir o assistente' }
    };
  }
  // Vem antes de "Parado: o WSH": ele só deve ser ligado com o login do WTA de pé
  if (t.oracle.running && t.wta.running && status?.wta.loginReady === false) {
    return {
      ...base,
      status: 'partial',
      tone: 'warning',
      title: 'O WTA abriu, mas o login ainda não responde',
      detail: 'Se é a primeira vez, falta a configuração inicial do WTA, no navegador. Se já foi feita, espere: ele costuma levar de 5 a 10 minutos, e o assistente diz o que fazer se passar disso.' + (t.wsh.exists && !t.wsh.running ? ' Ligue o WSH só depois: ele depende desse login.' : ''),
      primary: { id: 'create', label: 'Abrir o assistente' }
    };
  }
  if (t.isStackComplete) {
    return {
      ...base,
      status: 'running',
      tone: 'success',
      title: 'Ambiente local no ar',
      detail: missing.length ? `O banco e o WTA respondem. Não achei ${join(missing)} instalado.` : 'O banco responde e o WTA e o WSH estão ligados no Windows.',
      primary: t.wta.port ? { id: 'open-portal', label: 'Abrir o portal do WTA' } : undefined,
      secondary: [{ id: 'stop-stack', label: 'Parar WTA e WSH' }]
    };
  }

  const stopped = [t.oracle.exists && !t.oracle.running && 'o banco Oracle', t.wta.exists && !t.wta.running && 'o WTA', t.wsh.exists && !t.wsh.running && 'o WSH'].filter(Boolean) as string[];
  const anyRunning = t.oracle.running || t.wta.running || t.wsh.running;
  return {
    ...base,
    status: anyRunning ? 'partial' : 'stopped',
    tone: t.hasMissingDependency ? 'danger' : anyRunning ? 'warning' : 'info',
    title: t.hasMissingDependency ? 'O banco está parado, mas há serviços ligados' : stopped.length ? `Parado: ${join(stopped)}` : `Falta instalar ${join(missing)}`,
    detail:
      'Subir WinThor liga os serviços do Windows na ordem banco → WTA → WSH e espera cada um ficar pronto (o Hub precisa estar aberto como administrador). Vai depurar? Inicie o WTA pelo karaf.bat em vez do serviço: os dois usam as mesmas portas e não rodam juntos.',
    primary: stopped.length ? { id: 'start-stack', label: 'Subir WinThor' } : { id: 'create', label: 'Abrir o assistente' },
    secondary: stopped.length && !external && t.wta.exists && !t.wta.running ? [{ id: 'start-local-db', label: 'Subir só o banco (WTA pelo karaf.bat)' }] : []
  };
}
