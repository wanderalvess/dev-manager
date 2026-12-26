### Corrigido
- **Banco de Dados**: uma conexão somente leitura deixava passar `EXPLAIN ANALYZE` de um comando que grava, e o PostgreSQL executa esse comando de verdade. Também passavam `SELECT ... INTO`, que cria tabela, e comentários que o MySQL executa. Agora são recusados, inclusive pelo MCP em conexão de produção.
