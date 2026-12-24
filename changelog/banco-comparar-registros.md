### Adicionado
- **Banco de Dados**: comparar uma tabela ou um registro entre duas bases, ou entre duas filiais da mesma base. No botão direito, **Comparar com outra base ou filial...** mostra o que é diferente e o que falta em cada lado. Só lê os bancos.
- **Banco de Dados**: a partir da comparação, gerar o SQL que iguala o destino (aberto no editor, sem executar) e exportar as diferenças em CSV.

### Corrigido
- **Banco de Dados (PostgreSQL):** coluna do tipo `interval` aparecia como `{"days":1}`, e o INSERT copiado dela não rodava. Agora aparece como no banco.
