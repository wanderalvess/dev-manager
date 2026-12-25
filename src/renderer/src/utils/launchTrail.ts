import type { KarafWtaStatusResult } from '../../../shared/types';
import type { RoutineLaunchOutcomeKind } from '../../../shared/winthorStartLog';
import { canLaunchDirect, DEFAULT_WTA_URL, type LaunchFeedback } from './routinesPageUtils';

export type TrailState = 'idle' | 'ok' | 'busy' | 'warn' | 'fail';
export interface TrailStep {
  id: 'wta' | 'database' | 'start' | 'routine';
  label: string;
  state: TrailState;
  text: string;
}
export type LaunchAction = 'retry' | 'direct' | 'objects' | 'version' | 'download-start' | 'recheck' | 'winthor' | 'settings';
export interface LaunchHelp {
  title: string;
  detail: string;
  steps: string[];
  actions: LaunchAction[];
  /** Linha original do log do WinThor Start, ou o texto do aviso na tela */
  raw?: { from: string; text: string };
  /** Texto pronto para o chamado, quando quem resolve é a infraestrutura */
  ticket?: string;
}

export interface TrailInput {
  /** Nome do arquivo: um .PC só abre pelo WinThor Start */
  fileName: string;
  karaf: KarafWtaStatusResult | null;
  startEnabled: boolean;
  phase: 'idle' | 'checking' | 'launching';
  feedback: LaunchFeedback | null;
}

/** O instalador do WinThor Start que o próprio WTA publica para os terminais. */
export const winthorStartInstallerUrl = (wtaUrl?: string) => `${(wtaUrl || DEFAULT_WTA_URL).replace(/\/+$/, '')}/winthor/launcher/v1/winthor-start.exe`;

const isPackage = (name: string) => /\.pc$/i.test(name);
const seconds = (ms = 0) => `${Math.max(1, Math.round(ms / 1000))} s`;

type ProblemKind = Exclude<RoutineLaunchOutcomeKind, 'opened' | 'loaded'>;
const problemOf = (feedback: LaunchFeedback): ProblemKind | undefined => {
  const kind = feedback.outcome?.kind;
  return kind === 'opened' || kind === 'loaded' ? undefined : kind;
};

/** Etapa em que cada desfecho do log parou */
const STOPPED_AT: Record<ProblemKind, TrailStep['id']> = {
  notice: 'routine',
  closed: 'routine',
  'missing-file': 'routine',
  session: 'wta',
  dependencies: 'database',
  'oracle-client': 'database',
  oracle: 'database',
  'network-dir': 'start',
  crash: 'start',
  'file-in-use': 'routine',
  failed: 'routine'
};

const ORDER: TrailStep['id'][] = ['wta', 'database', 'start', 'routine'];
const LABELS: Record<TrailStep['id'], string> = { wta: 'Sessão no WTA', database: 'Banco', start: 'WinThor Start', routine: 'Rotina' };
const FAIL_TEXT: Record<TrailStep['id'], string> = { wta: 'Sessão recusada', database: 'Parou aqui', start: 'Parou aqui', routine: 'Não abriu' };

function stoppedAt(feedback: LaunchFeedback): TrailStep['id'] {
  if (feedback.karafOffline || feedback.authFailed) return 'wta';
  if (feedback.winthorStartOffline || /^WINTHOR_START_(?!NOT_OPENED)|^PACKAGE_NEEDS/.test(feedback.error ?? '')) return 'start';
  const kind = problemOf(feedback);
  return kind ? STOPPED_AT[kind] : 'routine';
}

