# Datas legíveis e seleção de várias células no resultado do banco

- **Issue:** a criar
- **Estado:** Em andamento
- **Autor:** @wanderalvess
- **Módulos:** Banco de Dados
- **Decisões relacionadas:** nenhuma

## Problema

O resultado mostrava a data como `2026-12-25T03:00:00.000Z` para 25/12 à meia-noite. Quem conferia um movimento precisava descontar o fuso de cabeça, e buscar `25/12/2026` não achava nada. Editar a data ali mesmo era pior: o Oracle recusava o texto, e o PostgreSQL gravava a hora em UTC sem avisar.

Copiar só era possível uma célula ou uma linha por vez. Somar uma coluna ou montar um `IN (...)` pedia outra consulta ou uma planilha.

## Escopo

**Entra:**

- Data na hora do banco, em `DD/MM/AAAA`, na grade, na busca, nos filtros, na cópia, no CSV e no Excel.
- Edição de data digitada em português, com aviso quando ela não existe.
- Seleção de várias células, com contagem, soma, média, menor e maior.
- Cópia da seleção como valores, para o Excel, como condição `IN` e como INSERTs.

**Não entra:**

- Colar um bloco dentro da grade. Para isso existe a importação de planilha.
- Conversão no modo Web: o servidor pode estar em outro fuso, então a data continua como veio.

## Como vai funcionar

Um clique continua copiando a célula. Arrastar seleciona várias; Shift+clique e Shift+setas estendem; o número da linha seleciona a linha inteira; o menu da coluna seleciona a coluna; Ctrl+A seleciona tudo e Esc desfaz.

Com mais de uma célula selecionada aparece um rodapé com o resumo e os botões de copiar. O botão direito dentro da seleção oferece as mesmas ações. Filtrar, ordenar ou consultar de novo desfaz a seleção, porque ela é por posição.

A soma é feita com casas decimais exatas. Acima de 200 mil células, o rodapé só informa o tamanho.

Ao gravar, a coluna de data recebe a conversão própria de cada banco. Uma coluna de texto com algo parecido com data continua sendo texto: quem decide é o tipo da coluna no catálogo.

## Impacto

| Área | O que muda |
| :--- | :--- |
| Modo Web/Docker e MCP | Seleção funciona; a data não é convertida |
| Sistemas externos em que grava | `INSERT` e `UPDATE` da grade em coluna de data, nos três bancos |
| Métrica de uso e Central de Ajuda | Nova pergunta na Ajuda do Banco |

## Entregas

1. Datas, seleção, soma e cópia na grade.
2. Resultado de cada comando do script e histórico com data (próximo PR).

## Validação

Testes automáticos cobrem formato, soma, cópia, exportação e o SQL gerado para cada banco. `databaseMutations.temporal.integration.test.ts` grava e relê datas em bancos descartáveis e confere a hora pelo texto que o próprio banco devolve.

Falta conferir numa base WinThor real (Oracle 11g).
