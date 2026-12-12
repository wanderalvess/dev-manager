---
name: evidencia-dev
description: Explica como gerar e gera evidência de desenvolvimento pelo hub-manager (MCP) a partir do código alterado e da issue do Jira, sem o usuário digitar o contexto. Use quando perguntarem "como gero evidência?" ou pedirem "gerar evidência", "evidência dev", "testar a issue X no Karaf" ou "rodar os cenários e salvar evidência".
---

# Evidência de desenvolvimento pelo hub-manager

Se o usuário só perguntou **como** gerar evidência, chame a tool `help_get_how_to` do hub-manager e responda com o que ela devolver: pré-requisitos (o que já está ok e o que falta, com como resolver) e o passo a passo.

Para executar, o roteiro completo vem do próprio hub-manager, para não ficar desatualizado:

1. Chame a tool `workflow_get_guide` do hub-manager com `name: "evidencia_dev"`. Passe também `issueKey`, `projectPath` e `observacoes` quando o usuário tiver informado.
2. Siga o texto devolvido passo a passo.

Se o hub-manager não responder, pare e avise o usuário. Não siga o roteiro de memória.
