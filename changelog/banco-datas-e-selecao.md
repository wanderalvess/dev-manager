### Adicionado
- **Banco de Dados**: selecionar várias células do resultado, como numa planilha: arrastar, Shift+clique, número da linha, coluna inteira ou Ctrl+A. O rodapé mostra soma, média, menor e maior, e copia a seleção para colar no Excel, como condição `IN (...)` ou como INSERTs.

### Alterado
- **Banco de Dados**: as datas do resultado aparecem em DD/MM/AAAA, na hora que está no banco. A busca, os filtros, a cópia e o CSV usam o mesmo texto, e no Excel elas saem como data de verdade. Antes vinham em UTC, com três horas a mais.

### Corrigido
- **Banco de Dados**: editar uma data direto na grade dava erro no Oracle e gravava a hora errada no PostgreSQL. Agora aceita DD/MM/AAAA, com ou sem hora, e avisa quando a data não existe.
