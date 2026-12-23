# Mapa de módulos

Onde começa e termina cada parte do Hub, e quem responde por ela. Use para saber o módulo de uma issue, a quem pedir
revisão e se uma mudança atravessa fronteiras (o que pede spec, ver [PROCESSO.md](PROCESSO.md#2-qual-caminho-seguir)).

**Responsável:** enquanto a coluna disser *vago*, responde o mantenedor (@wanderalvess). Para assumir um módulo, abra um
PR trocando o *vago* pelo seu usuário aqui e no [CODEOWNERS](../.github/CODEOWNERS).

Os nomes são os do menu do Hub. Serviços ficam em `src/main/services/`; telas, em `src/renderer/src/components/`.

## Módulos

### Infraestrutura

| Módulo | Serviços | Telas | Decisões | Responsável |
| :--- | :--- | :--- | :--- | :--- |
| Ambiente Dev | `WindowsService` | `environment/` | | vago |
| Containers | `DockerService`, `docker/` | `containers/` | [0005](decisions/0005-console-do-container.md) | vago |
| Ambiente WinThor | `WslService`, `infr/`, `winthor/`, `wsh/` | `winthor/` | [0004](decisions/0004-ambientes-winthor-infr-docker.md), [0006](decisions/0006-ambiente-winthor-local-no-windows.md) | vago |
| Servidores (RDP) | `TerminalServerService`, `RdpSessionService`, `rdpHost/`, `native/rdp-host` | `terminalServers/` | [0010](decisions/0010-servidores-rdp-com-login-salvo.md), [0013](decisions/0013-servidores-rdp-sessao-embutida.md) | vago |
| Catálogo de Rotinas | `RoutinesService`, `Routine801Service`, `AzurePipelineService`, `routines/` | `routines/`, `ccw/`, `routine801/` | [0008](decisions/0008-rotinas-pelo-azure-devops.md), [0011](decisions/0011-perfil-de-trabalho-e-baixar-tudo.md) | vago |
| Karaf & OSGi | `KarafService`, `KarafLogPersistenceService`, `karaf/` | `karaf/` | [0002](decisions/0002-divergencia-de-versao-osgi-guiada.md) | vago |

### Observabilidade

| Módulo | Serviços | Telas | Decisões | Responsável |
| :--- | :--- | :--- | :--- | :--- |
| Logs em Tempo Real | `LogWatcherService` | `logs/` | | vago |
| APM & Traces | `ApmService`, `ApmReceiverClient` | `apm/` | | vago |
| Rastreio de Integração | `IntegrationTraceService`, `integration/` | `integrationtrace/` | [0003](decisions/0003-rastreio-de-integracao-ponta-a-ponta.md) | vago |

### Dados

| Módulo | Serviços | Telas | Decisões | Responsável |
| :--- | :--- | :--- | :--- | :--- |
| Banco de Dados | `DatabaseService`, `OracleTracerCaptureService`, `database/` | `database/` | | vago |
| Backups de Banco | `BackupService`, `BackupSchedulerService` | página `BackupsPage` | | vago |

### Desenvolvimento

| Módulo | Serviços | Telas | Decisões | Responsável |
| :--- | :--- | :--- | :--- | :--- |
| Git & Azure DevOps | `GitAzureService`, `gitBranch*.ts` | `git/` | | vago |
| Deploy & Esteiras | `DeployService`, `PomService`, `PomGraphService`, `DelphiBuildService` | `deploy/`, `deployeditor/`, `delphi/` | [0002](decisions/0002-divergencia-de-versao-osgi-guiada.md) | vago |
| API Studio | `HttpClientService`, `HttpCollectionService` | `http/` | | vago |
| Documentação Semântica | `DocsIndexService`, `TdnDocService`, `docSources/`, `kb/` | `docs/`, `docsettings/` | [0009](decisions/0009-documentacao-do-codigo-pelo-openwiki.md) | vago |

### Qualidade

| Módulo | Serviços | Telas | Decisões | Responsável |
| :--- | :--- | :--- | :--- | :--- |
| Homologação, Regressivo e Test Runners | `QaPayloadService`, `QaRegressionService`, `TestRunnerService` | `quality/` | | vago |
| TAUT (Cypress) | `TautAutomationService` | `quality/taut/` | | vago |
| TestComplete | `testcomplete/` | `testcomplete/` | | vago |
| Validação de Cenários | `ApiScenarioService`, `ScenarioHistoryService`, `ScenarioEvidenceService`, `apiScenarios/` | página `QualityScenariosPage` | | vago |
| Testar pela issue | `issueRun/` | `issueRun/` | [0011](decisions/0011-perfil-de-trabalho-e-baixar-tudo.md) | vago |
| Evidências | `EvidenceService`, `evidence/` | `evidence/`, `recording/` | | vago |
| Jira & Zephyr | `mcp/ZephyrCasesService` | `qaZephyr/` | [0012](decisions/0012-analise-de-cobertura-de-testes.md), [0014](decisions/0014-casos-e-ciclos-do-zephyr-pelo-mcp.md) | vago |

## Base compartilhada

Mudança aqui atinge todos os módulos. O responsável é sempre o mantenedor.

| Parte | Onde | Cuidado |
| :--- | :--- | :--- |
| Configuração e segredos | `ConfigService`, `config/`, `main/utils/secretsCrypto.ts` | Campo secreto novo entra nas quatro funções de criptografia |
| Validação e segurança | `src/main/utils`, `src/server/httpSecurity.ts`, `src/mcp/toolSafety.ts` | Afrouxar uma validação pede decisão |
| Pontos de entrada | `src/main/index.ts`, `src/server/index.ts`, `src/mcp/index.ts`, `src/preload/index.ts` | Só ligação entre as partes, sem regra de negócio |
| Assistente IA | `LlmService`, `AiUsageService` | [0007](decisions/0007-lynn-como-ia-do-hub-e-mcp-no-servidor.md) |
| Métricas de uso | `UsageMetricsService`, `UsageReportService`, `src/shared/usage*.ts` | O JSON é contrato com o Portal Tech ([0001](decisions/0001-medir-adocao-e-impacto.md)) |
| Interface comum | `components/ui`, `components/app`, `components/header`, `index.css` | Conferir no claro, no escuro e em 1024x768 |
| Build e release | `scripts/`, `electron-builder.json5`, `.github/workflows/` | Rodar `npm run pack` |

## Fronteiras

- Um módulo usa outro **pelo service**, nunca importando componente ou hook interno da tela dele.
- Tipo ou função pura usada por dois módulos sobe para `src/shared/<assunto>.ts`; componente visual, para `components/ui`.
- Módulo novo entra nesta tabela, em `APP_MODULE_IDS` (`src/shared/appModules.ts`) e no menu, no mesmo PR.
