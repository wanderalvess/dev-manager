# Datas, seleção, script e histórico no resultado do banco

- **Issue:** a criar
- **Estado:** Em andamento
- **Autor:** @wanderalvess
- **Módulos:** Banco de Dados
- **Decisões relacionadas:** nenhuma

## Problema

O resultado mostrava a data como `2026-12-25T03:00:00.000Z` para 25/12 à meia-noite. Quem conferia um movimento precisava descontar o fuso de cabeça, e buscar `25/12/2026` não achava nada. Editar a data ali mesmo era pior: o Oracle recusava o texto, e o PostgreSQL gravava a hora em UTC sem avisar.

Copiar só era possível uma célula ou uma linha por vez. Somar uma coluna ou montar um `IN (...)` pedia outra consulta ou uma planilha.

Um script com cinco consultas mostrava só a última. O histórico guardava a hora sem a data, e reusar um comando apagava o que estava no editor.

## Escopo

**Entra:**

- Data na hora do banco, em `DD/MM/AAAA`, na grade, na busca, nos filtros, na cópia, no CSV e no Excel.
- Edição de data digitada em português, com aviso quando ela não existe.
- Seleção de várias células, com contagem, soma, média, menor e maior.
- Cópia da seleção como valores, para o Excel, como condição `IN` e como INSERTs.
- Resultado de cada comando de um script, com continuação depois de um erro.
- Histórico com data, busca e filtros, que não apaga o editor.

**Não entra:**

- Colar um bloco dentro da grade. Para isso existe a importação de planilha.
- Conversão no modo Web: o servidor pode estar em outro fuso, então a data continua como veio.

## Como vai funcionar

Um clique continua copiando a célula. Arrastar seleciona várias; Shift+clique e Shift+setas estendem; o número da linha seleciona a linha inteira; o menu da coluna seleciona a coluna; Ctrl+A seleciona tudo e Esc desfaz.

Com mais de uma célula selecionada aparece um rodapé com o resumo e os botões de copiar. O botão direito dentro da seleção oferece as mesmas ações. Filtrar, ordenar ou consultar de novo desfaz a seleção, porque ela é por posição.

A soma é feita com casas decimais exatas. Acima de 200 mil células, o rodapé só informa o tamanho.

Ao gravar, a coluna de data recebe a conversão própria de cada banco. Uma coluna de texto com algo parecido com data continua sendo texto: quem decide é o tipo da coluna no catálogo.

### Script

O F5 roda os comandos em ordem e para no primeiro erro. A lista à esquerda da grade mostra a situação de cada um; escolher um comando leva o resultado dele para a grade. "Continuar do comando N" segue sem repetir os anteriores. Cancelar também para o script entre dois comandos curtos.

As variáveis são pedidas uma vez para o script inteiro. O Oracle recusa um bind que o comando não usa, então cada comando recebe só os seus.

O script guarda até 50 mil linhas ao todo. Passando disso, as consultas mais antigas soltam as linhas e rodam de novo ao serem abertas. Só SELECT é repetido: um comando que grava nunca roda duas vezes sozinho.

### Histórico

Guarda os últimos 300 comandos, até 1 milhão de caracteres. Um script é um item só; acima de 200 mil caracteres ele fica de fora, para não expulsar os outros. Comando com senha no texto não é guardado.

Abrir ou executar um item usa outra aba quando o editor tem texto. Um comando de outra conexão pode ser aberto nela, sem executar.

## Impacto

| Área | O que muda |
| :--- | :--- |
| Modo Web/Docker e MCP | Seleção funciona; a data não é convertida |
| Sistemas externos em que grava | `INSERT` e `UPDATE` da grade em coluna de data, nos três bancos |
| Armazenamento local | Itens antigos do histórico continuam, no grupo "Sem data" |
| Métrica de uso e Central de Ajuda | Duas perguntas novas na Ajuda do Banco |

## Entregas

1. Datas, seleção, soma e cópia na grade.
2. Resultado de cada comando do script e histórico com data.

## Validação

Testes automáticos cobrem formato, soma, cópia, exportação e o SQL gerado para cada banco. `databaseMutations.temporal.integration.test.ts` grava e relê datas em bancos descartáveis (Oracle 26ai, PostgreSQL 16 e MySQL 8.4) e confere a hora pelo texto que o próprio banco devolve. Script, histórico e edição de data também foram conferidos na tela, em Oracle e PostgreSQL.

Cancelar um `DBMS_SESSION.SLEEP` no Oracle só devolve a tela quando a espera termina. Os comandos seguintes não rodam.

Falta conferir numa base WinThor real (Oracle 11g).
