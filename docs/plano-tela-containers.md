# Plano: tela Containers com muitos containers, logs utilizáveis e console interno

Status: em andamento (2026-12-09). Fases A, B e C (menos C5) feitas. Decisões: D1 modal grande; D2 visão compacta a partir de 8 containers sem preferência salva; D3 conforme ADR 0005 (texto livre só no Electron; servidor e MCP só leitura do catálogo por id; "altera" pede confirmação); D6 `localStorage`. B3: visualizador próprio em vez do `TerminalViewer`. C1: abas Logs e Console; Inspecionar continua no modal próprio. Fase D feita (tour e ajuda atualizados). C5 estudado (recomendação: adiar). D5: catálogo do WSH montado a partir do `entrypoint.sh` e do Dockerfile do INFR-Docker (branch feature/imagem-por-versao); falta só a conferência de quem mantém o INFR-Docker.

## 1. O que o usuário relatou

1. Com muitos containers não há filtro que ajude: a lista vira uma rolagem longa.
2. O log do container é pequeno demais para trabalhar.
3. O terminal abre numa janela externa; às vezes seria melhor interno, com sugestão de comandos.

## 2. Como a tela funciona hoje (lido no código)

| Parte | Arquivo | Situação |
|-------|---------|----------|
| Página | `pages/ContainersPage.tsx` | O estado `filter` é só texto; `filteredContainers = filterContainers(data.containers, filter)`. |
| Filtro | `utils/dockerContainerUtils.ts` (`filterContainers`) | Casa nome, imagem, id e portas, nessa ordem de campos, sem status, tipo, ambiente nem ordenação. |
| Campo de busca | `components/containers/header/ContainersActionsBar.tsx` | Input fixo de `w-44`; sem limpar, sem atalho. |
| Contadores | `ContainersStatusBar.tsx` | "N rodando / N parados / Total" são só informação, não filtram. |
| Área rolável | `ContainersMainArea.tsx` | Compose, barra de grupos, barra de lote e lista rolam juntos: antes do primeiro container há ~270 px de painéis. |
| Lista | `ContainerListSection.tsx` | `grid-cols-1 gap-3` de `ContainerCard` (título, métricas/gauges, ações). Sem agrupar, sem visão compacta. Estado vazio por filtro só tem texto, sem "limpar filtro". |
| Tipo do container | `utils/containerCardKind.ts` | `containerCardKinds(nome)` marca oracle/wta/wsh pelo nome. Já existe. |
| Logs | `modals/ContainerLogsModal.tsx` + `hooks/containers/useContainerLogs.ts` | Modal `max-w-4xl h-[82vh]`, fonte `text-2xs`, filtro de texto `w-28` escondido em telas pequenas. Busca `docker logs --tail N` (100 a 1000) numa chamada só; "Live" refaz a chamada inteira a cada 3 s. Sem maximizar, sem filtro por nível, o log inteiro vira uma string única. |
| Terminal | `main/services/docker/dockerTerminal.ts`, IPC `docker:open-terminal` | `wt.exe -w 0 nt wsl -d <distro> -- docker exec -it <id> <shell>` (fallback `cmd.exe`). Shell só `bash`/`sh`/`zsh`. Janela externa. |
| Visualizador já pronto | `components/TerminalViewer.tsx` + `components/terminal/*` | Busca, tipo de filtro, quebra de linha, rolagem automática, maximizar, copiar, limpar, campo de comando (`onSendCommand`, `onAbort`). Hoje serve ao console do Karaf. |
| Utilitários de log | `utils/logsFilterUtils.ts`, `utils/logsSearchUtils.ts` | Existem; verificar antes de criar filtros de log novos. |

Não foi lido: o corpo de `ContainerCard` e de `card/*` (altura real de cada cartão), `TerminalLogLine` (se colore níveis e entende
o prefixo de `--timestamps`) e `package.json` (se há biblioteca de lista virtualizada). Cada um vira uma verificação no item que depende dele.

## 3. Restrições do projeto que valem aqui

- Lógica pura em `utils/` (ou `shared/`) com `.test.ts` ao lado; componentes só montam (AGENTS.md: "Extração de Lógica Pura").
- Visual: tokens do tema (`bg-card`, `border-border`, `text-muted-foreground`, `primary`), ícones `lucide-react`, modais pelo `components/ui/Modal`,
  confirmações por `requestConfirm`, sem `window.confirm`.
- Envio ao renderer por `safeSend`; capacidade nova de service exposta nos três entry points (Electron, servidor, MCP) ou a exceção documentada.
- Nada de caminho de usuário chumbado; rótulos genéricos.
- O servidor HTTP/MCP não tem login nem isolamento por usuário (AGENTS.md): executar texto livre em container por ali está fora de questão (ver D3).
- Saída e comandos que podem conter segredo passam por `maskDiagnostic`/`maskEnvText` ao copiar, baixar ou exportar.

