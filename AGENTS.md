# Hub Manager — Spec para IA

Aplicativo desktop (Electron + React + TypeScript + Tailwind) que automatiza o dia a dia de
desenvolvedores que trabalham com Apache Karaf/OSGi: pipeline de ambiente (parar serviços →
matar processos → abrir IDE → subir Karaf em debug), console Karaf embutido, DB Studio
multi-vendor (Oracle/Postgres/MySQL) com backup/restore agendado, painel Docker, deployer
OSGi (snapshots/diff de bundles, árvore de dependências), hub Git/Azure DevOps, catálogo de
rotinas, busca RAG local sobre docs (Confluence/Jira) e chat LLM (BYOK). Tudo isso também é
exposto a assistentes de IA via um servidor MCP embutido.

Leia [README.md](README.md) para a lista completa de features e [CHANGELOG.md](CHANGELOG.md)
para o histórico. O fluxo de contribuição (ambiente, branches, commits, PR, CI) está em
[CONTRIBUTING.md](CONTRIBUTING.md) e o passo a passo de versão e release, em [docs/RELEASE.md](docs/RELEASE.md). Este arquivo cobre **arquitetura e decisões**, não features. Decisões de
produto ficam registradas uma por arquivo em [docs/decisions/](docs/decisions/README.md).

## Antes de escrever código (várias pessoas no mesmo repositório)

O processo completo está em [docs/PROCESSO.md](docs/PROCESSO.md) e o mapa de responsáveis, em [docs/MODULOS.md](docs/MODULOS.md).

1. **Classifique a mudança.** Tela ou módulo novo, mais de um módulo, contrato (`config.json`, REST, tool MCP, JSON de uso),
   comando ou escrita nova em banco ou sistema externo, credencial, dependência nova ou trabalho que não cabe em um PR
   exige spec em [docs/specs/](docs/specs/README.md). Escreva a spec como registro e siga direto para o código, no mesmo PR:
   não pare nem peça aceite. Pare só se faltar uma resposta que mude o escopo.
2. **Leia as decisões do módulo.** Não contrarie uma decisão aceita: proponha outra que a substitua.
3. **Fique no escopo.** Problema visto fora da tarefa vira issue, não alteração no mesmo PR.
4. **Não aumente os arquivos disputados** (`src/mcp/index.ts`, `src/shared/types.ts`, `src/preload/index.ts`,
   `src/server/index.ts`, `helpData.tsx`): o que é novo nasce em arquivo do assunto, e neles fica só o registro.
5. **Não crie `docs/plano-*.md` nem `docs/proposta-*.md`.** Etapas ficam na spec ou na issue.
6. **Decisão (nível 3) continua com aceite de uma pessoa:** é o merge do PR dela, feito ou pedido pelo mantenedor. Não peça
   que ele escreva "Aceita", não faça esse merge sem pedido e só atualize o estado depois dele.

## Arquitetura: três transportes, uma única camada de serviços

A regra mais importante do projeto: **Electron, o servidor Express/WS e o servidor MCP não são
três produtos — são o mesmo core de negócio exposto por três transportes diferentes.**

- [src/main/index.ts](src/main/index.ts) — processo principal Electron, instancia todos os
  services e cria a janela/tray.
- [src/server/index.ts](src/server/index.ts) — Express + WebSocket (`/ws`), pensado para uso
  headless/containerizado (ver [DOCKER.md](DOCKER.md)).
- [src/mcp/index.ts](src/mcp/index.ts) — servidor MCP via stdio (`@modelcontextprotocol/sdk`).

Os três arquivos instanciam as **mesmas classes de `src/main/services/*Service.ts`, na mesma
ordem** (há comentário explícito em `mcp/index.ts` apontando isso). Ao adicionar uma
funcionalidade nova, o padrão é: implementar a lógica em um Service novo/existente, depois
expor esse service nos três entry points — nunca duplicar lógica de negócio dentro de
`registerIpc.ts`, `server/index.ts` ou `mcp/index.ts` diretamente.

Detalhe de transporte: MCP é request/response stateless, mas vários services fazem streaming
via callbacks (`onLog`/`onChunk`/`onProgress`) pensados para WebSocket. `mcp/index.ts` resolve
isso com um helper `collect()` que buffereia os eventos e devolve tudo de uma vez quando a
tool call termina. O conjunto de tools do MCP cresce junto com os services — hoje inclui
também backup/restore de banco (`db_run_backup`, `db_restore_backup`, `db_run_restore_drill`,
`db_list_backups`/`db_list_backup_history`, `backup_test_webhook`, `db_save_backup_config`),
leitura/gestão de log watcher (`logs_read_last_lines`, `logs_check_file`, `logs_clear_file`) e
consulta de APM (`apm_*`).

