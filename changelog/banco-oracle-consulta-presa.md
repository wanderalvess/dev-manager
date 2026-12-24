### Adicionado
- **Banco de Dados:** o cadastro da conexão ganhou o **Tempo limite das consultas**. O padrão é 60 segundos e vai até 30 minutos, para banco lento.

### Corrigido
- **Banco de Dados (Oracle):** se a rede ou a VPN caía no meio de uma consulta, o Hub esperava para sempre e as tabelas, o assistente e o que mais usasse a conexão ficavam travados. Agora ele desiste no tempo limite, avisa o motivo e abre outra conexão.
- **Banco de Dados (PostgreSQL e MySQL):** a aba do editor cortava a consulta aos 60 segundos. Agora ela só para no **Cancelar**, como no Oracle.
- **Banco de Dados (MySQL):** a consulta que passava do limite continuava rodando no servidor e segurava as outras telas. Agora ela é interrompida.
- **Banco de Dados (PostgreSQL):** quando o banco reiniciava ou encerrava uma conexão parada, o Hub no modo Web e o MCP caíam junto. Agora a próxima consulta abre outra conexão.
- **Banco de Dados (MySQL 8):** conectar sem SSL mostrava um aviso do driver em inglês. Agora a mensagem diz para marcar **Usar SSL/TLS na conexão**.
