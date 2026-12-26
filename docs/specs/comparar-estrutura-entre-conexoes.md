# Comparar a estrutura das tabelas entre dois bancos

- **Issue:** a criar
- **Estado:** Entregue
- **Autor:** @wanderalvess
- **Módulos:** Banco de Dados
- **Decisões relacionadas:** nenhuma

## Problema

Uma rotina funciona numa base e falha na outra porque falta uma coluna, um índice ou uma tabela. O Hub comparava só os dados
de uma tabela por vez. Para achar a diferença de estrutura, a pessoa descrevia a tabela nas duas bases e conferia no olho.

## Escopo

**Entra:**

- comparar todas as tabelas de duas conexões do mesmo tipo de banco (Oracle, PostgreSQL ou MySQL);
- comparar uma tabela só, pelo menu dela;
- colunas (tipo, tamanho, obrigatoriedade e valor padrão), chave primária e índices;
- gerar o SQL que leva para o destino o que falta nele.

**Não entra:**

- chaves estrangeiras, CHECK, triggers, permissões, comentários e código (procedures, views). A tela diz isso;
- executar o SQL: ele abre no editor da conexão de destino;
- apagar tabela, coluna ou índice que só o destino tem. Ele aparece como comentário no SQL;
- trocar uma chave primária ou recriar um índice que existe com outra definição, também só como comentário.

## Como vai funcionar

Na lateral, o botão **Comparar estrutura** abre a janela. A pessoa escolhe o destino e clica em
**Comparar todas as tabelas**. À esquerda ficam as tabelas que mudam, com filtro por situação (diferentes, só na origem, só no
destino) e por nome. À direita, o que muda na tabela aberta, com os dois lados.

Pelo botão direito da tabela, **Comparar estrutura com outra base** abre direto no detalhe dela.

Marcadas as tabelas, **Gerar SQL para o destino** abre os comandos numa aba da conexão de destino. Mudança que o banco pode
recusar (diminuir tamanho, tornar obrigatória, trocar o tipo) sai com um aviso em comentário.

Se um dos bancos não informar os índices, a chave ou os valores padrão, o resto é comparado e a tela avisa o que ficou de fora.

### Como a leitura fica leve

Um schema do WinThor passa de 10 mil tabelas. Trazer coluna por coluna seriam centenas de milhares de linhas por lado. O próprio
banco calcula um resumo por tabela, e o Hub compara os resumos. Só a tabela aberta (ou marcada para o SQL) é lida por inteiro.

O valor padrão no Oracle é a exceção: a coluna é do tipo LONG, que o banco não resume. O Hub lê só as colunas que têm um.

A leitura usa uma conexão própria, para não segurar as outras telas, e espera pelo menos 5 minutos por consulta, mesmo que o
limite da conexão seja menor. Com o catálogo fora da memória do banco, a mesma leitura que leva 3 segundos passou de 100.

No Oracle, as consultas de resumo pedem para manter o plano da primeira execução. Sem isso ele replaneja a segunda com a
contagem da primeira e junta o catálogo em disco temporário: no banco de teste, uma comparação foi de 25 segundos a 8 minutos.

## O que não conta como diferença

- ordem das colunas e comentários;
- nome do índice, quando a definição é a mesma;
- espaços em volta do valor padrão, e o número da sequence que o Oracle cria para uma coluna IDENTITY;
- a expressão de um índice por função no Oracle: a tela só sabe que ele existe.

## Critérios de aceite

- [x] Dadas duas bases, quando comparo todas as tabelas, então vejo as que só um lado tem e o que muda nas outras.
- [x] Dada uma tabela diferente, quando abro, então vejo os dois lados de cada coluna, chave ou índice que muda.
- [x] Dado o SQL gerado, quando rodo no destino, então comparar de novo só mostra o que o destino tem a mais.
- [x] Dado um item que só o destino tem, quando gero o SQL, então nenhum comando o apaga.
- [x] Dada uma conexão de destino somente leitura, então o botão de gerar SQL fica desligado e a tela diz o motivo.
- [ ] Dadas duas bases do WinThor em Oracle 11g, quando comparo, então a lista sai em até dois minutos.

## Impacto

| Área | O que muda |
| :--- | :--- |
| Contratos (`config.json`, REST, tools MCP, JSON de uso) | Rota nova `POST /api/db/compare-structure`. Ação de uso `database/compare-structure` |
| Modo Web/Docker e MCP (disponível, só leitura, não se aplica) | Igual ao aplicativo no modo Web. Sem tool no MCP |
| Sistemas externos em que grava | Nenhum: só lê o catálogo |
| Métrica de uso e Central de Ajuda | Cartão de Banco de Dados e pergunta própria |

## Validação

Os testes automáticos usam um catálogo falso. O roteiro `databaseStructure.integration.test.ts` cria dois bancos num PostgreSQL e
num MySQL reais, confere que o resumo e o detalhe concordam, roda o SQL gerado e compara de novo. O `databaseStructure.oracle.integration.test.ts` faz o mesmo entre dois usuários de um
Oracle 26ai descartável, e passou.

Nesse mesmo Oracle, comparar 2.919 tabelas (172 mil colunas) com 2.732 achou todas as diferenças plantadas. Levou de 3 a 5
segundos com o catálogo em memória e até 75 segundos lendo de um disco saturado.

Falta conferir entre duas bases do WinThor, em Oracle 11g.
