/**
 * Complementos do ambiente local para quem trabalha com a integração do PDV (decisão 0006): SiTef de demonstração,
 * Servidor de Faturamento (2099) e serviços do PDVSync. Os pacotes não têm endereço público: a pessoa aponta o
 * arquivo que recebeu e o Hub instala sem telas. Lógica pura; quem extrai e executa é o LocalExtrasService.
 */

export type LocalExtraId = 'sitef' | 'faturamento' | 'pdvsync';

export interface LocalExtraInfo {
  id: LocalExtraId;
  name: string;
  /** O que a pessoa escolhe no disco */
  fileHint: string;
  extensions: string[];
  /** Padrões (nome ou nome de exibição) dos serviços do Windows que indicam que está instalado */
  servicePatterns: string[];
  /** O que o Hub faz, para o texto da confirmação */
  action: string;
  /** O que fica por conta da pessoa depois */
  after: string[];
}

/** O pacote do PDVSync tem esta pasta fixa nos próprios scripts e serviços; não é uma escolha do Hub. */
export const PDVSYNC_ROOT = 'C:\\PdvSync';
export const PDVSYNC_ENV_VARS = ['DOTNET_ENVIRONMENT', 'ASPNETCORE_ENVIRONMENT', 'LOGCENTRAL_LOGIN', 'LOGCENTRAL_SENHA', 'LOGCENTRAL_URL'];

export const LOCAL_EXTRAS: LocalExtraInfo[] = [
  {
    id: 'faturamento',
    name: 'Servidor de Faturamento (2099)',
    fileHint: 'instaladorservidorfaturamento.exe ou o .zip com ele',
    extensions: ['exe', 'zip'],
    servicePatterns: ['*Faturamento*'],
    action: 'roda o instalador sem telas, com as opções padrão dele',
    after: ['Precisa do WinThor e do WTA já instalados.', 'No Gerenciamento de Carga, selecione o caixa e clique em Atualizar Estruturas do Banco.', 'O servidor de faturamento tem que estar ativo para as vendas do PDV integrarem.']
  },
  {
    id: 'sitef',
    name: 'SiTef de demonstração',
    fileHint: 'SiTef_S...msi ou o .zip com ele',
    extensions: ['msi', 'zip'],
    servicePatterns: ['*SiTef*'],
    action: 'roda o instalador (.msi) sem telas, com as opções padrão dele',
    after: [
      'Peça o token de licença (é por máquina) ao responsável do time.',
      'Abra o Configurador do SiTef como administrador e informe o token.',
      'Abra o SiTef Demonstração pelo menu Iniciar e deixe as janelas dele abertas.',
      'No banco do PDV, aponte os parâmetros de TEF para 127.0.0.1 conforme o guia de configuração do ambiente.'
    ]
  },
  {
    id: 'pdvsync',
    name: 'Serviços do PDVSync',
    fileHint: 'PdvSync.7z ou PDVSync-Client-....zip',
    extensions: ['7z', 'zip'],
    servicePatterns: ['PDVSync*', 'pdvsync*'],
    action: `copia o pacote para ${PDVSYNC_ROOT} e roda o roteiro de serviços dele (instala_servicos.bat ou servicos.bat), que cria e liga os serviços e baixa as dependências do serviço de controle (npm install)`,
    after: [
      `Confira as variáveis de ambiente do Windows: ${PDVSYNC_ENV_VARS.join(', ')} (os valores vêm do time do Sync).`,
      'Peça o inquilino ao time do Sync e grave na tabela loja do banco do PDV.',
      'Se o time usar a baixa por function, mude RecebeDadosJson para SIM no appSettings do PDVSync.Client.Servico.Down.'
    ]
  }
];

export const localExtra = (id: LocalExtraId) => LOCAL_EXTRAS.find((e) => e.id === id);

const ext = (file: string) => (/\.([a-z0-9]+)$/i.exec(file)?.[1] ?? '').toLowerCase();

/** O arquivo escolhido serve para o complemento? */
export function isExtraFile(id: LocalExtraId, file: string): boolean {
  return Boolean(localExtra(id)?.extensions.includes(ext(file)));
}

/** Precisa abrir o arquivo (zip/7z) antes de instalar? */
export function extraNeedsExtract(id: LocalExtraId, file: string): boolean {
  return id === 'pdvsync' || ext(file) === 'zip';
}

/** Padrão do instalador dentro do zip. */
export function extraInnerPattern(id: LocalExtraId): string {
  return id === 'sitef' ? '*.msi' : '*.exe';
}

export interface ExtraCommand {
  file: string;
  args: string[];
  /** Códigos de saída que contam como sucesso */
  okCodes: number[];
}

/** Linha de comando da instalação sem telas (msiexec para .msi; opções do Inno Setup para o Faturamento). */
export function extraInstallCommand(id: 'sitef' | 'faturamento', installer: string, logFile: string): ExtraCommand {
  if (id === 'sitef') return { file: 'msiexec.exe', args: ['/i', installer, '/qn', '/norestart', '/l*v', logFile], okCodes: [0, 3010] };
  return { file: installer, args: ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', `/LOG=${logFile}`], okCodes: [0] };
}

/** Versão principal de "v16.9.1" (node -v). */
export function nodeMajor(output: string): number | undefined {
  const m = /v?(\d+)\.\d+/.exec(output.trim());
  return m ? Number(m[1]) : undefined;
}

/** Há runtime .NET 6 na saída de `dotnet --list-runtimes`? */
export function hasDotnet6(output: string): boolean {
  return /^Microsoft\.(NETCore|AspNetCore)\.App 6\./m.test(output);
}

export interface PdvSyncPrereqs {
  node?: number;
  dotnet6: boolean;
  rootExists: boolean;
  missingEnv: string[];
}

/** O que impede instalar o PDVSync agora (lista vazia = pode). */
export function pdvSyncBlockers(p: PdvSyncPrereqs): string[] {
  const out: string[] = [];
  if (p.rootExists) out.push(`A pasta ${PDVSYNC_ROOT} já existe. Para reinstalar, rode o servicos-delete.bat dela como administrador e apague a pasta.`);
  if (!p.node) out.push('Instale o Node.js 16 ou superior (nodejs.org) e abra o Hub de novo.');
  else if (p.node < 16) out.push(`O Node.js instalado é o ${p.node}; o PDVSync pede o 16 ou superior.`);
  if (!p.dotnet6) out.push('Instale o .NET 6 (runtime ASP.NET Core) e abra o Hub de novo.');
  return out;
}

export interface LocalExtraStatus {
  id: LocalExtraId;
  services: { name: string; displayName?: string; state: string }[];
  /** Só do PDVSync */
  prereqs?: PdvSyncPrereqs;
}

export interface LocalExtrasStatusResult {
  success: boolean;
  isAdmin?: boolean;
  extras?: LocalExtraStatus[];
  error?: string;
}

export interface LocalExtraInstallResult {
  success: boolean;
  exitCode?: number;
  logTail?: string;
  error?: string;
}

export interface LocalExtraProgress {
  id: LocalExtraId;
  message: string;
}
