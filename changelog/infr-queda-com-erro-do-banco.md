### Alterado
- **Ambiente WinThor → Docker**: quando o WTA parou e o Hub não sabe quem o encerrou, a verificação agora mostra se aquela subida já tinha falhado no banco e o que conferir antes de ligar de novo.

### Corrigido
- **Ambiente WinThor → Docker**: a verificação do ambiente espera até 2 minutos pela leitura dos logs, em vez de desistir com 1 minuto quando o log do WTA é grande.