/** As quatro etapas da abertura, com o que se sabe agora. Nunca diz "aberta" sem a janela da rotina ter sido vista. */
export function buildLaunchTrail({ fileName, karaf, startEnabled, phase, feedback }: TrailInput): TrailStep[] {
  const make = (states: Record<TrailStep['id'], [TrailState, string]>): TrailStep[] => ORDER.map((id) => ({ id, label: LABELS[id], state: states[id][0], text: states[id][1] }));

  if (feedback && phase === 'idle') {
    if (feedback.success) {
      if (feedback.fallbackDirect) return make({ wta: ['idle', 'Não usada'], database: ['idle', 'Não conferido'], start: ['idle', 'Não usado'], routine: ['ok', 'Aberta direto'] });
      const { outcome } = feedback;
      const routine: [TrailState, string] =
        outcome?.kind === 'opened' ? ['ok', `Aberta em ${seconds(feedback.elapsedMs)}`]
        : outcome?.kind === 'notice' ? ['warn', 'Parou num aviso']
        : ['warn', outcome ? 'Iniciada, janela não confirmada' : 'Pedido enviado, sem confirmação'];
      return make({
        wta: ['ok', 'Sessão criada'],
        database: outcome ? ['ok', 'Sem pendências'] : ['idle', 'Não confirmado'],
        start: ['ok', 'Pedido aceito'],
        routine
      });
    }
    const stop = ORDER.indexOf(stoppedAt(feedback));
    // Antes da etapa que parou, só conta como certo o que o WinThor Start chegou a usar
    const passed = (id: TrailStep['id']) => Boolean(feedback.outcome) || (id === 'wta' && /^WINTHOR_START_/.test(feedback.error ?? ''));
    return ORDER.map((id, i): TrailStep => {
      const base = { id, label: LABELS[id] };
      if (i === stop) return { ...base, state: 'fail', text: feedback.karafOffline ? 'WTA não responde' : FAIL_TEXT[id] };
      // O desfecho veio do log dele: recebeu o pedido, mesmo quando a causa é a sessão ou o banco
      if (id === 'start' && feedback.outcome) return { ...base, state: 'ok', text: 'Recebeu o pedido' };
      if (i > stop) return { ...base, state: 'idle', text: 'Não chegou aqui' };
      return passed(id) ? { ...base, state: 'ok', text: 'Passou' } : { ...base, state: 'idle', text: 'Sem confirmação' };
    });
  }

  if (phase === 'checking') return make({ wta: karaf?.online ? ['ok', 'WTA respondendo'] : ['idle', 'Aguardando'], database: ['busy', 'Conferindo…'], start: ['idle', 'Aguardando'], routine: ['idle', 'Aguardando'] });
  if (phase === 'launching') {
    return startEnabled
      ? make({ wta: ['busy', 'Sessão pedida'], database: ['idle', 'Confirma ao abrir'], start: ['busy', 'Abrindo…'], routine: ['idle', 'Aguardando'] })
      : make({ wta: ['idle', 'Não usada'], database: ['idle', 'Não conferido'], start: ['idle', 'Desativado'], routine: ['busy', 'Abrindo…'] });
  }

  const running = karaf?.winthorStart?.running;
  const start: [TrailState, string] = !startEnabled
    ? [isPackage(fileName) ? 'warn' : 'idle', 'Desativado nas Configurações']
    : running === undefined
      ? ['idle', 'Conferindo…']
      : running
        ? ['ok', `No ar na porta ${karaf?.winthorStart?.port}`]
        : isPackage(fileName) ? ['fail', 'Não encontrado'] : ['warn', 'Não encontrado; abre direto'];
  return make({
    wta: !karaf ? ['idle', 'Conferindo…'] : karaf.online ? ['ok', 'WTA respondendo'] : [startEnabled ? 'fail' : 'idle', 'WTA não responde'],
    database: ['idle', 'Confere ao abrir'],
    start,
    routine: ['idle', 'Fechada']
  });
}

const START_MISSING: LaunchHelp = {
  title: 'O WinThor Start não está instalado ou não está em execução',
  detail: 'É ele que abre as rotinas nesta máquina.',
  steps: ['Baixe o instalador publicado pelo seu próprio WTA (abre no navegador).', 'Conclua as telas do instalador.', 'Clique em Verificar de novo.'],
  actions: ['download-start', 'recheck']
};

