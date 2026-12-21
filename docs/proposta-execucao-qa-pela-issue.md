# Proposta: execução de QA a partir da issue

Situação: **fases 1, 2 e 3 implementadas** (a 1 no PR #214; as 2 e 3 no branch `feat/testar-pela-issue`), nenhuma validada contra o Jira e o Zephyr reais. Desvios das fases 2 e 3 em relação ao texto abaixo: a etapa Versão baixa pelo Azure (não pela CCW) e não mostra porcentagem; a etapa Issue não mostra subtarefas nem descrição; um print por passo (o modelo de evidência guarda um só); sem botão "Abrir a issue no Jira"; o PDF de cada caso vai anexado ao comentário único (não há PDF consolidado). Fase 1 (branch `feat/evidencias-zephyr-anexos-bloqueado`, ainda não validada contra o Zephyr
real). As fases 2 e 3 seguem como proposta; os itens em **Decisões em aberto** precisam de resposta antes delas.

Como a fase 1 saiu, em relação ao texto abaixo:

- O print vai anexado à **execução** (`POST /testresult/{id}/attachments`), com o número do passo no nome. O anexo **por
  passo** ficou de fora: o endereço não aparece em nenhuma fonte pública e só entra depois de validado.
- O envio tem User-Agent de reserva quando o Jira recusa por XSRF/Cloudflare, e para depois de duas falhas seguidas.
- Casos pela issue ficam em **Nova evidência**: digitar a issue lista os casos e cria uma evidência por caso marcado.
  Não há ciclo na issue: o QA informa o ciclo ao publicar.
- Bloqueado vale `Blocked` no Zephyr; prova com regras que passam não transforma passo bloqueado em aprovado.
- Continua em aberto na instância real: o formato da resposta de `/issuelink/{issue}/testcases`, se anexar na execução
  funciona de primeira, o nome do status de bloqueio e o que acontece ao publicar o mesmo caso duas vezes.

## Objetivo

Um fluxo único, do começo ao fim, que parte da issue que o QA vai testar:

1. **Issue**: informa a chave e vê o resumo da tarefa.
2. **Versão**: baixa a versão citada na issue.
3. **Casos**: carrega os casos de teste do Zephyr vinculados à issue.
4. **Execução**: roda cada caso, marca o resultado de cada passo e cola os prints.
5. **Envio**: manda o resultado e as evidências para o Zephyr e para o Jira de uma vez.

Hoje o QA faz isso em quatro lugares (Jira, Zephyr, tela **Rotinas** e tela **Evidências**) e redigita a chave da
issue, do ciclo e do caso em cada um. No fluxo, a issue é informada uma vez e cada etapa já recebe o que a
anterior descobriu.

## O que já existe e será reaproveitado

| Etapa | Onde está |
|---|---|
| Ler a issue (título, tipo, status) | `evidence:lookup-issue`, [jiraService.ts](../src/main/services/evidence/jiraService.ts) |
| Versões citadas na issue, subtarefas e vinculadas | [JiraIssueVersionsService.ts](../src/main/services/routines/JiraIssueVersionsService.ts) e [JiraIssueSearch.tsx](../src/renderer/src/components/ccw/JiraIssueSearch.tsx) |
| Passos de um caso e casos de um ciclo (Zephyr Scale DC) | `fetchZephyrCaseSteps`, `fetchZephyrCycle`, `importZephyrCycle` em [zephyrService.ts](../src/main/services/evidence/zephyrService.ts) |
| Resultado por passo, esperado e obtido | sessão de evidência (`EvidenceStep`) |
| Print por Ctrl+V, arrastar ou arquivo | [EvidencePage.tsx](../src/renderer/src/pages/EvidencePage.tsx), [evidenceImagePaste.ts](../src/renderer/src/utils/evidenceImagePaste.ts) |
| Publicar status e comentário por passo no Zephyr | `publishZephyrExecution`, [evidenceZephyrResult.ts](../src/shared/evidenceZephyrResult.ts) |
| Comentário e anexos no Jira, bug pelo passo reprovado | [jiraService.ts](../src/main/services/evidence/jiraService.ts), [bugService.ts](../src/main/services/evidence/bugService.ts) |
| Credenciais de Jira e Zephyr | Configurações › Integrações & Tokens (`getSharedCredential`), criptografadas no `config.json` |

Não há BFF nem proxy a criar: as chamadas ao Jira e ao Zephyr saem do processo principal do Electron, por um
service exposto via IPC. CORS não se aplica e o token nunca chega ao renderer.

## O que é novo

