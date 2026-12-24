# Achar e consertar o código que está dentro do banco

- **Issue:** a criar (o arquivo ganha o número dela no nome)
- **Estado:** Entregue; falta validar no Oracle 11g
- **Autor:** @wanderalvess
- **Módulos:** Banco de Dados
- **Decisões relacionadas:** nenhuma

## Problema

Boa parte da regra do WinThor mora em packages, procedures e triggers. Para saber quem mexe numa tabela, a pessoa escreve de cabeça
uma consulta na `USER_SOURCE` e lê as linhas soltas na grade. As views ficam de fora, porque o texto delas é `LONG` e não aceita
`LIKE`.

Objeto inválido também passa despercebido: a rotina falha com um erro genérico, e a causa é uma package que parou de compilar.
Num Oracle 11g de teste, em 2026-12-24:

- `USER_SOURCE` tinha mais de 830 mil linhas, 545 mil delas em corpo de package;
- 52 objetos estavam inválidos, entre eles 18 corpos de package e 11 procedures;
- `PCPARAMFILIAL` aparecia em 1.010 linhas de 81 objetos.

## Escopo

**Entra:**

- procurar um texto em procedures, functions, packages, triggers, types e views;
- **onde aparece no código**, a partir do botão direito de uma tabela ou objeto;
- listar os objetos inválidos do Oracle com o erro de compilação de cada um;
- recompilar os marcados, com progresso e botão de parar.

**Não entra:**

- **editar o código do objeto** pela janela: o DDL já abre no editor;
- **outros schemas:** a busca olha os objetos do usuário da conexão;
- **código ofuscado (`WRAPPED`):** o texto não é legível. A tela diz quantos objetos ficaram de fora;
- **objetos inválidos em PostgreSQL e MySQL:** esses bancos não têm esse estado;
- **tool MCP:** fica para depois do uso.

## Como vai funcionar

**Abrir.** Na lateral, o botão de busca ao lado de recarregar abre a janela **Código do banco**. No botão direito de uma tabela ou
objeto, **Onde aparece no código...** abre a janela já procurando aquele nome como palavra inteira.

**Buscar no código.** À esquerda, os objetos que têm o texto, com a quantidade de linhas. À direita, as linhas do objeto
escolhido, com o número e o trecho em destaque. **Palavra inteira** evita que `PCPED` traga `PCPEDC`. Um botão abre o código completo.

**Inválidos.** Cada objeto mostra o primeiro erro que explica a falha, com a linha. As mensagens que só dizem "ignorado" vão para o
fim. Recompilar pede confirmação, porque uma sessão que usa o objeto pode esperar ou receber erro. A ordem vai do que os outros
usam (types, packages) para quem usa (corpos, triggers), e o Hub repete enquanto o número de inválidos cair, até três vezes.

**Quando dá errado.** Conexão somente leitura lista, mas não recompila. Objeto que continua inválido mostra o erro novo.

## Critérios de aceite

- [x] Dado um texto que existe em package, trigger e view, quando procuro, então os três aparecem com o número das linhas.
- [x] Dado `PCPED` com **Palavra inteira**, quando procuro, então linhas que só têm `PCPEDC` não aparecem.
- [x] Dado um texto com `%` ou `_`, quando procuro, então eles valem como texto, e não como curinga.
- [x] Dado mais de 5.000 linhas, quando procuro, então a tela avisa que a lista foi cortada.
- [x] Dado um objeto inválido, quando abro **Inválidos**, então vejo o erro de compilação e a linha.
- [x] Dado um objeto que depende de outro inválido, quando recompilo os dois, então ambos ficam válidos numa só ação.
- [x] Dada uma conexão somente leitura, quando abro **Inválidos**, então a lista aparece e o botão de recompilar não está disponível.
- [x] Dada uma recompilação em andamento, quando clico em **Parar**, então nenhum outro objeto é recompilado.

## Impacto

| Área | O que muda |
| :--- | :--- |
| Contratos | IPC `db:search-code`, `db:list-invalid-objects` e `db:recompile-object`; REST `POST /api/db/code/*` |
| Modo Web/Docker e MCP | Disponível na Web; sem tool MCP |
| Segurança | O texto da busca vai como bind. O nome do objeto a recompilar é conferido no catálogo antes de entrar no comando |
| Sistemas externos em que grava | `ALTER ... COMPILE` no banco, com confirmação, trava de somente leitura e auditoria |
| Métrica de uso e Central de Ajuda | Busca e recompilação contadas; card, pergunta frequente e tour atualizados |

## Entregas

1. Busca no código, objetos inválidos e recompilação, num PR só.

## Validação

Num Oracle 26ai descartável, com o serviço de verdade: busca em package e view (o texto `LONG` inteiro), `%` e `_` como texto, palavra
inteira, código ofuscado, lista de inválidos com o erro e recompilação que falha e depois passa. Os testes ficam em
`databaseCode.oracle.integration.test.ts`. O percurso na tela usou um banco simulado.

No Oracle 11g de teste rodaram, só leitura, o filtro da busca (81 objetos em 23 s, com a rede instável), a contagem de código ofuscado e
a de objetos inválidos.

Em PostgreSQL 16 e MySQL 8.4 reais, a busca achou a tabela em function, procedure, view e view materializada, com a linha certa, e tratou
`%` e barra invertida como texto. Os testes ficam em `databaseCode.definitions.integration.test.ts`.

Falta conferir no Oracle 11g o tempo da busca com a rede boa e a recompilação.

## Perguntas em aberto

Nenhuma.
