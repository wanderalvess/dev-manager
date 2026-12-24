### Corrigido
- **Banco de Dados (Oracle):** se a rede ou a VPN caía no meio de uma consulta, o Hub esperava para sempre e as tabelas, o assistente e o que mais usasse a conexão ficavam travados. Agora ele desiste depois de 60 segundos, avisa o motivo e abre outra conexão. As consultas da aba do editor continuam sem limite, com o botão **Cancelar**.
