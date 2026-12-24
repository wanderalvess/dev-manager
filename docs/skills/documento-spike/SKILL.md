---
name: documento-spike
description: Monta o documento de um Spike pelo hub-manager (MCP) a partir da issue do Jira, das auditorias e das execuções já feitas, com o veredito e a conclusão na frente. Use quando pedirem "documento do spike", "responder a spike X", "fechar o estudo da issue X" ou "montar a conclusão do spike".
---

# Documento de Spike pelo hub-manager

1. Chame a tool `workflow_get_guide` do hub-manager com `name: "documento_spike"`. Passe também `issueKey`, `projectPath` e `observacoes` quando o usuário tiver informado.
2. Siga o texto devolvido passo a passo.

Se o hub-manager não responder, pare e avise o usuário. Não siga o roteiro de memória.