**Estado em memória não atravessa processos.** O MCP roda num processo separado do app: um
service que guarda estado só em memória não pode simplesmente ser reinstanciado em
`mcp/index.ts` — a instância do MCP nasceria vazia (foi o caso do primeiro corte do APM). Para o
buffer de traces do `ApmService`, o processo dono da porta OTLP (app desktop ou servidor web)
serve uma API de consulta no próprio receptor (`/devmanager/apm/*`: só GET, só loopback, sem
CORS e com token publicado em `.apm-receiver.json` na pasta de dados do usuário) e o MCP a lê
via `ApmReceiverClient`. Siga esse padrão para o próximo service com estado em memória, em vez
de subir no MCP uma segunda instância que disputaria recursos com o app (ex.: a porta 4318).
A exceção é o estado que o próprio assistente cria e lê, sem disputar recurso com o app: a
captura contínua do Statement Tracer (`OracleTracerCaptureService`) tem instância própria no MCP
(`db_*_oracle_capture*`), independente da captura iniciada na tela — os timers usam `unref()`
para uma captura esquecida não manter o processo MCP vivo após o cliente desconectar.

**Modo Web/Docker é single-tenant**: quando `server/index.ts` roda exposto na rede, todo
cliente que acessa a mesma URL compartilha o mesmo `config.json` — mesmas conexões de banco,
credenciais do Karaf, chaves de LLM — sem login nem isolamento por usuário (ver FAQ em
[DOCKER.md](DOCKER.md)). Não assuma multi-tenancy ao projetar features para esse modo; o
caminho recomendado para padronizar configs entre um time é export/import de configuração, não
compartilhar a mesma instância com credenciais distintas.

### Camadas dentro do Electron

