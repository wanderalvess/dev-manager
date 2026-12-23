### Alterado
- **Ambiente WinThor → Docker**: quando o WTA parou e o Hub não sabe quem o encerrou, a verificação agora mostra se aquela subida já tinha falhado no banco e o que conferir antes de ligar de novo.

### Corrigido
- **Ambiente WinThor → Docker**: a verificação do ambiente espera até 2 minutos pela leitura dos logs, em vez de desistir com 1 minuto quando o log do WTA é grande.
- **Ambiente WinThor → Docker**: ligar ou reiniciar um container pelo Hub espera até 5 minutos. Antes, um Docker lento aparecia como falha com o container ainda ligando.
- **Ambiente WinThor → Docker**: quando o login não sobe porque os módulos do WTA têm versões que não combinam, o Hub diz qual módulo falhou e qual classe faltou. Antes recomendava reiniciar o WTA, o que não resolve.
- **Karaf em container**: o console do Karaf, a lista de features na atualização do WSH e o ensaio da Nova versão falhavam com "java command not found" em imagens do WTA sem Java no caminho. Agora usam o JDK do próprio WTA.