const ORACLE_CLIENT_TICKET = [
  'Solicito a instalação do Oracle Client de 32 bits nesta máquina.',
  '',
  'As rotinas do WinThor não abrem: o WinThor Start registra "Invalid Oracle Home".',
  'O client precisa ser de 32 bits, com o tnsnames.ora apontando para o banco do ambiente.'
].join('\n');

const missingFileTicket = (file: string) => [
  `Solicito a cópia do arquivo ${file} na pasta do WinThor desta máquina.`,
  '',
  `A rotina não abre: o Windows informa que ${file} não foi encontrado.`,
  'Essas bibliotecas costumam ficar em Prod\\Lib; peço a pasta completa, da mesma versão do ambiente.'
].join('\n');

const OUTCOME_HELP: Record<ProblemKind, Omit<LaunchHelp, 'raw'>> = {
  notice: { title: 'A rotina iniciou e mostrou um aviso', detail: 'Pode ser só uma pergunta ou o motivo de ela não abrir. O texto está na janela da própria rotina.', steps: ['Leia o aviso na tela da rotina.', 'Se disser "Acesso não permitido" e citar V_$SESS_INFO, crie a view pela rotina 500: DBA, Views, View Sessao Winthor. Ela pede a senha do SYS.', 'Se citar PC-0060 (ID do banco não confere), o ambiente precisa ser ativado: abra o chamado com o ID e o código do cliente que aparecem no aviso.', 'Se citar outro objeto que não existe no banco, atualize-o em Objetos de banco (814).', 'Feche o aviso e a rotina antes de tentar de novo, para não ficar com duas abertas.'], actions: ['retry', 'objects'] },
  closed: { title: 'A rotina iniciou e fechou em seguida', detail: 'O WinThor Start carregou a rotina, mas ela não ficou aberta.', steps: ['Tente abrir de novo e leia o aviso que aparecer.', 'Se fechar sem mostrar nada, troque a versão da rotina.'], actions: ['retry', 'version'] },
  'missing-file': { title: 'Falta um arquivo que a rotina usa', detail: '', steps: ['Feche o erro do Windows na tela.', 'Peça o arquivo por chamado, com o texto pronto abaixo.', 'Tente abrir de novo.'], actions: ['retry'] },
  dependencies: { title: 'O banco está atrás do que esta rotina exige', detail: '', steps: ['Atualize os objetos em Objetos de banco (814).', 'Volte e abra a rotina de novo.'], actions: ['objects', 'retry'] },
  'file-in-use': {
    title: 'O pacote da rotina está em uso ou corrompido',
    detail: 'O WinThor Start não conseguiu atualizar a cópia que ele abre.',
    steps: ['Feche as janelas abertas desta rotina.', 'Tente abrir de novo.', 'Se repetir, baixe a versão outra vez em Trocar a versão.'],
    actions: ['retry', 'version']
  },
  session: { title: 'O WTA não entregou todos os dados da sessão', detail: 'O WinThor Start recebeu o pedido sem token, matrícula ou dados do banco.', steps: ['Confira o usuário e a senha do WTA nas Configurações.', 'Confira se esse usuário tem matrícula no WinThor.', 'Tente abrir de novo.'], actions: ['settings', 'retry'] },
  'network-dir': { title: 'O diretório de rede do WinThor está vazio ou errado', detail: 'O WinThor Start não sabe em que pasta estão as rotinas.', steps: ['No WinThor, confira a pasta do sistema cadastrada para a filial.', 'Confira se essa pasta abre no Explorador de Arquivos.', 'Tente abrir de novo.'], actions: ['retry'] },
  'oracle-client': {
    title: 'Falta o Oracle Client de 32 bits neste computador',
    detail: 'As rotinas do WinThor são de 32 bits e precisam dele para acessar o banco. O client de 64 bits não serve.',
    steps: ['Peça a instalação por chamado, com o texto pronto abaixo.', 'Depois de instalado, feche o WinThor Start no ícone ao lado do relógio e abra de novo.', 'Tente abrir a rotina.'],
    actions: ['retry', 'winthor'],
    ticket: ORACLE_CLIENT_TICKET
  },
  oracle: { title: 'O banco recusou ou derrubou a conexão', detail: 'O pedido chegou ao WinThor Start, mas a rotina não conseguiu usar o banco.', steps: ['Confira se o banco está no ar no Ambiente WinThor.', 'Se ele acabou de reiniciar, espere um minuto.', 'Tente abrir de novo.'], actions: ['retry', 'winthor'] },
  crash: { title: 'O WinThor Start teve um erro interno', detail: 'Costuma se resolver ao reiniciar o programa.', steps: ['Feche o WinThor Start no ícone ao lado do relógio e abra de novo.', 'Tente abrir a rotina.', 'Se só esta rotina falhar, troque a versão dela.'], actions: ['retry', 'version'] },
  failed: { title: 'O WinThor Start não conseguiu carregar a rotina', detail: 'O motivo que ele registrou está abaixo.', steps: ['Leia o motivo registrado.', 'Tente abrir de novo.', 'Se repetir, troque a versão da rotina.'], actions: ['retry', 'version'] }
};

