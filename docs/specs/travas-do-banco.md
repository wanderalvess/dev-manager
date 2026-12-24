# Ver quem está travando quem no banco

- **Issue:** a criar (o arquivo ganha o número dela no nome)
- **Estado:** Entregue; falta validar no Oracle 11g
- **Autor:** @wanderalvess
- **Módulos:** Banco de Dados
- **Decisões relacionadas:** nenhuma

## Problema

Um `UPDATE` que não volta, uma rotina parada na gravação ou um `ORA-00054` no `ALTER TABLE` têm a mesma causa: outra sessão está com
o registro ou a tabela. Descobrir qual é exige juntar `V$SESSION`, `V$LOCKED_OBJECT` e `V$SQL` de cabeça. Muitas vezes quem trava é a
própria aba do Hub, com uma transação que ninguém confirmou.

## Escopo

**Entra:**

- quem está esperando quem, em árvore, com o SQL, a máquina, o programa e há quanto tempo;
- quem tem transação aberta com tabela travada, mesmo sem ninguém esperando (o caso do `ORA-00054`);
- aviso quando a sessão que trava é do próprio Hub;
- Oracle e PostgreSQL.

**Não entra:**

- **encerrar a sessão pelo Hub:** o comando abre no editor, e quem executa é a pessoa;
- **histórico de travas:** a aba mostra o momento;
- **sessões de outro nó do RAC:** a que trava aparece só pelo número;
- **MySQL:** fica para quando houver um para validar;
- **tool MCP:** fica para depois do uso.

## Como vai funcionar

**Abrir.** A aba **Travas** fica ao lado do Statement Tracer, na área de resultado. Ela tem uma conexão só dela. A do editor e a que o
Hub usa para o catálogo atendem um comando por vez, então um comando preso seguraria também a leitura das travas.

**Ler.** Primeiro, **quem trava**, com as sessões que esperam logo abaixo de cada um. Depois, as **transações abertas** em que ninguém
espera. Cada sessão mostra o objeto, o usuário, a máquina, o programa, o tempo e o SQL. Sessão parada não tem SQL em execução: a tela
mostra o último e diz que é o último, porque ele pode não ser o que travou.

**Atualizar.** Um botão, ou a opção de atualizar a cada 5 segundos, desligada de início para não consultar o banco sem pedido.

**Resolver.** Se a sessão é do Hub, a tela diz para confirmar ou desfazer a transação na aba do editor. Se é de outra pessoa, o botão
**Comando para encerrar** abre o `ALTER SYSTEM KILL SESSION` no editor, sem executar.

**Quando dá errado.** Sem permissão nas `V$`, a tela mostra o `GRANT` para copiar.

## Critérios de aceite

- [x] Dada uma sessão que espera outra, quando abro **Travas**, então vejo quem trava, quem espera, o objeto e o SQL das duas.
- [x] Dada uma fila (A trava B, que trava C), quando abro **Travas**, então C aparece abaixo de B, e B abaixo de A.
- [x] Dada uma transação aberta sem ninguém esperando, quando abro **Travas**, então ela aparece com as tabelas que segura.
- [x] Dada uma aba do Hub com transação aberta, quando ela trava alguém, então a tela diz que a sessão é do Hub.
- [x] Dado um comando do editor preso numa trava, quando abro **Travas**, então a lista carrega.
- [x] Dado **Comando para encerrar**, quando clico, então o comando abre no editor e nada é executado.
- [x] Dado um usuário sem acesso às `V$`, quando abro **Travas**, então vejo o `GRANT` necessário para copiar.

## Impacto

| Área | O que muda |
| :--- | :--- |
| Contratos | IPC `db:list-locks`; REST `POST /api/db/locks` |
| Modo Web/Docker e MCP | Disponível na Web; sem tool MCP |
| Segurança | Só leitura. O comando de encerrar é montado com números vindos do banco e nunca é executado pelo Hub |
| Sistemas externos em que grava | Nenhum |
| Métrica de uso e Central de Ajuda | Sem métrica, porque a aba se atualiza sozinha; card, pergunta frequente e tour atualizados |

## Entregas

1. Aba **Travas** para Oracle e PostgreSQL, num PR só.

## Validação

Num Oracle 26ai descartável, com o serviço e o aplicativo de verdade: fila de quatro sessões, `TRUNCATE` recusado com `ORA-00054`,
`ALTER TABLE ... ADD` esperando na conexão do catálogo, sessão do próprio Hub, atualização automática, comando de encerrar só aberto no
editor e usuário sem acesso às `V$`. Os testes ficam em `databaseLocks.oracle.integration.test.ts`.

Num PostgreSQL 16 real: fila de três sessões, `ALTER TABLE` esperando na conexão do catálogo e o comando de encerrar, que soltou a fila. Os
testes ficam em `databaseLocks.postgres.integration.test.ts`.

Falta conferir no Oracle 11g, em especial o tempo da consulta num banco com muitas sessões.

## Perguntas em aberto

Nenhuma.
