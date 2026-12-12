/**
 * Conferência do ambiente WinThor local (Assistente do ambiente no modo Local, decisão 0006): o que está instalado,
 * o que falta e o que fazer, na ordem em que se monta (banco → WTA → WSH). Lógica pura sobre o estado já lido.
 */

import type { LocalServiceInfo, LocalWinthorStatus } from './localWinthorEnv';

export type LocalCheckState = 'ok' | 'warn' | 'fail' | 'info';
export type LocalCheckAction = 'open-downloads';

export interface LocalCheckItem {
  id: string;
  state: LocalCheckState;
  title: string;
  detail: string;
  action?: { id: LocalCheckAction; label: string };
}

export interface LocalCheckGroup {
  id: 'oracle' | 'wta' | 'wsh';
  title: string;
  items: LocalCheckItem[];
}

/** Onde a TOTVS publica os instaladores do WTA e do WSH (pede login). */
export const LOCAL_DOWNLOADS_URL = 'https://centraldecontrole.pcinformatica.com.br/#/main-suporte/downloads';

const up = (s?: LocalServiceInfo) => s?.state === 'RUNNING';
const downloads = (label: string) => ({ id: 'open-downloads' as const, label });

function serviceItem(id: string, what: string, service: LocalServiceInfo | undefined, missing: Omit<LocalCheckItem, 'id' | 'state' | 'title'>): LocalCheckItem {
  if (!service) return { id, state: 'fail', title: `${what}: serviço não encontrado`, ...missing };
  return up(service)
    ? { id, state: 'ok', title: `${what}: serviço ${service.name} em execução`, detail: '' }
    : { id, state: 'warn', title: `${what}: serviço ${service.name} parado`, detail: 'Instalado, mas parado. Ligue pelo cartão ou por Subir WinThor.' };
}