## 4. Fase A: encontrar o container certo (filtro, visões, ambientes)

- [x] **A1 Barra de filtros fixa.** Fica no topo da área rolável (sticky) com: texto (o atual, mais largo e com botão limpar),
  chips de **status** (Todos / Rodando / Parados / Com problema: `restarting`, `exited` com código ≠ 0) com contagem,
  chips de **tipo** (Oracle / WTA / WSH / Outros, por `containerCardKinds`) e seletor de **ambiente** (ver A3).
  Os contadores atuais de `ContainersStatusBar` passam a ser esses chips.
- [x] **A2 Ordenação.** Nome, estado, ambiente, CPU, memória, mais recente. Padrão: ambiente, depois papel (oracle, wta, wsh).
- [x] **A3 Ambiente por nome.** Função pura `containerEnvName(nome)`: `oracle-<nome>`, `wta-<nome>`, `wsh-<nome>` → `<nome>` (os papéis
  vêm de `INFR_ROLES` em `infrEnvCheck.ts`, não duplicar a lista). Containers fora do padrão ficam em "Outros".
  Não confundir com os **grupos** definidos pelo usuário (`ContainerGroupsBar`): o ambiente é automático, o grupo é manual.
- [x] **A4 Visão compacta.** Tabela densa (estado, nome, ambiente/papel, portas, CPU, memória, ações em ícones) alternável com os cartões
  atuais, preferência persistida. Medir a altura do cartão atual antes de fixar o limite; proposta: compacta por padrão a partir de 8 containers (D2).
- [x] **A5 Agrupar por ambiente.** Seções recolhíveis "develop", "homologacao"..., cada uma com subir/parar o ambiente na ordem certa
  (banco antes do WTA), reaproveitando o que `infrEnvStart`/`useContainerEnvironments` já fazem. Só como visão, sem duplicar a lógica de subida.
- [x] **A6 Espaço do topo.** Painéis Docker Compose e Grupos recolhidos por padrão quando há containers, com resumo em uma linha.
- [x] **A7 Estado vazio por filtro.** Texto "nenhum corresponde" com botão **Limpar filtros** e o resumo do que está ativo.
- [x] **A8 Lote.** `useContainerBatch` já recebe `filteredContainers`: "selecionar todos" deve agir só no que está filtrado e a barra de lote
  deve dizer quantos estão selecionados e quantos ocultos pelo filtro. Cobrir com teste.
- [x] **A9 Atalhos.** `/` foca o filtro, `Esc` limpa. Conferir conflitos com atalhos globais.
- Lógica pura: ampliar `dockerContainerUtils.ts` (`filterContainers(containers, { texto, status, tipo, ambiente })`, `sortContainers`,
  `groupByEnvironment`, `containerEnvName`) com testes em `dockerContainerUtils.test.ts`.
- Pronto quando: com 30 containers de 4 ambientes, achar "os parados do ambiente X" leva um clique, e o resultado respeita a seleção em lote.

## 5. Fase B: logs que dá para trabalhar

- [x] **B1 Tamanho.** Modal passa de `max-w-4xl h-[82vh]` para quase a tela toda (`max-w-[96vw] h-[92vh]`), com botão maximizar e tela cheia.
  Alternativa maior: painel acoplado à tela, redimensionável, para ver a lista e o log juntos (D1). Recomendo começar pelo modal grande.
- [x] **B2 Fonte e barra.** Trocar `text-2xs` por tamanho ajustável (A− / A+, persistido, padrão `text-xs`); barra de ferramentas em duas linhas;
  filtro com largura flexível e sempre visível (hoje `hidden sm:block`).
- [x] **B3 Reaproveitar `TerminalViewer`.** Ele já tem busca, tipo de filtro, quebra, rolagem automática, maximizar, copiar e limpar. O modal
  atual não rola para o fim sozinho. Verificar `TerminalLogLine` (cor por nível, prefixo `--timestamps`) antes de decidir entre reaproveitar e estender.
- [x] **B4 Filtro por nível.** Chips ERROR / WARN / INFO / DEBUG / TRACE com contagem, e **ocultar DEBUG/TRACE** com um clique: em um WTA com
  `rootLogger` em TRACE, as linhas úteis ficam soterradas (caso real de 2026-12-08, ver `plano-diagnostico-queda-wta-infr.md`).
  Parser de nível puro (`parseLogLevel`) para os formatos vistos: `| DEBUG |` do Karaf, `ERROR`/`WARN` soltos, linhas de continuação de stack trace
  herdam o nível da linha anterior. Verificar `logsFilterUtils.ts` antes de criar arquivo novo.