### 1. Casos e ciclos do Zephyr a partir da issue

Hoje o QA digita a chave do ciclo (`PROJ-C123`) ou do caso (`PROJ-T123`). Passa a existir
`fetchZephyrCasesByIssue(issueKey)` em `EvidenceZephyrService`, que devolve os casos vinculados à issue. Os ciclos
são derivados desses casos, se a API permitir (ver **A validar**); se não permitir, o QA continua informando o
ciclo e a tela só pré-seleciona os casos da issue.

### 2. Prints anexados à execução no Zephyr

Hoje vão só status e comentário, e a resposta do `POST .../testresult` é descartada. A publicação passa a:

1. guardar o id do resultado devolvido pelo Zephyr;
2. enviar o print de cada passo como anexo do passo correspondente (`zephyrIndex`);
3. informar quantos anexos subiram e quais falharam, sem desfazer o resultado já gravado.

O envio reaproveita os cabeçalhos que o Zephyr já exige (`User-Agent` de navegador, `Origin`, `Referer`) e a
troca de User-Agent que o anexo do Jira faz quando o Cloudflare recusa. Quando o Zephyr recusar anexos, o
caminho alternativo é o que já existe: relatório e prints na issue do Jira (*Publicar no Jira*).

### 3. Status Bloqueado

`EvidenceStep.result` ganha `blocked`, mapeado para o status de bloqueio do Zephyr. Afeta o resumo da evidência
(`summarizeEvidence`), o relatório, o comentário do Jira e o filtro de passos. Só entra se o time usar esse
status (decisão 3).

### 4. O fluxo guiado "Testar pela issue"

Uma tela com as cinco etapas numa trilha no topo. A issue e o progresso ficam sempre visíveis; a etapa atual
ocupa o resto da tela. O QA pode voltar a uma etapa anterior e retomar depois: o fluxo é salvo em arquivo, junto
das evidências, e reabre de onde parou.

```
 PROJ-1234 · História · Em homologação · Ajuste no cálculo do pedido
 ① Issue ✓ ── ② Versão ✓ ── ③ Casos ✓ ── ④ Execução 2/3 ── ⑤ Envio
┌───────────────────────────────────────────────────────────────────────┐
│ Caso PROJ-T102 · Cancelar pedido                    [‹ anterior] [próximo ›] │
│  1. Abrir a rotina 316      esperado: tela abre     [Aprovado ▾]  🖼 print │
│  2. Cancelar o pedido 1234  esperado: status C      [Reprovado ▾] 🖼 print │
│  Ctrl+V cola o print no passo selecionado                              │
└───────────────────────────────────────────────────────────────────────┘
```

| Etapa | O que o QA vê e faz | Base |
|---|---|---|
| ① Issue | Digita a chave ou cola o link; vê título, tipo, status, subtarefas e vinculadas | `lookupIssue`, `JiraIssueVersionsService` |
| ② Versão | Versões citadas na issue, por branch; *Baixar* instala a rotina e mostra o andamento. Pode pular se a versão já está instalada | `JiraIssueSearch` + instalação de rotina (CCW/Azure) da tela **Rotinas** |
| ③ Casos | Casos do Zephyr vinculados à issue, com a contagem de passos; marca os que vai rodar e confirma o ciclo | item 1 + `fetchZephyrCycle` |
| ④ Execução | Um caso por vez: passos com dados de teste e esperado, resultado por passo, obtido, print por Ctrl+V/arrastar, bug pelo passo reprovado | sessão de evidência, uma por caso (`importZephyrCycle`) |
| ⑤ Envio | Resumo por caso (aprovados, reprovados, bloqueados, prints). Um *Enviar* publica no Zephyr e no Jira; cada destino mostra se deu certo e pode ser reenviado sozinho | itens 2 e 3 + `publishToJira` |

Regras do envio (etapa ⑤):

- Pede confirmação antes de escrever fora e recusa enquanto houver passo pendente, como hoje.
- **Zephyr**: um resultado por caso, com status e comentário por passo e o print anexado ao passo.
- **Jira**: um comentário só na issue, com o resumo de todos os casos e o relatório em PDF anexado. Hoje a
  publicação é por evidência; o fluxo junta os casos da issue num comentário, o que pede uma variação de
  `buildJiraComment` e do relatório para várias sessões.
- Falha num destino não desfaz o outro: a tela mostra o que subiu, o que falhou e como resolver.

A tela **Evidências** continua existindo para evidência avulsa e para desenvolvimento. O fluxo cria evidências
normais, que aparecem no histórico dela com a marca da issue.

## Arquitetura

