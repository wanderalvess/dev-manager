import type { AppPageId } from '../../utils/appPages';
import type { SettingsTab } from './settingsSections';

export type { SettingsTab };

export interface SettingsSearchEntry {
  id: string;
  tab: SettingsTab;
  label: string;
  keywords: string;
  /** Ajuste que mora em outra tela: escolher o resultado abre a página em vez da seção. */
  page?: AppPageId;
}

/** Índice curado de campos-chave para a busca da tela de Configurações (não cobre 100% dos campos). */
export const SETTINGS_SEARCH_INDEX: SettingsSearchEntry[] = [
  { id: 'field-appPath', tab: 'routines', label: 'Diretório Raiz das Rotinas / Binários (Prod)', keywords: 'app path diretorio pasta rotinas binarios prod' },
  { id: 'field-karafPath', tab: 'karaf', label: 'Diretório do Apache Karaf', keywords: 'karaf path diretorio pasta osgi' },
  { id: 'field-jdkPath', tab: 'dirs', label: 'Diretório do JDK', keywords: 'jdk java path diretorio' },
  { id: 'field-intellijPath', tab: 'dirs', label: 'Executável do IntelliJ / IDE', keywords: 'intellij ide editor idea' },
  { id: 'field-projectsPath', tab: 'dirs', label: 'Diretório de Projetos', keywords: 'projetos path diretorio workspace' },
  { id: 'field-tautProjectPath', tab: 'quality', label: 'Diretório do Projeto de Testes Automatizados (Cypress)', keywords: 'testes cypress automacao e2e taut qa path diretorio pasta zephyr' },
  { id: 'field-tautKeyPrefix', tab: 'quality', label: 'Prefixo das chaves de cenário Zephyr (TAUT)', keywords: 'taut zephyr chave prefixo cenario cypress csv intake cobertura' },
  { id: 'field-wtaLogin', tab: 'routines', label: 'Usuário WTA (Login Automático)', keywords: 'wta login usuario winthor' },
  { id: 'field-wtaPassword', tab: 'routines', label: 'Senha / Hash WTA', keywords: 'wta senha password hash winthor' },
  { id: 'field-wtaAuthToken', tab: 'routines', label: 'Cookie de Autenticação WTA (suukie)', keywords: 'wta cookie token suukie sessao autenticacao' },
  { id: 'field-ccw', tab: 'routines', label: 'Central de Controle WinThor (CCW): URL, versão e cookie', keywords: 'ccw central controle winthor download atualizar rotina versao url cookie auth token' },
  { id: 'field-wtaUrl', tab: 'routines', label: 'Endereço do portal WTA', keywords: 'wta portal endereco url porta 8889 web winthor' },
  {
    id: 'field-azureRoutines',
    tab: 'routines',
    label: 'Rotinas pelo Azure DevOps (organização, projeto, branches e PDV)',
    keywords: 'azure devops rotinas organizacao projeto pdv branch ramo ciclos compilados pasta winthor'
  },
  { id: 'field-karafWsl', tab: 'karaf', label: 'Onde o Karaf roda (Windows, WSL ou container)', keywords: 'karaf wsl linux ubuntu debian ambiente execucao docker container windows' },
  { id: 'field-karafUser', tab: 'karaf', label: 'Usuário Karaf (SSH)', keywords: 'karaf usuario ssh client.bat' },
  { id: 'field-karafPass', tab: 'karaf', label: 'Senha Karaf', keywords: 'karaf senha password ssh' },
  { id: 'field-apmInstrumentation', tab: 'karaf', label: 'Telemetria do Karaf (ligada no APM)', keywords: 'telemetria apm opentelemetry otel javaagent traces karaf logs' },
  { id: 'field-tokens', tab: 'tokens', label: 'Tokens do Jira, Confluence e Zephyr', keywords: 'jira confluence zephyr token pat api email url credencial integracao cadastro unico cypress' },
  { id: 'field-azure', tab: 'azure', label: 'Token do Azure DevOps, branch dos pull requests e artefatos', keywords: 'azure devops git token pat pull request branch artefatos pipeline pasta' },
  { id: 'field-services', tab: 'debug', label: 'Serviços Windows Monitorados', keywords: 'servicos windows service monitorado parar iniciar' },
  { id: 'field-processes', tab: 'debug', label: 'Processos Conflitantes (Kill)', keywords: 'processos kill matar finalizar conflitante' },
  { id: 'field-ports', tab: 'debug', label: 'Portas vigiadas', keywords: 'porta port tcp rede monitorada vigiada' },
  { id: 'field-automation', tab: 'debug', label: 'Passos da preparação do ambiente', keywords: 'automacao pipeline padrao debug passos perfil preparar launch' },
  { id: 'field-logs', tab: 'debug', page: 'logs', label: 'Fontes de log', keywords: 'log logs fonte arquivo pasta karaf winthor' },
  { id: 'field-databaseConnections', tab: 'backup', label: 'Conexões de banco de dados', keywords: 'conexao conexoes banco dados oracle postgres mysql host porta usuario senha tns service name sid' },
  { id: 'field-backup', tab: 'backup', label: 'Programas de backup e restauração', keywords: 'backup restore restaurar banco dados expdp impdp pg_dump pg_restore psql mysqldump mysql executavel' },
  { id: 'field-oracleTnsnames', tab: 'backup', label: 'Arquivo tnsnames.ora (Oracle)', keywords: 'tnsnames tnsnames.ora tns oracle rede listener conexao banco' },
  { id: 'field-ai', tab: 'ai', label: 'Motores de IA e chaves de API', keywords: 'ia llm api key chave openai anthropic claude gemini ollama chat motor provedor' },
  { id: 'field-evidenceAfterCapture', tab: 'quality', label: 'O que Evidências sugere depois de um print', keywords: 'evidencia evidencias print captura video convite prova api sql banco ambos passo sugerir perguntar qa' },
  { id: 'field-integrationLayers', tab: 'integration', label: 'Camadas da integração (WinThor, WSH, CH, PDV)', keywords: 'integracao ponta a ponta rastreio camada winthor wsh smart hub commerce hub ch pdv url health porta servico log' },
  { id: 'field-integrationFlows', tab: 'integration', label: 'Fluxos do WSH (tipo de lote, disparo, evidência no PDV)', keywords: 'integracao fluxo wsh lote ch venda disparo evidencia pdv postgres jolt rastreio' },
  { id: 'field-usageMetricsEnabled', tab: 'usage', label: 'Contagem de uso (ligar, desligar, apagar histórico)', keywords: 'uso metricas contagem telemetria privacidade historico apagar meu uso impacto horas economizadas' },
  { id: 'field-piiMasking', tab: 'usage', label: 'Mascarar dados pessoais (CPF, CNPJ, e-mail, telefone) na IA, no MCP e nos históricos', keywords: 'lgpd mascarar mascaramento dados pessoais cpf cnpj email telefone privacidade ia mcp evidencia historico antes depois desligar' },
  { id: 'field-usageImpact', tab: 'usage', label: 'Meu impacto: tempo economizado por automação', keywords: 'impacto tempo economizado horas economia produtividade resultado exportar csv' },
  { id: 'field-usageBaselines', tab: 'usage', label: 'Quanto tempo você levava à mão (linha de base)', keywords: 'linha de base tempo manual levava a mao minutos referencia antes economia padrao estimativa confirmar' },
  { id: 'field-usageSummary', tab: 'usage', label: 'Resumo do meu uso (execuções por módulo e semana)', keywords: 'uso resumo execucoes modulo semana sucesso falha tempo meu uso metricas' },
  { id: 'field-modules', tab: 'appearance', label: 'Ligar / Desligar Módulos da barra lateral', keywords: 'modulos paginas navegacao menu barra lateral sidebar cabecalho ocultar esconder desligar ligar perfil dev qa operacao favoritos favoritar estrela mais usadas' },
  { id: 'field-usageReport', tab: 'usage', label: 'Enviar métricas (Portal Tech, JSON compartilhado)', keywords: 'enviar metricas portal tech api chave json pasta compartilhada exportar relatorio adocao equipe' },
  { id: 'field-feedbackWebhookId', tab: 'usage', label: 'Feedback (webhook para receber os comentários)', keywords: 'feedback depoimento avaliacao nota comentario webhook teams slack discord enviar' },
  { id: 'field-userRole', tab: 'appearance', label: 'Seu papel (Dev, QA ou ambos)', keywords: 'papel perfil dev desenvolvedor qa qualidade testador destaque ordem modulos menu' },
  { id: 'field-startTab', tab: 'appearance', label: 'Tela ao entrar no Hub (aba inicial)', keywords: 'tela inicial aba inicial entrar cockpit abrir em ultima aba usada pagina padrao inicio' },
  { id: 'field-theme', tab: 'appearance', label: 'Tema (claro, escuro e variantes)', keywords: 'tema cor claro escuro dark light papel ambar midnight cyberpunk nebula nordic aparencia visual' },
  { id: 'field-otlpPort', tab: 'ports', label: 'Porta do receptor APM (OTLP)', keywords: 'otlp opentelemetry apm traces receptor porta 4318' }
];