- **main/services/** — toda a lógica de negócio (Config, Karaf, Database, Docker, Deploy,
  GitAzure, Routines, DocsIndex, Windows, Wsl, Network, Backup/BackupScheduler, LogWatcher,
  Llm, AutoUpdate, Notification, etc.), cada uma com `.test.ts` co-localizado.
- **main/ipc/registerIpc.ts** — chama um `registerXxxHandlers(ctx)` por assunto, em
  `main/ipc/handlers/*Handlers.ts` (system, environment, karaf, database, containers, wsl...);
  `ctx` (`IpcContext`, em `ipcContext.ts`) traz a janela e os services. Canal novo vai no
  arquivo do seu assunto (o prefixo do canal diz qual é); os handlers só repassam para os
  services, sem lógica própria. Não existe mais um registro único gigante.
- **preload/index.ts** — `contextBridge.exposeInMainWorld` expõe a API tipada (`electronAPI`).
- **renderer/src/services/apiBridge.ts** — no modo Web/Docker instala `window.electronAPI`
  compondo os adaptadores REST/WebSocket de `services/webBridge/*.ts` (um por assunto, cada um
  `satisfies Partial<ElectronAPI>`; o `tsc` falha se faltar algum método do preload). Também
  exporta `api`, um proxy tipado sobre `window.electronAPI`. Método novo no preload exige o
  adaptador correspondente no `webBridge` do mesmo assunto.
- **shared/types.ts** — fonte única de tipos compartilhados entre main/preload/renderer/
  server/mcp. Qualquer tipo usado em mais de uma camada vive aqui, não duplicado.
  - **Atenção à profundidade de imports**: componentes em subpastas de 3º nível do renderer
    (ex.: `src/renderer/src/components/{containers,settings,help,karaf}/{tabs,modals,cards,compose,topology}/`)
    estão a 5 níveis de pasta de `src/shared/types.ts` e **devem** importar via `'../../../../../shared/types'`
    (5 vezes `../`), nunca 4. Se o import falhar, o TypeScript assume `any`, quebrando o operador `keyof`
    (vira `string | number | symbol`), destruindo a inferência em loops e gerando erros em cascata.
  - **Tipagem de refs no React 18**: `useRef<T>(null)` retorna `React.RefObject<T>` (onde `current` já é
    `T | null`). Props que recebem refs não devem ser tipadas como `React.RefObject<T | null>`, pois o JSX
    do React rejeita a atribuição na prop nativa `ref`.
  - **Literais de contratos estritos**: ao construir fallbacks para interfaces com campos obrigatórios
    (ex.: `PathStatusInfo` exige `path: string`), sempre fornecer propriedades válidas (`path: value || ''`).

## Convenção de teste: extrair lógica pura antes de cobrir com teste

Padrão recorrente (5+ commits recentes) e **preferido** neste projeto: quando um componente
React ou um Service cresce demais, primeiro extrai-se a lógica pura (sem side effects, sem
JSX, sem chamadas a IPC/DB) para um arquivo de funções em `utils/`, e só então se escreve o
teste sobre essas funções puras — não sobre o componente/service inteiro.

Exemplos: `karafBundleUtils.ts` extraído de `KarafBundleManagerModal.tsx`,
`settingsListEditors.ts` de `SettingsPage.tsx`, `dockerContainerUtils.ts` de
`ContainersPage.tsx`, `buildWebhookPayload` de `BackupSchedulerService.ts`.

- Framework: **Vitest** (`npm test` → `vitest run`).
- Testes ficam **co-localizados** com o código (`Foo.ts` + `Foo.test.ts`), nunca em pasta
  `__tests__` separada.
- Fixtures via pequenas factory functions (`makeBundle`, `makeProject`, etc.), não mocks
  pesados.
- **Tipagem estrita em spies/mocks do Vitest**:
  - `vi.spyOn(service, 'metodoQueRetornaVoid').mockReturnValue(...)` causa erro TS2345 (`Argument of type '...' is not assignable to parameter of type 'void'`). Métodos com retorno `void` devem ser mockados com `.mockImplementation(() => {})` ou apenas `vi.spyOn(...)`.
  - Ao invocar métodos de services nos testes (ex.: `executeSingleStep`, `executeProfile`), sempre forneça os callbacks esperados pela assinatura (ex.: `onChunk`, `onProgress`) usando `vi.fn()` como dublê, e garanta que as assinaturas no service definam valores padrão (`onChunk: (chunk: string) => void = () => {}`) para maior resiliência.

Ao pedir para "refatorar" ou "adicionar teste" em um arquivo grande, considere primeiro se a
extração para `utils/` é o caminho certo antes de testar a peça monolítica.

## Segurança

O código é deliberadamente cuidadoso com input não confiável, porque expõe execução de
comandos (WSL, Docker, Karaf) e chamadas de rede a partir da UI e do MCP. Utilitários
centrais em [src/main/utils](src/main/utils) (`isValidIdentifier`, `isSafeLocalPath`,
`isSafeKarafCommand`, `isSafeUrl`) devem ser reutilizados — não reescrever validação ad hoc —
em qualquer novo handler de IPC, rota do server ou tool do MCP que aceite caminho, comando ou
URL vindos do usuário. Já houve correções dedicadas de command injection/SSRF/vazamento de
segredo; trate esse tipo de bug como prioridade alta.

**Segredos em repouso**: senhas de banco, senha do Karaf, tokens de Confluence/Jira, chaves de
API de LLM e `authValue` de webhooks/doc-sync ficam criptografados em `config.json` com
AES-256-GCM ([src/main/utils/secretsCrypto.ts](src/main/utils/secretsCrypto.ts)). A chave é
gerada na primeira execução e persistida em `.secrets.key` (modo `0600`) ao lado do
`config.json` — **não** usa `safeStorage` do Electron, porque `ConfigService` é compartilhado
pelos três runtimes (Electron, server web, MCP) e os dois últimos rodam como Node puro, sem
Electron. Qualquer campo novo de credencial/segredo adicionado a `shared/types.ts` deve ser
incluído em `encryptSecretsForDisk`/`decryptSecretsInPlace`/`sanitizeSecrets`/`preserveExistingSecrets` — do contrário
vaza em texto plano no disco e/ou em `GET /api/settings` e `settings:get`. Isso já aconteceu
uma vez (campos `authValue` ficaram de fora na primeira leva) e foi tratado como bug de
segurança, não como melhoria.

**Camadas de defesa já existentes (reuse, não reescreva):**
- [src/server/httpSecurity.ts](src/server/httpSecurity.ts): API key comparada em tempo constante, bloqueio por excesso de tentativas
  (429), guarda de `Host` local quando não há API key (DNS rebinding) e `wrapAsyncRoutes` + `jsonErrorHandler` (um `throw` em
  handler async vira 500 JSON em vez de pendurar a requisição). Rota nova no server não precisa de `try/catch` só para isso.
  O handshake do `/ws` passa por `authorizeWebSocket` com o **mesmo** `ApiKeyFailureLimiter` das rotas REST, e um acerto não
  zera a contagem (atrás de NAT ou do Docker todos os clientes têm o mesmo IP). `securityHeaders` manda `X-Frame-Options`,
  `frame-ancestors 'none'`, `nosniff` e `no-store` na API.
- CSP: o `index.html` mantém `'unsafe-inline'` no `script-src` só para o desenvolvimento (React Refresh). No build,
  [scripts/csp-inline-hash.ts](scripts/csp-inline-hash.ts) troca por hash dos scripts embutidos. Não use atributo `onclick=` nem
  monte `<script>` em runtime: não roda no app empacotado. A janela principal só navega para o próprio `index.html`
  (`isSameLocalFile` no `will-navigate`).
- [src/mcp/toolSafety.ts](src/mcp/toolSafety.ts): classifica cada tool MCP em leitura/escrita/destrutiva (annotations e
  `HUB_MCP_MODE=readonly`). **Tool nova que altera algo ou executa comando livre deve entrar em `DESTRUCTIVE_TOOLS`**; nome de
  leitura que tem efeito colateral vai em `WRITE_EXCEPTIONS`. `db_execute_query` barra escrita em conexão `isProduction`.
- `isSafeUrl` recusa metadados de nuvem (169.254.0.0/16 e afins); `isLogFilePath`/`isInsideDir` limitam o que o visualizador de
  logs lê e zera; `safeSend` ([src/main/utils/ipcSend.ts](src/main/utils/ipcSend.ts)) é o jeito de enviar ao renderer — nunca
  `mainWindow.webContents.send` direto.
- Comando customizado de backup: o template é tokenizado **antes** de receber os valores (`buildCustomCommandArgv`); mantenha assim.

**Autenticação do WebSocket**: no modo Web/Docker, o upgrade do `/ws` exige a mesma API key
usada pelas rotas REST, passada via query string (não basta validar o header `Origin`, que um
cliente não-browser simplesmente não envia). `apiBridge.ts` já lê a key do `localStorage` e
anexa na conexão — qualquer novo client WS precisa fazer o mesmo.

**Alerta aceito do `npm audit` — `dompurify` ≤3.4.15 (via `monaco-editor`)**: o Monaco 0.57.0 fixa
`dompurify@3.4.15` e embute uma cópia própria em `esm/vs/base/browser/dompurify/`, que é a que roda;
um `overrides` só trocaria o pacote npm sem uso. Os dois XSS valem para o modo `IN_PLACE`, que o
`domSanitize.js` do Monaco não usa (só `RETURN_DOM_FRAGMENT`), e o app não importa `dompurify`. Não
use `npm audit fix --force` (faz downgrade para o Monaco 0.56.0). Reavaliar ao subir o `monaco-editor`
para uma versão que embuta `dompurify` ≥3.4.19 (em 2026-12-23 o alerta passou a cobrir até a 3.4.18; os novos casos são de
`SAFE_FOR_TEMPLATES` e XHTML, que o Monaco também não usa).

**Outros alertas que ficam no `npm audit`**: `tar` ≤8.0.1 (o override está na série 7; a 8 exige Node ≥22 e o `tar` só roda na
instalação e no empacotamento, em `onnxruntime-node`, `node-gyp` e `app-builder-lib`, nunca com arquivo vindo do usuário) e a cadeia do `electron-builder`
(`plist`, `minimatch`, `@electron/osx-sign`), que é ferramenta de empacotamento e não entra no app. A correção sugerida para
ela é um downgrade: não aplique.

## Build e tooling

- `npm run build` = `tsc && vite build` — o typecheck é um gate antes do bundle; não pule.
- `vite-plugin-electron` com dois entry points (main, preload). Módulos nativos
  (`oracledb`, `pg`, `mysql2`, `fastembed`, `onnxruntime-node`, tokenizers, `.node`) ficam em
  `external` no Vite — continuam `require()` em runtime, não vão para o bundle.
- Não há `patch-package` (o `fastembed` 2.1.1 deixou de importar `tar`, então o patch antigo e o gancho
  `postinstall` foram removidos; o piso `^2.1.1` evita voltar à 2.1.0). Se um dia precisar de patch, reintroduza
  o `patch-package` como devDependency + `postinstall` e confira o Dockerfile (`npm ci --omit=dev`).
  O override `tar ^7.5.21` continua valendo contra a CVE.
- `electron-builder.json5`: build só para Windows (nsis + portable), com `asarUnpack` para os
  binários nativos do onnxruntime/tokenizers.
- **TLS e mirrors do build**: o padrão é seguro (certificado validado, hosts oficiais). Só
  `CORP_PROXY_INSECURE=1` (proxy com SSL inspection) desliga `NODE_TLS_REJECT_UNAUTHORIZED` e usa o
  mirror `npmmirror.com`; `ELECTRON_MIRROR` / `ELECTRON_BUILDER_BINARIES_MIRROR` sempre têm
  prioridade. Nunca reintroduza `electronDownload.strictSSL: false` no `electron-builder.json5` nem um
  padrão `'0'` para `NODE_TLS_REJECT_UNAUTHORIZED` em [scripts/build-electron.cjs](scripts/build-electron.cjs):
  o relaxamento é opt-in e fica só no script.
- Ao fim do `build:electron`, [scripts/prepare-release.cjs](scripts/prepare-release.cjs) completa
  `release/` com `LEIA-ME.txt`, `instalar-extras.cmd` (templates em
  [scripts/release-templates/](scripts/release-templates)) e `mcp/`. O `mcp/` é gerado por
  [scripts/build-mcp.cjs](scripts/build-mcp.cjs): bundle ESM único de `src/mcp/index.ts` via
  esbuild + cópia só dos módulos nativos (mesma lista de `external` do Vite, podada para
  win32-x64). O launcher `dev-manager-mcp.cmd` roda o bundle com o `Hub Manager.exe` instalado
  em modo `ELECTRON_RUN_AS_NODE`, para o usuário não precisar de Node nem do repositório — por
  isso não desligue o fuse `RunAsNode` do Electron. Código do MCP não pode depender de arquivos
  do repositório em runtime (a versão, por exemplo, é injetada via `__DEV_MANAGER_VERSION__`).
  O instalador também embute o MCP: o `build:electron` gera `dist-mcp/dev-manager-mcp.mjs` (só o bundle, `buildMcpBundle`)
  que entra no `app.asar` — lá o `import()` dos nativos acha `oracledb`/`fastembed`/`onnxruntime-node` do próprio app, sem
  duplicar os ~57 MB de `node_modules` — e o launcher [dev-manager-mcp-instalado.cmd](scripts/release-templates/dev-manager-mcp-instalado.cmd)
  vai por `extraResources` para `resources/mcp/` (acha o `Hub Manager.exe` duas pastas acima). Validado com `npm run pack`:
  `initialize` + `tools/list` pelo launcher instalado respondem. O `release/mcp/` avulso continua sendo gerado.
  Links de downloads opcionais (modelo do RAG, Instant Client, Ollama) aparecem no template do
  LEIA-ME, no README e em `OPTIONAL_DOWNLOADS` da HelpPage; mude os três juntos.
- Docker (`Dockerfile`, `docker-compose.yml`, `DOCKER.md`) empacota o `server/index.ts`
  headless, não o app Electron.
- `.claude/launch.json` já define os dev servers (`renderer` porta 5173, `server` porta 3000)
  para o preview do Claude Code.
- CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) roda lint → typecheck → test →
  **build** (`npm run build`, adicionado para pegar import quebrado/`import()` dinâmico que o
  typecheck sozinho não cobre). Não inclui `build:electron` (empacotamento do instalador),
  que é pesado e específico de plataforma — isso continua só local/release.

- **Integridade de Edições e Prevenção de Código Órfão**: Ao aplicar substituições de código
  (especialmente em objetos literais, blocos `try/catch` e componentes React), reler obrigatoriamente
  as linhas ao redor do trecho editado para garantir que nenhuma propriedade duplicada, fechamento
  extra ou fragmento antigo tenha ficado órfão no arquivo antes de finalizar a resposta.

## Tamanho dos Arquivos e Componentização (recomendado: até 300 linhas)

**Recomendação: mantenha cada arquivo de código em até 300 linhas.** Arquivo menor é mais fácil de ler e revisar, e o
assistente de IA consegue analisá-lo inteiro de uma vez. Não é bloqueio: o CI só avisa, e passar um pouco é aceitável
quando dividir deixaria o código pior.

> Dívida conhecida (arquivos que passam muito dessa medida; divida aos poucos, quando for mexer neles):
> `src/mcp/index.ts`, `src/shared/types.ts`, `src/server/index.ts`, `src/preload/index.ts`,
> `helpData.tsx` e os serviços `RoutinesService`, `WindowsService`, `BackupService`, `WslService`, `ConfigService`.
> Prefira pôr o que for novo num módulo próprio, em vez de aumentar esses arquivos.

Ao criar arquivos novos ou refatorar componentes e serviços existentes:
- **Perto de 300 linhas**: procure uma divisão natural em subcomponentes ou submódulos. Divida por assunto, não só para cumprir o número.
- **Páginas e Telas**: Devem atuar prioritariamente como orquestradoras leves de alto nível (composição de layout e coordenação de fluxo), delegando abas, barras de ferramentas, tabelas, listas e painéis para subcomponentes dedicados em pastas específicas (ex: `src/renderer/src/components/{modulo}/`).
- **Modais e Drawers**: Nunca declarar modais complexos inline no mesmo arquivo da página consumidora. Cada modal deve residir em seu próprio arquivo isolado (`modals/`) e ser importado sob demanda.
- **Extração de Lógica Pura**: Regras de negócio, cálculos analíticos, mapeamentos de dados, parsers e formatações devem ser extraídos para arquivos auxiliares em `utils/` ou `hooks/`, liberando o JSX dos componentes visuais e permitindo cobertura por testes unitários puros.

## Convenções de código e idioma

- Identificadores (variáveis, funções, classes) em **inglês**.
- Comentários de código, mensagens de commit e textos de UI em **português (Brasil)**.
- Commits seguem **Conventional Commits** (`feat(escopo):`, `fix(escopo):`, `test(escopo):`,
  `perf(escopo):`, `chore:`) com corpo descritivo em português.
- **Comandos de Commit Prontos para o Shell**: Sempre que o usuário solicitar mensagens ou sugestões de commit, forneça sempre o comando completo e formatado diretamente para execução no shell (PowerShell com `git commit -m "..." -m "..."`, comandos de `git add .`, criação de tag com `git tag -a vX.Y.Z -m "..."` e `git push --tags`), eliminando a necessidade de montagem manual.
- Ao escrever comentários, siga a política geral do Claude Code: só comente o "porquê" não
  óbvio, nunca o "o quê".

## Central de Ajuda acompanha cada funcionalidade nova

A Central de Ajuda ([src/renderer/src/pages/HelpPage.tsx](src/renderer/src/pages/HelpPage.tsx))
é a documentação que o usuário final lê dentro do app. **Toda funcionalidade visível ao
usuário (tela, aba, modo, integração, tool MCP ou mudança de atalho) só está pronta quando a
Ajuda também foi atualizada, no mesmo commit/PR.** Não deixe para depois: a Ajuda já ficou
várias versões atrás (APM, Statement Tracer, WinThor Start, criptografia de segredos e
contagem de tools MCP ausentes ou desatualizadas).

A página segue o desenho das Configurações: menu lateral por grupos (`components/help/helpSections.ts`), busca no menu
(`utils/helpSearch.ts`, que indexa FAQ, módulos e atalhos) e uma seção por vez em `components/help/tabs`. Seção nova entra
em `HELP_SECTIONS` e `HELP_SECTION_GROUPS`; o `Ctrl+K` é do Quick Launcher, não da busca da Ajuda.

Checklist ao entregar uma funcionalidade:

- **Guia dos Módulos** (seção `modules`): adicione um bullet no card do módulo afetado ou crie um
  card novo (`ModuleCardShell page="id"`) para página nova; `HelpModulesTab.test.tsx` cobra um card por tela do menu.
- **Visão Geral**: a lista de módulos sai de `appPages.ts`; página nova aparece sozinha.
- **FAQ** (`faqList`): se o uso não for óbvio (pré-requisito, configuração, permissão,
  porta, troubleshooting), adicione uma pergunta com `tags` pesquisáveis.
- **Atalhos** (`keyboardShortcuts`): o `shortcut` de cada tela fica em
  [headerNavConfig.ts](src/renderer/src/components/header/headerNavConfig.ts) (módulos) ou em
  [appPages.ts](src/renderer/src/utils/appPages.ts) (Integrações, Configurações e Ajuda); menu, busca rápida,
  teclado e a tabela da Ajuda leem daí. Atualize à mão só a tabela do README.
- **Nome da tela**: um só, em `appPages.ts`. Menu, aba, busca e título usam `getAppPage(id).label`; o nome antigo vira
  `keywords`. Caminho até uma seção das Configurações se escreve com `settingsPath()`.
- **Números citados** (quantidade de tools MCP, portas padrão, limites): confira contra o
  código ou contra [docs/MCP_TOOLS.md](docs/MCP_TOOLS.md) em vez de copiar o texto antigo.
- Use os nomes exatos da UI (rótulos de abas e botões) para o usuário achar o que o texto
  descreve, e não descreva comportamento que o código não tem.
- Se houver tour da página em
  [onboarding/tourSteps.ts](src/renderer/src/components/onboarding/tourSteps.ts), revise
  também.

## Métricas de adoção e impacto

A decisão e o plano estão em
[docs/decisions/0001-medir-adocao-e-impacto.md](docs/decisions/0001-medir-adocao-e-impacto.md)
(épico [#11](https://github.com/wanderalvess/dev-manager/issues/11)). As métricas mostram
quantas pessoas usam o app (Dev e QA) e quantas horas cada automação economiza. Os números
são lidos no Portal Tech V&D. Ao implementar ou alterar qualquer automação:

- **Só contadores e durações.** Nunca grave nem envie SQL, caminhos, schemas, prompts,
  respostas da IA ou credenciais. Use o ID aleatório da instalação, nunca nome ou e-mail.
- **Automação nova registra uso** no service de métricas (pipeline, deploy, módulos de QA,
  backup, rotinas). Tool MCP nova entra na contagem pelo wrapper de `registerTool` em
  [src/mcp/index.ts](src/mcp/index.ts), sem código extra.
- **Persistência em arquivo**, nunca em memória: o MCP roda em outro processo (ver a regra
  de estado entre processos acima).
- **O JSON de uso é contrato com o Portal Tech** (`agile-space-backend`). Mudou o formato,
  sobe o `schemaVersion` e atualiza o backend no mesmo ciclo.
- **Envio só depois que o usuário configurar** a URL ou a pasta compartilhada. URL interna e
  chave nunca entram no código (repositório público).
- **Mantenha o trailer `Co-Authored-By`** nos commits feitos com IA. É a fonte da métrica de
  desenvolvimento com IA citada na decisão.

### Tempo economizado (issue #13)

O cálculo é *usos com sucesso × tempo manual − tempo real*, por dia e por automação, com piso em
zero ([src/shared/usageImpact.ts](src/shared/usageImpact.ts)). Ao mexer em automações:

- **Automação nova com equivalente manual** entra em `USAGE_BASELINE_DEFINITIONS`
  ([src/shared/usageBaselines.ts](src/shared/usageBaselines.ts)), e a tool MCP dela em
  `MCP_TOOL_TO_BASELINE_KEY`. Testes impedem chave sem ação rastreada e tool inexistente.
- **O tempo padrão é uma estimativa, não uma medição.** Nunca apresente economia calculada com o
  padrão como fato: a origem (`default` ou `user`) acompanha o número até a tela, o CSV e a tool
  MCP, e a economia é separada em confirmada e estimada.
- **Só o tempo dos usos com sucesso (`okMs`) abate a economia.** Falha não economiza nada.
- **A economia é conservadora de propósito**: o piso em zero vale por dia e ação, não por uso.
  Não "melhore" isso para o número subir.
- **Mudou o formato do contador?** Arquivos antigos precisam continuar válidos (ver
  `normalizeStore`); só suba o `schemaVersion` para mudança incompatível.

## Versionamento, Changelog e Release

O modal de **"Novidades da Versão"** que o usuário vê ao abrir o app após um update
([useAppShellOnboarding.ts](src/renderer/src/hooks/app/useAppShellOnboarding.ts)) consome diretamente a seção mais
recente de [CHANGELOG.md](CHANGELOG.md). Portanto, **manter o CHANGELOG, o `package.json`
e o catálogo de tools sincronizados é obrigatório a cada fechamento de
versão ou entrega de funcionalidade relevante.**

Mudança que o usuário percebe ganha um arquivo próprio em [changelog/](changelog/README.md), no mesmo PR; **não edite o
`CHANGELOG.md` fora da release**. A versão sobe num PR `release/X.Y.Z` (ou no próprio PR
de um fix urgente). Comandos e plano B em [docs/RELEASE.md](docs/RELEASE.md).

Checklist automático a cada ciclo de versão / release:

1. **`package.json` e `package-lock.json`**:
   - Incrementar a versão seguindo SemVer (`patch` para correções/ajustes internos,
     `minor` para features novas, `major` para mudanças que quebrem compatibilidade).
2. **`CHANGELOG.md`**:
   - Depois de subir a versão, rodar `npm run changelog:release`: cria a seção `## [X.Y.Z] - AAAA-MM-DD` com os arquivos
     de `changelog/` e os apaga. Não montar a seção à mão.
   - Utilizar as subseções padrão: `### Adicionado`, `### Alterado`, `### Corrigido` e `### Segurança`.
   - Redigir em português claro com foco no benefício para o desenvolvedor/usuário final
     (o que mudou, onde acessar na interface e como utilizar).
3. **Catálogo de Ferramentas MCP (`docs/MCP_TOOLS.md`)**:
   - Se tools MCP foram criadas ou alteradas, atualizar a contagem total no texto (ex: `123 ferramentas`)
     e incluir a tool com título, descrição resumida e exemplo prático de prompt entre aspas (`> "..."`).
4. **Versão no código**:
   - Vem do `package.json`; não há número para alinhar. Nunca escreva a versão do Hub no código: na interface use
     `BUNDLED_APP_VERSION` ([bundledVersion.ts](src/renderer/src/utils/bundledVersion.ts)); no servidor e no MCP,
     `readPackageVersion` ([packageVersion.ts](src/main/utils/packageVersion.ts)).
5. **Tags Git e Commits**:
   - Manter a tag correspondente (`vX.Y.Z`) criada no commit que introduz a versão, garantindo
     que não existam versões no CHANGELOG sem tag no Git ou tags órfãs sem seção no changelog.

Armadilhas já vistas no fechamento de versão:

- No `package-lock.json` mude só as linhas 3 e 9 (a versão do app). Substituir o número no arquivo inteiro
  altera dependências com a mesma versão (o `mime-db`, por exemplo).
- Ordem: PR com CI verde → merge → tag em `origin/main` (`git tag -a vX.Y.Z -m "vX.Y.Z"` + `git push origin vX.Y.Z`).
  O [release.yml](.github/workflows/release.yml) roda sozinho no push da tag: confere tag × `package.json` × CHANGELOG × `main`,
  roda `npm run build:electron` e `npm run release:publish` num runner Windows. Conferir com `gh release view` (instalador,
  portátil e `latest.yml`, sem rascunho). Manual, se o workflow falhar: `npm run build:electron` → desfazer as mudanças em
  `build/installerHeader.bmp` e `build/installerSidebar.bmp` → `npm run release:publish`.
- Nunca crie junção para `node_modules` dentro de um worktree: `git worktree remove --force` apaga o conteúdo do
  destino.

## Ambientes WinThor (INFR-Docker)

O Hub cria, verifica e diagnostica ambientes WinThor (Oracle, WTA/Karaf e WSH em Docker no WSL) rodando os scripts do
repositório INFR-Docker. O comportamento dos scripts que o Hub assume, as decisões de tela e o que falta validar
estão em [docs/decisions/0004](docs/decisions/0004-ambientes-winthor-infr-docker.md). A lógica pura fica em
`src/shared/infr*.ts` (com teste ao lado), os serviços em `src/main/services/infr/`. Comando destrutivo aparece só
para copiar: o Hub nunca o executa.

A tela chama-se **Ambiente WinThor** e o assistente, **Assistente do ambiente**. A pessoa escolhe **Ambiente local
(Windows)**, **Ambiente Docker** ou **Ver os dois**; cada ambiente tem o próprio painel e assistente. No local, Oracle, WTA
(serviço `WinThor`) e WSH (serviço `winthor-integracao-core`) são lidos dos serviços do Windows; sem Oracle instalado,
vale o banco que o WTA usa. O `WinthorASD` é outro componente, não o WTA. Decisões, o que foi testado e o que nunca
rodou (instalação sem telas do WSH e dos complementos do PDV) estão em [docs/decisions/0006](docs/decisions/0006-ambiente-winthor-local-no-windows.md).
Comando PowerShell que busca serviço por nome literal vai em `try { ...; exit 0 } catch { ...; exit 1 }`: nome ausente faria
o `-Command` sair com código 1, e o `catch` mantém o erro numa falha de verdade.

Na instalação sem telas do WTA o instalador deixa o texto `$serverhost` em `IPMOBILE` e `URL_MENSAGEIRO` de
`PCPARAMFILIAL`; o WTA confere esse IP ao subir e se desliga. O Hub troca por `localhost` logo depois do instalador,
reinicia o serviço e espera o login responder (POST com credencial inválida; um GET dá 405 mesmo com o WTA pela metade).
Tudo depende do banco responder: WTA e WSH só são instalados com o banco no host e porta informados (ou no alias do
`tnsnames.ora`), e o formulário do WSH sugere o banco do `core.data.json` do WTA instalado.

## Servidores MCP externos (Jira & Zephyr)

Além de ser servidor MCP, o Hub é **cliente** dos servidores cadastrados em Integrações & Tokens (`McpClientService`). A tela
**Jira & Zephyr** publica casos e ciclos chamando as tools direto. O pedido de autorização do servidor (elicitação) aparece em
`McpElicitationHost`, montado uma vez em `AppGlobalModals`: nunca responda por código nem pré-selecione opção. Teste com
`src/main/services/mcp/testing/fakeZephyrServer.mjs`, nunca contra o Zephyr real. Decisões e armadilhas do SDK em
[docs/decisions/0014](docs/decisions/0014-casos-e-ciclos-do-zephyr-pelo-mcp.md). O guia de uso existe na Ajuda
(`zephyrGuideData.ts`) e em [docs/guia-jira-zephyr.md](docs/guia-jira-zephyr.md): mude os dois juntos.

## Proibição de Caminhos Hardcoded & Nomes Genéricos

- **Nunca chumbar caminhos absolutos ou específicos de usuário no código**: Caminhos de diretórios, pastas de projetos ou executáveis informados pelo usuário no chat (ex: `C:\Users\...\`) são de seu ambiente pessoal.
  - Devem ser expostos como campos editáveis na tela de **Configurações** (`AppSettings`) com busca no Windows Explorer.
  - Para detecção automática, busque subdiretórios genéricos conhecidos dentro do diretório de projetos configurado (`settings.projectsPath`) ou pastas irmãs (`../`).
  - Nunca crie fallbacks que dependam de diretórios de usuário específicos (`C:\Users\<nome>\...`).
- **Nomenclatura Genérica na UI**: Rótulos de campos, títulos e mensagens devem ser genéricos e autoexplicativos (ex: *"Diretório do Projeto de Testes Automatizados (Cypress)"* em vez de nomes específicos de uma única máquina/repositório privado), com placeholders e tooltips instrutivos.

## Consistência de Design e Design System

- **Manter sempre o design visual do sistema**:
  - Respeitar a identidade visual do Hub Manager nos dois modos (claro e escuro) e nos seis temas; uma instalação nova abre no tema Papel claro. Use só tokens semânticos (`bg-card`, `border-border`, `primary`, `foreground`, `muted-foreground`, `success`/`warning`/`danger`/`info`) e confira a tela nova no claro e no escuro.
  - Fontes: Plus Jakarta Sans (texto) e JetBrains Mono (`font-mono`), empacotadas via `@fontsource-variable` e ligadas em `--font-sans`/`--font-mono` no `@theme` do [index.css](src/renderer/src/index.css). Não volte a carregar fonte de CDN (o CSP só aceita `'self'`) nem a definir a família em `@layer base`: as utilities `font-sans`/`font-mono` vencem.
  - Não coloque `color`, `fill` ou `stroke` na transição global de `*`: são herdadas e a troca de tema passa a demorar mais de um segundo. Cor de texto animada é `transition-colors` no próprio elemento.
  - Não introduzir elementos ou componentes com estilos desconexos ("AI slop", botões fora do padrão, fontes não mono onde se espera mono, ou quebras de alinhamento).
  - Manter consistência nos ícones (`lucide-react`), densidade de dados, estados de loading, tooltips e feedback sonoro/visual (toasts).

### Largura das páginas

Página ocupa a janela inteira: nada de `max-w-*xl mx-auto` na raiz. Use [PageHeader](src/renderer/src/components/ui/PageHeader.tsx), raiz
`h-full w-full flex flex-col px-4 py-3 md:px-5 md:py-4` e o conteúdo em colunas com rolagem própria a partir de `lg`. Limite de largura
só em texto corrido (guias, parágrafos). Confira a tela em cerca de 1660x930 e em 1024x768.

### Cabeçalho e estados da página

- Toda página começa com `<PageHeader page="id">`: título e ícone vêm de `appPages.ts`. Estado vai em `status`, abas em `tabs` e ações em
  `actions`; o que está no cabeçalho não se repete no corpo. O botão do tour só existe ali (`onOpenTour`, [PageTourButton](src/renderer/src/components/ui/PageTourButton.tsx)).
- Carregando, erro e vazio usam `LoadState`/`EmptyState` ([LoadState.tsx](src/renderer/src/components/ui/LoadState.tsx)). Falha de leitura nunca aparece como lista vazia.
- Página que lê dados registra a recarga com `usePageRefresh('id', recarregar)`: é o que o botão Atualizar do topo chama. Não registre nada que descarte rascunho.
- `z-index` de camada (confirmação, tour, avisos) vem de [layers.ts](src/renderer/src/components/ui/layers.ts); copiar texto é `copyText`/`useCopyToClipboard`.
- Texto que cita uma seção das Configurações é conferido pelo teste `settingsPath.test.ts`: seção que não existe quebra o teste.

### Diálogos e feedback

Não use `window.confirm`/`alert`. Confirmar uma ação é `await requestConfirm({ title, message, tone })`
([components/ui/confirmService.ts](src/renderer/src/components/ui/confirmService.ts), funciona em hooks e fora de componentes, o
`ConfirmHost` fica em `AppGlobalModals`); aviso que precisa ser lido é `showNotice`; feedback rápido é `showToast`. Modal novo parte de
[components/ui/Modal.tsx](src/renderer/src/components/ui/Modal.tsx) (portal, Esc, foco preso, ARIA) em vez de repetir `fixed inset-0`;
49 modais já usam o `Modal` (modo `bare`, que só dá o comportamento e mantém o layout do próprio modal). Ainda fazem `fixed inset-0` à mão, por terem comportamento próprio: `BindVariablesModal`, `SaveSnippetModal`, `TableSpecModal`, `QualityAddItemModal`, `LogExceptionAnalyzerDrawer`, `MarkdownReader`, `QuickLauncherModal` e o onboarding; e os menus com clique-fora (candidatos a um `Popover`). Editores e formulários nascem com `closeOnEscape={false}` e `closeOnBackdrop={false}` para não descartar o que foi digitado.
