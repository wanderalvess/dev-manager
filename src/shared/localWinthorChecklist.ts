/**
 * Conferência do ambiente WinThor local (Assistente do ambiente no modo Local, decisão 0006): o que está instalado,
 * o que falta e o que fazer, na ordem em que se monta (banco → WTA → WinThor → WSH → configuração). Lógica pura sobre o estado
 * já lido. Cada etapa diz quem faz e em que seção do guia "Montagem do ambiente WinThor" está o passo a passo.
 */

import { desktopInstalled, WINTHOR_DESKTOP_DIR, type LocalDesktopStatus } from './localWinthorDesktop';
import type { LocalServiceInfo, LocalWinthorStatus } from './localWinthorEnv';

export type LocalCheckState = 'ok' | 'warn' | 'fail' | 'info';
export type LocalCheckAction = 'open-downloads' | 'open-wta-setup' | 'open-801';

export interface LocalCheckItem {
  id: string;
  state: LocalCheckState;
  title: string;
  detail: string;
  /** `value`: no open-801, o serviço que a janela já abre procurando */
  action?: { id: LocalCheckAction; label: string; value?: string };
  /** Comando do PowerShell que resolve o item, para copiar: o Hub não o executa */
  command?: string;
  /** Seção do guia "Montagem do ambiente WinThor" que explica este item */
  manual?: string;
}

/** Quem faz a etapa: o Hub, a infraestrutura (por chamado) ou a própria pessoa. */
export type LocalCheckOwner = 'hub' | 'infra' | 'person';