/** O que fazer agora, ou `null` quando não há nada a resolver. */
export function launchHelp({ fileName, karaf, startEnabled, phase, feedback }: TrailInput): LaunchHelp | null {
  if (phase !== 'idle') return null;
  if (!feedback) return startEnabled && karaf?.winthorStart?.running === false && isPackage(fileName) ? START_MISSING : null;
  if (feedback.success && !problemOf(feedback)) return null;

  const direct: LaunchAction[] = canLaunchDirect(feedback) && !isPackage(fileName) ? ['direct'] : [];
  if (feedback.karafOffline) return { title: 'O WTA não está respondendo', detail: feedback.message, steps: ['Ligue o WTA no Ambiente WinThor e espere o login responder.', 'Tente abrir de novo.'], actions: ['winthor', 'retry', ...direct] };
  if (feedback.authFailed) return { title: 'O WTA recusou a sessão', detail: feedback.message, steps: ['Confira o usuário e a senha do WTA nas Configurações.', 'Tente abrir de novo.'], actions: ['settings', 'retry', ...direct] };
  const { outcome } = feedback;
  const kind = problemOf(feedback);
  if (outcome && kind) {
    const help = OUTCOME_HELP[kind];
    const [first] = outcome.objects ?? [];
    if (kind === 'dependencies') return { ...help, detail: first ? `Precisam ser atualizados: ${outcome.objects!.join(', ')}.` : help.detail };
    const raw = outcome.detail ? { from: kind === 'notice' || kind === 'missing-file' ? 'Aviso na tela' : 'WStart.log', text: outcome.detail } : undefined;
    if (kind === 'missing-file' && first) return { ...help, title: `Falta o arquivo ${first}`, detail: 'O Windows não encontrou uma biblioteca que a rotina usa.', ticket: missingFileTicket(first), raw };
    return { ...help, raw };
  }
  if (feedback.error === 'PACKAGE_NEEDS_WINTHOR_START') {
    return startEnabled ? START_MISSING : { title: 'Este pacote só abre pelo WinThor Start', detail: 'O WinThor Start está desativado, e não há um .EXE ao lado para abrir direto.', steps: ['Ative o WinThor Start nas Configurações.', 'Tente abrir de novo.'], actions: ['settings', 'retry'] };
  }
  if (feedback.error === 'WINTHOR_START_TIMEOUT') return { title: 'O WinThor Start demorou demais para responder', detail: 'A rotina ainda pode abrir. Olhe a barra de tarefas antes de tentar de novo.', steps: ['Espere mais um pouco.', 'Se nada abrir, reinicie o WinThor Start.', 'Tente abrir de novo.'], actions: ['retry', 'recheck'] };
  return { title: 'A rotina não abriu', detail: feedback.message, steps: ['Confira o motivo acima.', 'Tente abrir de novo.'], actions: ['retry', ...direct] };
}
