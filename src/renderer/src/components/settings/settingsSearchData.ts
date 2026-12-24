import type { AppPageId } from '../../utils/appPages';
import type { SettingsTab } from './settingsSections';

export type { SettingsTab };

export interface SettingsSearchEntry {
  id: string;
  tab: SettingsTab;
  /** O mesmo nome que o campo ou cartão tem na tela, curto o bastante para caber em uma linha do resultado. */
  label: string;
  keywords: string;
  /** Ajuste que mora em outra tela: escolher o resultado abre a página em vez da seção. */
  page?: AppPageId;
}

/** Índice curado de campos-chave para a busca da tela de Configurações (não cobre 100% dos campos). */
export const SETTINGS_SEARCH_INDEX: SettingsSearchEntry[] = [
  { id: 'field-appPath', tab: 'routines', label: 'Pasta das rotinas', keywords: 'app path diretorio pasta rotinas binarios executaveis prod' },
  { id: 'field-karafPath', tab: 'karaf', label: 'Pasta do Karaf', keywords: 'karaf path diretorio pasta osgi apache' },
  { id: 'field-jdkPath', tab: 'dirs', label: 'Java (JDK)', keywords: 'jdk java path diretorio pasta' },
  { id: 'field-intellijPath', tab: 'dirs', label: 'Editor de código', keywords: 'intellij ide editor idea executavel vscode' },
  { id: 'field-projectsPath', tab: 'dirs', label: 'Pasta dos projetos', keywords: 'projetos path diretorio workspace repositorios git' },
  { id: 'field-tautProjectPath', tab: 'quality', label: 'Pasta do projeto de testes', keywords: 'testes cypress automacao automatizados e2e taut qa path diretorio pasta zephyr' },
  { id: 'field-tautKeyPrefix', tab: 'quality', label: 'Prefixo das chaves do Zephyr', keywords: 'taut zephyr chave prefixo cenario cypress csv intake cobertura' },
  { id: 'field-wtaLogin', tab: 'routines', label: 'Usuário do WTA', keywords: 'wta login usuario winthor automatico' },
  { id: 'field-wtaPassword', tab: 'routines', label: 'Senha do WTA', keywords: 'wta senha password hash winthor' },
  { id: 'field-wtaAuthToken', tab: 'routines', label: 'Cookie do WTA (suukie)', keywords: 'wta cookie token suukie sessao autenticacao' },
  { id: 'field-ccw', tab: 'routines', label: 'Central de Controle WinThor (CCW)', keywords: 'ccw central controle winthor download atualizar rotina versao url cookie auth token' },
  { id: 'field-wtaUrl', tab: 'routines', label: 'Endereço do portal WTA', keywords: 'wta portal endereco url porta 8889 web winthor' },
  {
    id: 'field-azureRoutines',
    tab: 'routines',
    label: 'Rotinas pelo Azure DevOps',
    keywords: 'azure devops rotinas organizacao projeto pdv branch ramo ciclos compilados pasta winthor'
  },
  { id: 'field-karafWsl', tab: 'karaf', label: 'Onde o Karaf roda', keywords: 'karaf wsl linux ubuntu debian ambiente execucao docker container windows' },
  { id: 'field-karafUser', tab: 'karaf', label: 'Usuário do Karaf', keywords: 'karaf usuario ssh client.bat' },
  { id: 'field-karafPass', tab: 'karaf', label: 'Senha do Karaf', keywords: 'karaf senha password ssh' },
  { id: 'field-apmInstrumentation', tab: 'karaf', label: 'Telemetria do Karaf', keywords: 'telemetria apm opentelemetry otel javaagent agente traces karaf logs' },
  { id: 'field-tokens', tab: 'tokens', label: 'Jira, Confluence e Zephyr', keywords: 'jira confluence zephyr token tokens pat api email url credencial integracao cadastro unico cypress' },
  { id: 'field-assistant-connect', tab: 'tokens', label: 'Conectar ao assistente', keywords: 'mcp assistente ia copilot claude code vscode intellij conectar registrar hub-manager ferramentas somente leitura' },
  { id: 'field-azure', tab: 'azure', label: 'Token, pull requests e artefatos', keywords: 'azure devops git token pat pull request branch artefatos pipeline pasta' },
  { id: 'field-services', tab: 'debug', label: 'Serviços Windows', keywords: 'servicos windows service monitorado parar iniciar' },
  { id: 'field-processes', tab: 'debug', label: 'Processos para encerrar', keywords: 'processos kill matar finalizar conflitante' },
  { id: 'field-ports', tab: 'debug', label: 'Portas vigiadas', keywords: 'porta port tcp rede monitorada vigiada' },
  { id: 'field-automation', tab: 'debug', label: 'Passos da preparação', keywords: 'automacao pipeline padrao debug passos perfil preparar launch ambiente' },
  { id: 'field-logs', tab: 'debug', page: 'logs', label: 'Fontes de log', keywords: 'log logs fonte arquivo pasta karaf winthor' },
  { id: 'field-databaseConnections', tab: 'backup', label: 'Conexões de banco', keywords: 'conexao conexoes banco dados oracle postgres mysql host porta usuario senha tns service name sid' },
  { id: 'field-backup', tab: 'backup', label: 'Programas de backup e restauração', keywords: 'backup restore restaurar banco dados expdp impdp pg_dump pg_restore psql mysqldump mysql executavel' },
  { id: 'field-oracleTnsnames', tab: 'backup', label: 'Arquivo tnsnames.ora', keywords: 'tnsnames tnsnames.ora tns oracle rede listener conexao banco' },
  { id: 'field-ai', tab: 'ai', label: 'Motores de IA e chaves', keywords: 'ia llm api key chave openai anthropic claude gemini ollama chat motor provedor' },
  { id: 'field-evidenceAfterCapture', tab: 'quality', label: 'Depois de um print ou vídeo', keywords: 'evidencia evidencias print captura video convite prova api sql banco ambos passo sugerir perguntar qa' },
  { id: 'field-spikeDocument', tab: 'quality', label: 'Documento de Spike', keywords: 'spike documento estudo logo capa rodape modelo pdf empresa' },
  { id: 'field-integrationLayers', tab: 'integration', label: 'Camadas da integração', keywords: 'integracao ponta a ponta rastreio camada winthor wsh smart hub commerce hub ch pdv url health porta servico log pre-voo' },
  { id: 'field-integrationFlows', tab: 'integration', label: 'Fluxos do WSH', keywords: 'integracao fluxo wsh lote ch venda disparo evidencia pdv pdvsync postgres jolt rastreio' },
  { id: 'field-usageMetricsEnabled', tab: 'usage', label: 'Contagem de uso', keywords: 'uso metricas contagem telemetria privacidade historico apagar ligar desligar meu uso impacto horas economizadas' },
  { id: 'field-piiMasking', tab: 'usage', label: 'Mascarar dados pessoais', keywords: 'lgpd mascarar mascaramento dados pessoais cpf cnpj email telefone privacidade ia mcp evidencia historico antes depois desligar' },
  { id: 'field-usageImpact', tab: 'usage', label: 'Meu impacto (tempo economizado)', keywords: 'impacto tempo economizado horas economia produtividade resultado exportar csv' },
  { id: 'field-usageBaselines', tab: 'usage', label: 'Quanto tempo você levava à mão', keywords: 'linha de base tempo manual levava a mao minutos referencia antes economia padrao estimativa confirmar' },
  { id: 'field-usageSummary', tab: 'usage', label: 'Meu uso', keywords: 'uso resumo execucoes modulo semana sucesso falha tempo meu uso metricas' },
  { id: 'field-modules', tab: 'appearance', label: 'Módulos na barra lateral', keywords: 'modulos paginas navegacao menu barra lateral sidebar cabecalho ocultar esconder desligar ligar perfil dev qa operacao favoritos favoritar estrela mais usadas' },
  { id: 'field-usageReport', tab: 'usage', label: 'Enviar métricas à equipe', keywords: 'enviar metricas portal tech api chave json pasta compartilhada exportar relatorio adocao equipe' },
  { id: 'field-feedbackWebhookId', tab: 'usage', label: 'Feedback', keywords: 'feedback depoimento avaliacao nota comentario webhook teams slack discord enviar' },
  { id: 'field-userRole', tab: 'appearance', label: 'Seu papel (Dev, QA ou ambos)', keywords: 'papel perfil dev desenvolvedor qa qualidade testador destaque ordem modulos menu' },
  { id: 'field-startTab', tab: 'appearance', label: 'Tela ao entrar', keywords: 'tela inicial aba inicial entrar cockpit abrir em ultima aba usada pagina padrao inicio' },
  { id: 'field-theme', tab: 'appearance', label: 'Tema claro ou escuro', keywords: 'tema cor claro escuro dark light papel ambar midnight cyberpunk nebula nordic aparencia visual variantes' },
  { id: 'field-otlpPort', tab: 'ports', label: 'Receptor de telemetria (OTLP)', keywords: 'otlp opentelemetry apm traces receptor porta 4318' }
];