export interface LocalCheckGroup {
  id: 'oracle' | 'wta' | 'desktop' | 'wsh' | 'after';
  title: string;
  owner: LocalCheckOwner;
  /** Seção do guia "Montagem do ambiente WinThor" */
  manual: string;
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

/** `desktop` é lido à parte, só com o assistente aberto. */
export function buildLocalChecklist(status: LocalWinthorStatus, desktop?: LocalDesktopStatus): LocalCheckGroup[] {
  const { oracle, wta, wsh } = status;

  const external = oracle.service ? undefined : oracle.external;
  const oracleItems: LocalCheckItem[] = [
    external
      ? external.reachable
        ? { id: 'oracle-external', state: 'ok', title: `Banco responde em ${external.host}:${external.port}`, detail: `Endereço configurado no ${external.from}. Não é um serviço deste Windows: está em container ou em outro servidor, e o Hub não liga nem para esse banco por aqui.` }
        : { id: 'oracle-external', state: 'warn', title: `O banco em ${external.host}:${external.port} não responde`, detail: `Endereço configurado no ${external.from}. Se está em container, ligue-o em Ambiente Docker; se é de outro servidor, confira a rede ou a VPN. O WTA só sobe direito com o banco no ar.` }
      : serviceItem('oracle-service', 'Banco', oracle.service, {
          detail: 'O Hub não instala o Oracle no Windows: peça por chamado à infraestrutura. Também serve o banco do Ambiente Docker ou de outro servidor: informe o endereço dele ao instalar o WTA.'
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
      detail: 'Use "Instalar o WTA", nesta tela. Precisa do banco respondendo. Se preferir as telas do instalador oficial, ele está na Central de Controle.',
      action: downloads('Abrir Downloads')
    })
  ];
  if (wta.service || wta.root) {
    wtaItems.push(
      wta.root
        ? { id: 'wta-root', state: 'ok', title: 'Pasta da instalação encontrada', detail: `${wta.root}${wta.httpPort ? ` · HTTP ${wta.httpPort}` : ''}${wta.sshPort ? ` · SSH ${wta.sshPort}` : ''}` }
        : { id: 'wta-root', state: 'warn', title: 'Pasta da instalação não encontrada', detail: 'Sem a pasta o Hub não sabe as portas do WTA. Informe a pasta do Karaf em Configurações › Karaf.' }
    );
    if (wta.root && !wta.httpPort) wtaItems.push({ id: 'wta-port', state: 'warn', title: 'Porta HTTP não identificada', detail: 'Não achei a porta no etc/ da instalação; o Hub não consegue esperar o portal responder nem abrir o portal.' });
    if (wta.artemis) {
      wtaItems.push(
        up(wta.artemis)
          ? { id: 'wta-artemis', state: 'ok', title: `Mensageria: serviço ${wta.artemis.name} em execução`, detail: '' }
          : { id: 'wta-artemis', state: 'warn', title: `Mensageria: serviço ${wta.artemis.name} parado`, detail: 'O instalador do WTA cria este serviço (ActiveMQ Artemis) para as filas de mensagens. Ligue-o no services.msc; o Hub não o liga.' }
      );
    }
    wtaItems.push(loginItem(wta));
    if (!up(wta.service) && wta.httpOpen) {
      wtaItems.push({ id: 'wta-outside', state: 'warn', title: `A porta ${wta.httpPort} responde com o serviço parado`, detail: 'O WTA está de pé pelo karaf.bat, ou um container usa a mesma porta. Enquanto isso o serviço WinThor não pode ser ligado: disputaria as portas.' });
    }
  }

  const wshItems: LocalCheckItem[] = [
    serviceItem('wsh-service', 'WSH', wsh.service, {
      detail: 'Use "Instalar o WSH", nesta tela, com o WTA já funcionando. Se preferir as telas do instalador oficial ("Winthor integracao core"), escolha a opção 1, instalação completa.',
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
  }
  wshItems.push(...routineServicesItems(status));

  return [
    { id: 'oracle', title: '1 · Banco Oracle', owner: 'infra', manual: 'oracle', items: oracleItems },
    { id: 'wta', title: '2 · Servidor WTA (WinThor Anywhere)', owner: 'hub', manual: 'wta-hub', items: wtaItems },
    { id: 'desktop', title: '3 · WinThor (menu no Windows)', owner: 'hub', manual: 'winthor-hub', items: desktopItems(desktop) },
    { id: 'wsh', title: '4 · Integração (WSH)', owner: 'hub', manual: 'wsh', items: wshItems },
    { id: 'after', title: '5 · Configurar a integração', owner: 'person', manual: '2650', items: [AFTER_2650, certificateItem(status), ...AFTER_ITEMS] }
  ];
}

/** O WinThor desktop: as rotinas 528, 529 e 530, usadas na configuração, são abertas nele. */
function desktopItems(desktop?: LocalDesktopStatus): LocalCheckItem[] {
  if (!desktop) return [{ id: 'desktop-files', state: 'info', title: 'WinThor: confira você', detail: `O Hub só confere ${WINTHOR_DESKTOP_DIR} no aplicativo desktop. As rotinas 528, 529 e 530 usadas na configuração são abertas nele.` }];
  const missing = [!desktop.menu && 'o menu (PCINF000.EXE)', !desktop.lib && 'as bibliotecas (Prod\\Lib)', !desktop.ini && 'o Winthor.ini'].filter(Boolean);
  const items: LocalCheckItem[] = [
    desktopInstalled(desktop)
      ? { id: 'desktop-files', state: 'ok', title: `WinThor encontrado em ${WINTHOR_DESKTOP_DIR}`, detail: 'Menu, bibliotecas e Winthor.ini no lugar.' }
      : {
          id: 'desktop-files',
          state: 'warn',
          title: missing.length === 3 ? `WinThor não está em ${WINTHOR_DESKTOP_DIR}` : 'WinThor incompleto',
          detail: `${missing.length === 3 ? '' : `Falta: ${missing.join(' e ')}. `}Use "Instalar o WinThor", nesta tela, com a pasta que o time compartilha.`
        }
  ];
  if (!desktop.menu) return items;
  if (desktop.oracleClient !== 'found') {
    items.push({ id: 'desktop-oci', state: 'warn', title: 'Falta o Oracle Client de 32 bits', detail: 'O menu do WinThor é de 32 bits e não abre sem ele. O client de 64 bits não serve. Peça por chamado.' });
  }
  items.push(
    desktop.startRunning
      ? { id: 'desktop-start', state: 'ok', title: 'WinThor Start em execução', detail: '' }
      : { id: 'desktop-start', state: 'warn', title: 'WinThor Start não respondeu', detail: 'É ele que abre as rotinas pelo Hub e pelo WTA. Instale pelo botão "Baixar do WTA" ou abra-o, se já está instalado.' },
    desktop.activatedAt
      ? { id: 'desktop-activation', state: 'ok', title: 'WinThor marcado como ativado', detail: '' }
      : { id: 'desktop-activation', state: 'info', title: 'Ativação do WinThor: por chamado', detail: 'Copie o texto do chamado em "Instalar o WinThor" e marque quando a infraestrutura avisar.' }
  );
  return items;
}

/** O que vem depois de instalar e o Hub não faz nem confere (só o certificado é conferido). */
const AFTER_2650: LocalCheckItem = { id: 'after-2650', state: 'info', title: 'Rotina 2650: menu, layouts, fluxos e parâmetros', detail: 'Cadastre a rotina no menu (529) e use o Assistente de Configuração dela com o WSH parado: layout não tem volta.', manual: '2650' };
const AFTER_ITEMS: LocalCheckItem[] = [
  { id: 'after-pdv', state: 'info', title: 'PDV Omni, só para quem vende pelo PDV', detail: 'É instalado pelo BUS, com ativação por máquina. O PDVSync precisa dele.', manual: 'pdv' },
  { id: 'after-sale', state: 'info', title: 'Primeira venda', detail: 'É a prova de que tudo conversa: do PDV até o WinThor.', manual: 'venda' }
];

/** Certificado dos serviços internos no Java que o WSH usa. */
function certificateItem({ wsh }: LocalWinthorStatus): LocalCheckItem {
  const base = { id: 'after-cert', manual: 'wsh' };
  const cert = wsh.certificate;
  if (!cert) return { ...base, state: 'info', title: 'Certificado sp01-ZEUS-CA: não deu para conferir', detail: 'O WSH usa esse certificado para falar com os serviços internos. O Hub não conseguiu ler o cacerts do Java do WSH: confira pelo guia.' };
  if (cert.found && !cert.expired) return { ...base, state: 'ok', title: 'Certificado sp01-ZEUS-CA está no Java do WSH', detail: `${cert.alias} · ${cert.cacerts}` };
  const quote = (value: string) => `"${value}"`;
  return {
    ...base,
    state: 'warn',
    title: cert.found ? 'O certificado sp01-ZEUS-CA do Java do WSH venceu' : 'Falta o certificado sp01-ZEUS-CA no Java do WSH',
    detail: `Sem ele, o WSH pode não conseguir falar com os serviços internos. ${cert.found ? 'Peça a versão nova ao time' : 'O arquivo fica no drive do time'}. Importe em ${cert.cacerts}, como administrador, e reinicie o WSH.${cert.keytool ? ' No comando, troque o caminho do certificado; ele mostra os dados e pede sua confirmação.' : ''}`,
    // O apelido muda quando já existe um vencido: o keytool recusa apelido repetido
    command: cert.keytool ? `& ${quote(cert.keytool)} -importcert -alias ${cert.found ? 'sp01-zeus-ca-novo' : 'sp01-zeus-ca'} -file "C:\\caminho\\sp01-ZEUS-CA.cer" -keystore ${quote(cert.cacerts)} -storepass changeit` : undefined
  };
}

/**
 * Configuração inicial do WTA (`/instalador`, no navegador): é ela que instala as rotinas e o login. Com a porta aberta
 * e sem login, não dá para saber de fora se falta essa etapa, se o WTA ainda carrega ou se travou: o texto diz as três.
 */
function loginItem({ httpOpen, loginReady }: LocalWinthorStatus['wta']): LocalCheckItem {
  const base = { id: 'wta-setup', manual: 'wta' };
  const action = { id: 'open-wta-setup' as const, label: 'Abrir a configuração' };
  if (!httpOpen) return { ...base, state: 'info', title: 'Configuração inicial do WTA: confiro com ele ligado', detail: 'Na primeira vez, o WTA pede uma configuração no navegador (/instalador), que instala as rotinas e o login.' };
  if (loginReady === undefined) return { ...base, state: 'info', title: 'Conferindo o login do WTA…', detail: '' };
  if (loginReady) return { ...base, state: 'ok', title: 'O login do WTA responde', detail: 'Entre no portal com o usuário e a senha do WinThor.' };
  return {
    ...base,
    state: 'warn',
    title: 'O WTA abriu, mas o login ainda não responde',
    detail: 'Primeira vez? Conclua a configuração inicial: confira as rotinas, atualize as dependências de banco listadas e clique em Instalar. Já concluiu? O WTA costuma levar de 5 a 10 minutos para carregar; passando disso, ele pode ter travado: reinicie-o.',
    action,
    manual: 'wta-login'
  };
}

/** Serviços da rotina 801 que a integração usa, pelas versões que o WTA baixou: os exigidos e os opcionais. */
function routineServicesItems({ wta }: LocalWinthorStatus): LocalCheckItem[] {
  const base = { id: 'wsh-services-801', manual: 'wsh' };
  const list = wta.routineServices;
  if (!list) return [{ ...base, state: 'info', title: 'Serviços da rotina 801: não deu para conferir', detail: 'O WSH precisa do winthor-integracao-2650 e do winthor-integracao-config, instalados pela rotina 801 do WTA. O Hub confere depois que o WTA estiver instalado e tiver subido uma vez.' }];
  // A 801 é uma tela do WTA: sem o login de pé, não há catálogo para ler
  const ready = wta.httpOpen && wta.loginReady === true;
  const install = (value: string) => (ready ? { id: 'open-801' as const, label: 'Instalar pela 801', value } : undefined);
  const wait = ready ? '' : ' O botão para instalar aparece aqui quando o login do WTA responder.';
  const found = (services: typeof list) => services.map((s) => `${s.name} ${s.versions[s.versions.length - 1]}`).join(' · ');

  const required = list.filter((s) => !s.optional);
  const missing = required.filter((s) => !s.versions.length).map((s) => s.name);
  const items: LocalCheckItem[] = [
    missing.length
      ? { ...base, state: 'warn', title: `Rotina 801: não achei ${missing.join(' nem ')}`, detail: `O WSH depende deles. Instale a última versão de produção do winthor-integracao-2650, que traz o winthor-integracao-config.${wait}`, action: install(missing[0]) }
      : { ...base, state: 'ok', title: 'Serviços da rotina 801 encontrados no WTA', detail: found(required) }
  ];
  for (const s of list.filter((o) => o.optional)) {
    const id = `${base.id}-${s.name}`;
    items.push(
      s.versions.length
        ? { ...base, id, state: 'ok', title: 'Serviço da rotina 2660 encontrado', detail: found([s]) }
        : { ...base, id, state: 'info', title: 'Rotina 2660 (opcional): serviço não instalado', detail: `Só para quem usa a 2660. Instale o ${s.name}.${wait}`, action: install(s.name) }
    );
  }
  return items;
}

/** Resumo para o topo do assistente. */
export function localChecklistSummary(groups: LocalCheckGroup[]): { fail: number; warn: number; text: string } {
  const all = groups.flatMap((g) => g.items);
  const fail = all.filter((i) => i.state === 'fail').length;
  const warn = all.filter((i) => i.state === 'warn').length;
  const text = fail ? `${fail} ${fail === 1 ? 'item falta instalar' : 'itens faltam instalar'}${warn ? ` e ${warn} ${warn === 1 ? 'pede' : 'pedem'} atenção` : ''}.` : warn ? `Banco, WTA e WSH instalados; ${warn} ${warn === 1 ? 'item pede' : 'itens pedem'} atenção.` : 'Banco, WTA e WSH instalados e em execução.';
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
