# Casos e ciclos no Zephyr pelo Hub

Escreva os casos de teste de uma issue no Hub, publique no Zephyr e crie o ciclo, sem abrir o VS Code. O Hub usa o servidor MCP do Zephyr, o mesmo que o Copilot usa. A IA é opcional.

Nada é gravado no Zephyr sem você ler e autorizar. Disponível só no app desktop.

O mesmo guia está no Hub, em **Central de Ajuda › Guias passo a passo › Casos e ciclos no Zephyr**.
Para quem mantém o código: [decisão 0014](decisions/0014-casos-e-ciclos-do-zephyr-pelo-mcp.md).

## 1. Preparar (uma vez por máquina)

1. Tenha o servidor MCP do Zephyr instalado. Se ele já funciona no Copilot do VS Code, está pronto.
2. No Hub, abra Configurações › Integrações & Tokens e procure o cartão Servidores MCP (Jira & Zephyr).
3. Clique em Importar no mcp.json que o Hub encontrou, ou em Escolher outro arquivo…
4. Clique em Testar ao lado do servidor. Deve aparecer a quantidade de tools disponíveis.

> **Atenção:** O servidor MCP tem credencial própria, separada do token do Zephyr salvo no Hub. Ela fica no arquivo .totvs\credentials.json da sua pasta de usuário (ZEPHYR_BASE_URL e ZEPHYR_API_TOKEN) e é gravada pelo setup.ps1 do servidor. Não envie o token em chat nem em issue.

Testar só confirma que o servidor abre. Quem confirma o token é o botão Carregar projeto, no próximo passo.

## 2. Escrever e publicar os casos

1. Abra Jira & Zephyr, no grupo Qualidade, na aba Publicar no Zephyr.
2. Informe a issue, pela chave (PROJ-1234) ou pelo link. O projeto sai dela.
3. Clique em Carregar projeto. O Hub traz as pastas, as prioridades e os campos do projeto.
4. Escreva os casos: nome, objetivo, pré-condição e os passos (ação, dados de teste e resultado esperado).
5. Em Publicar os casos, escolha a pasta, a prioridade e os campos obrigatórios. Eles valem para todos os casos da tela.
6. Clique em Publicar. Se faltar algo, a linha "Falta:" abaixo do botão diz o quê.
7. Leia o que o servidor vai criar, escolha Sim, li e autorizo e clique em Confirmar.

Cada caso criado fica vinculado à issue e sai da tela. O que falhar continua lá, com o motivo, para corrigir e reenviar. O limite é de 50 casos por envio.

> O rascunho fica salvo neste computador: dá para fechar o Hub e continuar depois.

## 3. Sugerir casos com IA (opcional)

Sugerir casos com IA lê a issue no Jira e pede uma sugestão ao GitHub Copilot CLI. O resultado só preenche o rascunho: a IA não publica nada.

- Precisa do token do Jira em Configurações › Integrações & Tokens e do Copilot CLI instalado e com login.
- Gasta créditos da sua conta Copilot e envia a ela a descrição, as subtarefas e os comentários da issue.
- Revise cada caso. Onde a issue não diz, a IA é orientada a escrever "(confirmar)", mas ela pode errar.

## 4. Criar o ciclo

1. Em Criar o ciclo, confira o nome. Os casos que você acabou de publicar já estão na lista.
2. Para incluir casos que já existem, digite as chaves (PROJ-T10, PROJ-T11).
3. Preencha os campos obrigatórios do ciclo, como a Sprint, se o projeto pedir.
4. Clique em Criar ciclo e autorize, como nos casos.

Para executar os casos com prints e enviar o resultado, continue em Testar pela issue ou em Evidências.

## A janela de autorização

| O que você faz | O que acontece |
|---|---|
| Sim, li e autorizo + Confirmar | O servidor grava no Zephyr. |
| Não autorizo, Recusar ou fechar | Nada é gravado e o rascunho continua na tela. |
| Não responder | O pedido expira em cerca de 3 minutos e nada é gravado. Publique de novo. |

Nenhuma opção vem marcada, e a IA não consegue responder por você.

## Pasta do projeto (.zephyr)

O servidor guarda os campos e os valores padrão de cada projeto em .zephyr/&lt;PROJETO&gt;.json, sem credenciais. Se o time já tem esse arquivo num repositório, clique em Escolher… e aponte a pasta que contém o .zephyr: os padrões vêm preenchidos. Sem escolha, o Hub usa uma pasta própria.

## E para abrir bugs?

Use a aba Prompt para o Copilot, opção Criar bug: preencha os campos e clique em Copiar prompt para rodar no Copilot do VS Code, ou envie pelo próprio Hub com o servidor MCP do Jira marcado. Aqui quem executa é o Copilot, então a IA é necessária.

## Não funcionou?

| O que aparece | O que fazer |
|---|---|
| Nenhum servidor MCP cadastrado | Importe o mcp.json em Configurações › Integrações & Tokens. |
| Nenhum servidor tem as tools do Zephyr | O servidor importado é outro, está desatualizado ou não abriu. Clique em Testar no cartão dele e veja o motivo. |
| Token do Zephyr inválido ou expirado | Gere outro token no Jira e rode de novo o setup.ps1 do servidor MCP. Trocar o token só no Hub não resolve. Não precisa reiniciar o Hub. |
| Credenciais ausentes | Rode o setup.ps1 na pasta do servidor MCP do Zephyr. |
| Lote bloqueado; nada foi criado | Um campo está inválido ou já existe caso com o mesmo nome no projeto. A mensagem diz qual caso; corrija e publique de novo. |
| Upload cancelado | A autorização foi recusada ou expirou. Nada foi criado. |
| Confira no Zephyr se algo foi criado | A conexão caiu durante o envio. Olhe o projeto no Zephyr antes de repetir, para não duplicar. |
| Projeto carregado, com ressalvas | As pastas ou as prioridades não vieram. Dá para publicar mesmo assim, digitando a pasta. |
