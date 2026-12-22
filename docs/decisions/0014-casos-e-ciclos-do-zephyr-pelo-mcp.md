# 0014 — Casos e ciclos do Zephyr pelo servidor MCP, sem IA no meio

- **Data:** 2026-12-22
- **Estado:** implementado no app desktop. Conferido com um servidor MCP falso (testes) e com o servidor MCP do time contra
  um Zephyr simulado local. **Não conferido:** criação no Zephyr real, sugestão com o Copilot CLI real e o fluxo dentro do Electron.
- **Guia de uso:** [guia-jira-zephyr.md](../guia-jira-zephyr.md).

## Problema

O QA saía do Hub para criar casos e ciclos. O Hub já era cliente MCP, mas nenhuma tela mostrava a confirmação que o servidor
pede (elicitação), e a resposta ia sem os campos: a criação era sempre recusada.

## Decisão

- **O Hub chama as tools direto** (`zephyr_sync_project_config`, `list_priorities`, `list_folders`, `create_test_cases`,
  `create_test_cycle`). A IA só sugere o rascunho, a pedido, pelo Copilot CLI sem ferramentas. O texto da issue vai marcado
  como dado no prompt.
- **A autorização é a do servidor.** O Hub mostra os campos que ele pede, sem pré-seleção e sem usar o valor padrão do schema.
  Nunca responder por conta própria, nem criar atalho de "sempre autorizar".
- **Validação dupla:** o Hub aponta o que falta antes de enviar; quem decide é o servidor, que bloqueia o lote inteiro.
- **Queda no meio do envio** não é tratada como falha simples: a mensagem manda conferir no Zephyr antes de repetir.
- **Só no desktop:** o servidor MCP roda no processo do app. No modo web, os canais recusam com uma mensagem clara.

## Onde está

| Parte | Arquivo |
|---|---|
| Regras puras (campos, problemas, argumentos, respostas) | `src/shared/zephyrCases.ts` |
| Prompt e leitura da sugestão | `src/shared/zephyrCaseSuggestion.ts` |
| Campos da confirmação | `src/shared/mcpElicitation.ts` |
| Serviço | `src/main/services/mcp/ZephyrCasesService.ts` |
| Cliente MCP | `src/main/services/mcp/McpClientService.ts` |
| Canais `zephyr-cases:*` e `qa-mcp:elicitation*` | `src/main/ipc/handlers/zephyrCasesHandlers.ts` e `qaMcpHandlers.ts` |
| Janela de autorização (única, em `AppGlobalModals`) | `src/renderer/src/components/mcp/McpElicitationHost.tsx` |
| Tela | `src/renderer/src/pages/QaJiraZephyrPage.tsx` e `components/qaZephyr/` |
| Servidor falso dos testes | `src/main/services/mcp/testing/fakeZephyrServer.mjs` |

## Armadilhas

- **Prazo do SDK:** `callTool` desiste em 60 s por padrão. O Hub passa 6 min; sem isso, uma confirmação respondida depois
  publicaria sem o Hub saber.
- **Cancelamento do primeiro pedido:** o SDK 1.32.1 ignora o cancelamento do pedido de id 0. Por isso o Hub também fecha a
  janela quando a chamada da tool termina.
- **Credencial separada:** o servidor lê `~/.totvs/credentials.json` a cada chamada, não o token salvo no Hub.
- **Outro servidor que use elicitação** já funciona: a janela é genérica (texto, número, sim/não, escolha e múltipla escolha).

## Fora do escopo

Criar bug avulso sem IA e chat livre com ferramentas MCP (ver [plano](../plano-qa-zephyr-e-chat-mcp.md)). Bugs continuam pela aba
**Prompt para o Copilot**.
