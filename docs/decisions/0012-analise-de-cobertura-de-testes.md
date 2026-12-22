# 0012 — Análise de cobertura de testes dentro do Hub

- **Data:** 2026-12-20
- **Estado:** entrada definida em 2026-12-22 (ver "Respostas do usuário"), **nada implementado**. Hoje a análise é feita
  num Gem do Gemini (fora do Hub); o prompt desse Gem **não está no repositório** e é a peça que falta.

## Problema

Antes de testar uma entrega, o QA precisa saber se os casos de teste existentes cobrem o que mudou. Hoje ele cola a
issue e os casos num Gem do Gemini, lê a resposta e monta a matriz de teste à mão. O pedido é fazer isso dentro do
Hub: ler a issue e os casos, apontar o que está coberto e o que falta, gerar a matriz e um PDF, e oferecer um botão
"valida cobertura".

## O que já existe

- **Issue do Jira:** `EvidenceJiraService.getIssueDetails` / `lookupIssue` (`src/main/services/evidence/jiraService.ts`).
- **Casos do Zephyr (Scale Data Center):** `EvidenceZephyrService.fetchZephyrCaseSteps` e `fetchZephyrCycle`
  (`src/main/services/evidence/zephyrService.ts`); validado com um caso real (ver `docs/plano-qa-zephyr-e-chat-mcp.md`).
- **IA:** `LlmService` (Anthropic, Gemini, OpenAI-compatível; chat de texto, sem tool use) com controle de custo no
  `AiUsageService`.
- **PDF:** `EvidenceService` já gera PDF de evidência (`evidenceHandlers.ts`); o padrão pode ser reaproveitado.
- **Não existe:** a leitura da issue **como requisito** (critérios de aceite, subtarefas, comentários), a lista de
  casos relacionados a uma issue, o prompt de análise e o formato da matriz.

## Decisão proposta

1. **Entrada = uma issue + seus casos.** O QA informa a chave da issue; o Hub monta o "pacote de análise": texto da
   issue (descrição, critérios de aceite, subtarefas) e os casos do Zephyr ligados a ela (ou a um ciclo, quando o QA
   informar). Nada de colar texto à mão.
2. **A análise é função pura sobre o pacote.** Em `src/shared`, uma função monta o prompt a partir do pacote e outra
   valida e normaliza a resposta da IA (JSON com itens: requisito, casos que cobrem, lacuna, risco). Testes unitários
   com respostas de exemplo, inclusive resposta malformada. O `LlmService` só transporta.
3. **A IA propõe, o QA decide.** O resultado mostra "coberto / parcial / sem cobertura" com o trecho do requisito e
   o caso citado, para o QA conferir. O Hub nunca marca cobertura como aprovada sozinho e nunca escreve no Zephyr
   ou no Jira (criar caso para uma lacuna é ação à parte, com confirmação).
4. **Matriz de teste e PDF saem do resultado já validado**, não de uma segunda chamada à IA: mesma estrutura, dois
   formatos (tabela na tela, PDF por `printToPDF`/o gerador atual). Assim a matriz é reproduzível.
5. **Botão "valida cobertura"** fica na tela de evidência/QA, ao lado da chave da issue; roda a análise e abre o
   resultado. Fica desligado se não houver provedor de IA configurado, com a mensagem de como configurar.
6. **Provedor:** o que já está configurado em Configurações. Sem chave nova nem segredo novo. O pacote enviado à IA
   passa por redação (tokens, e-mails, nomes de cliente quando houver regra) antes de sair da máquina.
7. **Transportes:** serviço único em `src/main`, exposto por IPC e REST. **MCP:** só leitura (o pacote e o último
   resultado); disparar a análise gasta cota de IA e fica fora do MCP, como as demais ações com custo.
8. **Persistência:** resultado salvo junto da sessão de evidência (sem segredo), para reabrir a matriz sem pagar de
   novo.

## Alternativas descartadas

- **Continuar no Gem e só importar o resultado:** mantém a colagem manual e o prompt fora do controle do time.
- **Medir cobertura por código (linhas executadas):** é outra coisa; aqui a cobertura é de **requisito por caso de
  teste**, não de código.
- **IA com ferramentas (MCP cliente) lendo Jira/Zephyr sozinha:** o `LlmService` ainda não faz tool use e o pacote
  é pequeno e conhecido; montar o pacote no Hub é mais barato, mais seguro e testável.

## Respostas do usuário (2026-12-22)

- **Requisito:** descrição, subtarefas e comentários da issue, e **o usuário pode ajustar**. O Hub monta o texto, mostra
  antes de enviar, e o QA tira, corrige ou acrescenta. A análise usa o texto ajustado, que fica salvo com o resultado.
  Anexos ficam fora da primeira versão.
- **Casos:** os ligados à issue no Zephyr; se não houver, o QA informa o ciclo ou as chaves (o mesmo caminho da etapa
  Casos de "Testar pela issue").

## Perguntas em aberto (precisam do usuário)

- **O prompt do Gem** (texto completo e o que ele devolve hoje). Sem ele eu inventaria a análise; com ele a primeira
  versão reproduz o que o QA já usa.
- **Formato da matriz** (colunas, ordem, exemplo de uma matriz que ele já entrega).
- O PDF vai para quem (anexo na issue, só download)? Anexar no Jira exigiria confirmação, como a evidência.

## Consequências

- O valor está no pacote automático e na matriz reproduzível; a qualidade da análise depende do prompt, que passa a
  ficar versionado no repositório (e revisável pelo time), em vez de num Gem pessoal.
- Gasta cota de IA a cada análise: usar o `AiUsageService` e mostrar o custo estimado antes de rodar.
