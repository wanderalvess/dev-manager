### Adicionado
- **Banco de Dados**: o script (F5) mostra a lista de comandos com linhas, tempo e erro de cada um. Clique num deles para ver o resultado, e continue a partir do seguinte quando um falhar.
- **Banco de Dados**: o Histórico mostra a data, agrupa por dia e tem busca, filtro por conexão e só os que deram erro. Agora guarda os últimos 300 comandos.

### Alterado
- **Banco de Dados**: abrir ou executar um comando do Histórico não apaga mais o que está no editor.
- **Banco de Dados**: comandos com senha no texto não ficam mais no Histórico.

### Corrigido
- **Banco de Dados**: as variáveis de um script são pedidas uma vez só, e cada comando recebe as suas.
- **Banco de Dados**: `:NEW`, `:OLD` e `tabela@dblink` não são mais tratados como variáveis.
- **Banco de Dados**: "Substituir no texto" trocava o editor inteiro pelo comando executado.
- **Banco de Dados**: executar um script com alterações pendentes na grade agora pergunta antes de descartá-las.
- **Banco de Dados**: "Carregar mais" não repete mais um comando que grava, como `UPDATE ... RETURNING` no PostgreSQL. Antes ele gravava duas vezes.