export function buildLocalChecklist(status: LocalWinthorStatus): LocalCheckGroup[] {
  const { oracle, wta, wsh } = status;

  const oracleItems: LocalCheckItem[] = [
    serviceItem('oracle-service', 'Banco', oracle.service, {
      detail: 'Procurei um serviço OracleService<SID>. A instalação do Oracle é feita pela infraestrutura (chamado); o Hub não instala o banco.'
    })
  ];
  if (oracle.service) {
    oracleItems.push(
      serviceItem('oracle-listener', 'Listener', oracle.listener, { detail: 'Não achei um serviço terminado em TNSListener. Sem o listener, o WTA e o WSH não conectam no banco.' })
    );
  }
  oracleItems.push(
    !oracle.tnsnamesPath
      ? { id: 'tnsnames', state: 'info', title: 'tnsnames.ora não informado', detail: 'As conexões de banco do time ficam no tnsnames.ora. Informe o caminho em Configurações (busque por tnsnames) para o Hub usar os mesmos aliases.' }
      : oracle.tnsnamesFound
        ? { id: 'tnsnames', state: 'ok', title: 'tnsnames.ora encontrado', detail: oracle.tnsnamesPath }
        : { id: 'tnsnames', state: 'warn', title: 'tnsnames.ora não está no caminho informado', detail: `${oracle.tnsnamesPath} · corrija em Configurações (busque por tnsnames).` }
  );

  const wtaItems: LocalCheckItem[] = [
    serviceItem('wta-service', 'WTA', wta.service, {
      detail: 'Instale em "Instalar o WTA", aqui embaixo, ou pelo instalador "WinThor Anywhere" (Central de Controle → Downloads). Ele pede a conexão do banco (TNS ou host/porta) e as portas, e cria o serviço WinThor.',
      action: downloads('Abrir Downloads')
    })
  ];
  if (wta.service || wta.root) {
    wtaItems.push(
      wta.root
        ? { id: 'wta-root', state: 'ok', title: 'Pasta da instalação encontrada', detail: `${wta.root}${wta.httpPort ? ` · HTTP ${wta.httpPort}` : ''}${wta.sshPort ? ` · SSH ${wta.sshPort}` : ''}` }
        : { id: 'wta-root', state: 'warn', title: 'Pasta da instalação não encontrada', detail: 'Sem a pasta o Hub não sabe as portas do WTA. Informe a pasta do Karaf em Configurações → Karaf.' }
    );
    if (wta.root && !wta.httpPort) wtaItems.push({ id: 'wta-port', state: 'warn', title: 'Porta HTTP não identificada', detail: 'Não achei a porta no etc/ da instalação; o Hub não consegue esperar o portal responder nem abrir o portal.' });
    if (!up(wta.service) && wta.httpOpen) {
      wtaItems.push({ id: 'wta-outside', state: 'warn', title: `A porta ${wta.httpPort} responde com o serviço parado`, detail: 'O WTA está de pé pelo karaf.bat, ou um container usa a mesma porta. Enquanto isso o serviço WinThor não pode ser ligado: disputaria as portas.' });
    }
  }

  const wshItems: LocalCheckItem[] = [
    serviceItem('wsh-service', 'WSH', wsh.service, {
      detail: 'Instale pelo instalador "Winthor integracao core" (Central de Controle → Downloads), opção 1 (instalação completa). Antes, o WTA precisa estar funcionando.',
      action: downloads('Abrir Downloads')
    })
  ];
  if (wsh.service || wsh.root) {
    wshItems.push(
      wsh.root
        ? wsh.dbUrl
          ? wsh.dbReachable === false
            ? { id: 'wsh-db', state: 'warn', title: 'O banco da conexão do WSH não responde', detail: `${wsh.dbUrl}: ninguém atende nesse host e porta. Com o banco fora do ar o WSH fica no log em "Banco de dados indisponível. Tentativa n/2880". Ligue o banco ou acerte db.datasource.url em ${wsh.root}\\dbConfig.properties (a porta do Oracle em Docker/WSL costuma ser outra que 1521) e reinicie o WSH.` }
            : { id: 'wsh-db', state: 'ok', title: 'Conexão do banco configurada', detail: wsh.dbUrl }
          : { id: 'wsh-db', state: 'warn', title: 'dbConfig.properties sem a URL do banco', detail: `Confira db.datasource.url em ${wsh.root}\\dbConfig.properties (SID usa ":", SERVICE_NAME usa "/").` }
        : { id: 'wsh-root', state: 'info', title: 'Pasta do WSH não encontrada', detail: 'Procurei winthor-integracao-core ao lado da pasta do WTA. Sem ela o Hub não mostra a conexão do banco nem o log do WSH.' }
    );
    if (wsh.logFile) wshItems.push({ id: 'wsh-log', state: 'info', title: 'Log do WSH', detail: wsh.logFile });
    if (up(wsh.service) && !(up(wta.service) || wta.httpOpen)) {
      wshItems.push({ id: 'wsh-no-wta', state: 'warn', title: 'O WSH está ligado sem o WTA', detail: 'O WSH depende do WTA no ar. Ligue o WTA (ou pare o WSH até lá).' });
    }
    wshItems.push({
      id: 'wsh-services-801',
      state: 'info',
      title: 'Serviços da rotina 801 (conferência manual)',
      detail: 'O WSH precisa do winthor-integracao-2650 e do winthor-integracao-config instalados pela rotina 801 do WTA. O Hub ainda não confere isso no ambiente local.'
    });
  }

  return [
    { id: 'oracle', title: '1 · Banco Oracle', items: oracleItems },
    { id: 'wta', title: '2 · Servidor WTA (WinThor Anywhere)', items: wtaItems },
    { id: 'wsh', title: '3 · WinThor Hub (WSH)', items: wshItems }
  ];
}

/** Resumo para o topo do assistente. */
export function localChecklistSummary(groups: LocalCheckGroup[]): { fail: number; warn: number; text: string } {
  const all = groups.flatMap((g) => g.items);
  const fail = all.filter((i) => i.state === 'fail').length;
  const warn = all.filter((i) => i.state === 'warn').length;
  const text = fail ? `${fail} ${fail === 1 ? 'item falta instalar' : 'itens faltam instalar'}${warn ? ` e ${warn} ${warn === 1 ? 'pede' : 'pedem'} atenção` : ''}.` : warn ? `Tudo instalado; ${warn} ${warn === 1 ? 'item pede' : 'itens pedem'} atenção.` : 'Tudo instalado e em execução.';
  return { fail, warn, text };
}

/** Passo a passo de atualizar o WSH local (TDN: opção 3 do instalador troca só o jar e mantém a configuração). */
export const LOCAL_WSH_UPDATE_STEPS = [
  'Baixe o instalador da versão nova ("Winthor integracao core", Central de Controle → Downloads).',
  'Pare o serviço do WSH (botão Parar do cartão WinThor Hub).',
  'Execute o instalador e, no passo 3, escolha a opção 3 "Realizar atualização da versão": troca só o .jar e mantém o dbConfig.properties.',
  'Ao terminar, o instalador já deixa o WSH iniciado como serviço. Confira no cartão.',
  'Se a versão pedir layouts novos (rotina 2650 → Assistente de atualização), pare o WSH de novo antes: layout não se atualiza com o serviço no ar e não tem volta.'
];