- **Service**: os métodos novos ficam em `EvidenceZephyrService` (hoje com 95 linhas). O envio de anexos vai para
  um módulo próprio (`evidence/zephyrAttachments.ts`) para respeitar o teto de 300 linhas.
- **Lógica pura** em `src/shared/`, com teste ao lado: leitura da resposta de casos por issue, montagem do plano
  de anexos (qual print vai para qual passo) e o mapeamento do status Bloqueado.
- **IPC**: canais `evidence:fetch-zephyr-issue-cases` e ajuste no retorno de `evidence:publish-zephyr`; preload em
  [evidenceApi.ts](../src/preload/evidenceApi.ts) e adaptador `desktopOnly` em `webBridge/evidence.ts`.
- **Estado do fluxo**: `IssueRunService` guarda em arquivo (ao lado de `evidencias/`) a issue, a versão escolhida,
  o ciclo, os casos, as evidências criadas e o que já foi enviado. Sem isso o fluxo se perderia ao fechar o app.
- **Renderer**: página `IssueRunPage` em **Qualidade**, como orquestradora leve; uma etapa por componente em
  `components/issueRun/steps/` e um hook `useIssueRun`. A etapa ④ reaproveita os componentes de passo de
  `components/evidence/` (`StepCard` e afins), sem copiar.
- **Sem UI otimista** nas escritas externas: a publicação continua pedindo confirmação (`requestConfirm`,
  `confirmed: true`) e recusando passo pendente. O estado de carregamento e o erro seguem o padrão "Como
  resolver" das outras telas.
- **Só desktop**, como o resto de Evidências.

## Fases

O fluxo só faz sentido inteiro, mas dá para construir em três entregas que já funcionam sozinhas:

1. **Zephyr**: casos pela issue, anexos na execução, status Bloqueado. Quem já usa Evidências passa a ter os
   prints no Zephyr.
2. **Fluxo, etapas ① a ④**: issue, versão, casos e execução, com o estado salvo. O envio ainda é o de cada
   evidência.
3. **Etapa ⑤**: envio único para o Zephyr e o Jira, com o comentário e o relatório consolidados.

Cada fase fecha com Central de Ajuda, `CHANGELOG.md` em `[Não lançado]`, registro de uso no service de métricas
(e linha de base em `USAGE_BASELINE_DEFINITIONS`) e teste das funções puras.

## A validar na instância do Zephyr Scale DC

Os caminhos abaixo vêm da documentação pública da API do Zephyr Scale Data Center e ainda não foram chamados
contra a instância da empresa. Validar com um `curl` antes de codar a fase 1:

| Pergunta | Chamada esperada |
|---|---|
| Casos vinculados à issue | `GET /issuelink/{issueKey}/testcases` |
| Ciclos da issue | conferir se `GET /testrun/search` filtra por issue; se não, derivar dos casos |
| Id do resultado criado | corpo da resposta de `POST /testrun/{ciclo}/testcase/{caso}/testresult` |
| Anexo na execução | `POST /testresult/{id}/attachments` (multipart, campo `file`) |
| Anexo no passo | `POST /testresult/{id}/step/{índice}/attachments` |
| Nome do status de bloqueio | lista de status de resultado do projeto |
| Limite de tamanho de anexo e tipos aceitos | configuração do Jira |
| Publicar de novo o mesmo caso | cria outro resultado ou atualiza o anterior? Define se o Hub avisa antes de republicar |

## Decisões em aberto

Já decidido: é um fluxo único, numa tela própria, e "aplicar a versão" é **baixar a versão** citada na issue.

1. **Baixar a versão cobre só a rotina (CCW/Azure) ou também o WSH e o WTA?** A proposta assume a rotina, que já
   funciona a partir da issue. Incluir WSH/WTA aumenta a etapa ②.
2. **O time usa o status Bloqueado no Zephyr?** Se não, o item 3 sai do escopo.
3. **Print vai para o passo ou para a execução?** Recomendação: para o passo, e para a execução quando o passo
   foi criado à mão no Hub (sem índice no Zephyr).
4. **No Jira, um comentário para a issue inteira ou um por caso?** Recomendação: um só, com todos os casos.
5. **Issue sem caso vinculado no Zephyr**: o fluxo deixa informar o ciclo ou os casos à mão, ou segue só com
   evidência livre? Recomendação: deixa informar à mão.

## Fora do escopo

- Criar casos ou ciclos no Zephyr (continua na tela **Jira & Zephyr**, via MCP).
- Modo Web/Docker.
- Mudar o status da issue no Jira.