- [x] **B5 Busca melhor.** Destaque das ocorrências, "anterior/próximo", contador, "ir ao fim" e pausar a rolagem automática.
- [x] **B6 Mais linhas e janela de tempo.** Até 5.000 e "desde" (`--since`: 5 min, 1 h, hoje). Aviso quando o log retornado começa depois da criação do
  container (rotação do `json-file`, `HostConfig.LogConfig`): o início se perdeu.
- [x] **B7 Streaming de verdade.** Hoje "Live" é uma chamada completa a cada 3 s. Novo canal que roda `docker logs -f --tail N --timestamps` e envia
  pedaços por `safeSend`, para ao fechar o painel ou trocar de container, reconecta com `--since` quando o container reinicia (`-f` termina quando o
  container para) e limita o buffer do renderer (ex.: 20 mil linhas). No servidor HTTP, manter o polling (ou SSE depois).
- [x] **B8 Desempenho de render.** O modal renderiza o log inteiro como uma string; com milhares de linhas fica pesado. Renderizar linhas em lista
  (virtualizada se `package.json` já tiver a biblioteca; se não, janelar manualmente as últimas N linhas visíveis).
- [x] **B9 Exportar.** Baixar o log filtrado ou inteiro; "copiar para suporte" com `maskDiagnostic`.
- Testes: `parseLogLevel`, filtro por nível e texto, contagem por nível, janela de buffer (puros).
- Pronto quando: abrir o log de um WTA em TRACE, ocultar DEBUG/TRACE e achar a linha `ERROR` leva segundos, em tela grande e com fonte legível.

## 6. Fase C: console interno com sugestões de comandos

Estado: o terminal é externo (`wt.exe`/`cmd.exe`), sem PTY embutido (não há xterm.js nem node-pty no projeto). Dois caminhos reais:

- **Console de comandos (sem TTY).** Cada comando roda como `docker exec <id> <shell> -lc "<comando>"` e a saída aparece no `TerminalViewer`.
  Cobre o dia a dia (listar, ler logs, consultar). Não serve a programas interativos (vim, `sqlplus` interativo, `karaf` interativo).
- **Terminal interativo real.** xterm.js + node-pty (módulo nativo: rebuild do Electron, build portátil, ConPTY com `wsl docker exec -it`). Caro e só
  funciona no Electron.

Proposta: entregar o primeiro, manter o externo como "Abrir no Windows Terminal", e decidir o segundo por spike depois de ver se a falta de TTY incomoda.

- [x] **C1 Painel com abas.** O painel do container (que é o de logs da Fase B) ganha abas **Logs · Console · Inspecionar** (o inspecionar atual
  passa a abrir aqui, sem outro modal).
- [x] **C2 Console.** Campo de comando com histórico por container (↑/↓), cancelamento (`onAbort`), saída com limite de tamanho (ex.: 2 MB) e tempo
  máximo (ex.: 60 s). Só roda em container `running`; em parado, oferece iniciar. Novo IPC `docker:exec` (id validado por `isValidContainerId`, shell
  na lista `bash|sh|zsh`), em `containersHandlers.ts` + `preload/index.ts` + `electronAPI.d.ts`.
- [x] **C3 Sugestões por tipo.** Catálogo puro `shared/containerCommandSuggestions.ts` por `containerCardKinds`, cada item com título, descrição, comando
  e risco: **leitura**, **altera o container**, **destrutivo**. Leitura executa com um clique; altera pede `requestConfirm`; destrutivo só mostra para
  copiar (regra do projeto). Candidatos, todos já usados na investigação de 2026-12-08:
  - Todos: `ps aux`, `df -h`, `cat /etc/os-release`. `env` só com saída mascarada (traz senha).
  - WTA: `<WTA_HOME>/bin/client "list"` (o cliente do Karaf aceita o comando como argumento e sai: não precisa de TTY), `... "log:get"`,
    `ls -la <WTA_HOME>/data/log`, `grep rootLogger <WTA_HOME>/etc/org.ops4j.pax.logging.cfg`. Altera: `... "log:set INFO"`.
  - Oracle: `lsnrctl status`, consultas somente leitura de sessões e locks via `sqlplus -s / as sysdba`.
  - WSH: não inventar; completar com quem mantém o INFR-Docker (D5).
  Os caminhos do WTA (`/opt/pcsist/produtos/winthor`) vêm do `entrypoint.sh` do INFR-Docker: ficam numa constante documentada como suposição, como as do ADR 0004.
- [x] **C4 Segurança.** Texto livre só pelo Electron (IPC). Servidor HTTP e MCP, se expuserem algo, só os comandos do catálogo **de leitura, por id**
  (a tela/cliente nunca manda o texto) (D3). Saída copiada/exportada passa por `maskDiagnostic`. Registrar a decisão em um ADR novo (0005) quando implementar.
