### Adicionado
- **Conectar ao assistente**: em Configurações › Integrações & Tokens, um clique registra as ferramentas do Hub no VS Code, no IntelliJ (GitHub Copilot) ou no Claude Code. O Hub testa o servidor antes, guarda uma cópia do arquivo do VS Code e do IntelliJ e não mexe nos outros servidores. Dá para conectar em somente leitura.

### Alterado
- **Banco de Dados, janela da conexão**: Salvar, Cancelar e Testar Conexão ficam sempre à vista, junto do resultado do teste. Os campos foram reorganizados para rolar menos.

### Corrigido
- **Banco de Dados, salvar conexão**: quando outro programa estava com o arquivo de configurações aberto, a gravação falhava sem aviso: a tela mostrava o nome novo e o antigo voltava depois. Agora o Hub tenta de novo e, se não conseguir, diz que a conexão não foi salva.
- **Banco de Dados, conexão nova**: ao trocar o tipo, o nome sugerido acompanha. Antes, uma conexão PostgreSQL podia ficar salva como "Oracle Local".
