---
name: planejar-teste-jira
description: Lê uma issue do Jira e o código alterado e monta, sem executar nada, os cenários de teste, os pré-requisitos de dados, os SELECTs e o roteiro de tools do hub-manager (deploy, banco, API e evidência). Use quando pedirem "planejar o teste da issue X", "o que preciso para testar X" ou "ler a issue e montar o contexto".
---

# Planejar teste a partir da issue do Jira

1. Chame a tool `workflow_get_guide` do hub-manager com `name: "planejar_teste_jira"` e `issueKey`. Passe também `projectPath` se o usuário tiver informado.
2. Siga o texto devolvido. Ele lê a issue com `jira_get_issue` e o diff com as tools de git.

Se o hub-manager não responder, pare e avise o usuário.