- [x] **C5 Spike do terminal interativo (estudo no repositório, sem instalar nada).** xterm.js + node-pty: custo de build, instalador, comportamento no WSL, e se vale. Só depois de C1 a C4 em uso.
  Achados em 2026-12-09: Electron 44 e electron-builder 26 (alvos nsis e portable); o projeto não tem xterm.js nem node-pty;
  nesta máquina há Node 22 e Python, mas não achei o compilador C++ do Windows (`cl`), que o node-pty precisa se não houver binário
  pronto para o Electron 44. Já existe precedente de módulo nativo desempacotado do asar (`asarUnpack` do onnxruntime e do tokenizers),
  então o empacotamento comporta mais um. Sem PTY, `spawn` com `-it` falha ("the input device is not a TTY"): o Console atual usa
  `docker exec` sem `-t` de propósito. **Não testado:** compilar ou baixar o node-pty para o Electron 44, nem o ConPTY com `wsl docker exec -it`.
  **Recomendação:** adiar (D4). O Console sem TTY cobre os comandos do dia a dia e o terminal externo cobre os interativos; só reabrir
  se alguém pedir vim/sqlplus interativo dentro do Hub. Se reabrir, o primeiro teste é instalar `node-pty` e rodar `electron-rebuild`.
- Testes: catálogo (cada item tem risco e comando válido, sem segredos), `docker:exec` (validação de id, shell, limites) com `vi.fn()` nos dublês.
- Pronto quando: no container do WTA o usuário abre Console, clica "Falhas no Karaf" e vê o resultado sem sair do Hub.

## 7. Fase D: acabamento

- [x] Preferências persistidas (visão, ordenação, filtros, fonte do log, altura do painel) pelo mesmo mecanismo de outras telas (verificar o padrão antes).
- [x] Atualizar o tour da página (`CONTAINERS_TOUR_STORAGE_KEY`, `data-tour="container-list"`) e, se existir, a ajuda em `components/help/helpData.tsx`.
- [x] Se algum canal novo for exposto ao servidor/MCP: `docs/MCP_TOOLS.md`.

## 8. Ordem sugerida (esforço: P pequeno, M médio, G grande)

1. **B1, B2** (P): modal grande, maximizar, fonte maior. Resolve o "minúsculo" de imediato.
2. **A1, A2, A7, A9** (P/M): filtros por status, tipo e ambiente, ordenação, estado vazio, atalhos.
3. **B3, B4, B5** (M): visualizador reaproveitado, filtro por nível, busca melhor.
4. **A3, A4, A5, A6, A8** (M): ambiente, visão compacta, agrupar, topo enxuto, lote.
5. **C1, C2, C3, C4** (M/G): abas, console sem TTY, sugestões, segurança.
6. **B6, B7, B8, B9** (M/G): janela de tempo, streaming, render, exportar.
7. **C5** (G): spike do terminal interativo.

## 9. Decisões em aberto

- **D1** Log: modal grande e maximizável (recomendado primeiro) ou painel acoplado na tela?
- **D2** Visão compacta por padrão a partir de quantos containers? (medir o cartão atual.)
- **D3** Console: texto livre só no Electron e, em servidor/MCP, só catálogo de leitura por id? Comando que altera pede confirmação?
- **D4** Vale o terminal interativo real (xterm.js + node-pty)? Decidir pelo spike.
- **D5** Catálogo de comandos do WSH e do Oracle: o do WSH já foi montado a partir do INFR-Docker (caminhos conferidos em `wsh-winthor/Dockerfile` e `entrypoint.sh`); o do Oracle foi corrigido para rodar como o usuário `oracle` (a imagem termina como root); os dois ainda pedem validação de quem mantém o INFR-Docker.
- **D6** Onde persistir preferências (mesmo mecanismo de outras telas).

## 10. Riscos

- Log em TRACE chega a centenas de milhares de linhas em segundos: sem limite de buffer e render em lista, o renderer trava.
- `docker logs -f` termina quando o container para; sem reconexão o painel parece congelado.
- `docker exec` em container parado, pausado ou reiniciando: tratar e explicar, não falhar mudo.
- Runtime Windows vs WSL (`ctx.useWsl`, `getEngineCommand`): todo comando novo precisa funcionar nos dois.
- Console executa texto do usuário dentro do container: limites de tempo e tamanho, id e shell validados, nada exposto no servidor sem login.

## 11. Como validar

- Cada fase: `npm test` e o que o CI roda (lint → typecheck → test → ...), com os testes puros listados.
- A: criar ~30 containers de teste com nomes `oracle-/wta-/wsh-<ambiente>` em 4 ambientes e conferir filtros, ordenação, agrupamento e lote.
- B: abrir o log de um WTA em TRACE (ou gerar volume) e conferir fonte, filtro por nível, rolagem e desempenho.
- C: no WTA, rodar as sugestões de leitura; em parado, ver o aviso; cancelar um comando longo; conferir que a saída copiada sai mascarada.
