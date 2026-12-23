### Adicionado
- **Ambiente WinThor → Docker**: ao subir um ambiente, o Hub reconhece quando o WTA travou na subida e o reinicia sozinho, até 2 vezes. Em Verificar ambiente, essa causa aparece com o botão de reiniciar.

### Alterado
- **Ambiente WinThor → Docker**: quando o WTA parou e o Hub não sabe quem o encerrou, a verificação agora mostra se aquela subida já tinha falhado no banco e o que conferir antes de ligar de novo.

### Corrigido
- **Ambiente WinThor → Docker**: a verificação do ambiente espera até 2 minutos pela leitura dos logs, em vez de desistir com 1 minuto quando o log do WTA é grande.
- **Ambiente WinThor → Docker**: ligar ou reiniciar um container pelo Hub espera até 5 minutos. Antes, um Docker lento aparecia como falha com o container ainda ligando.
- **Ambiente WinThor → Docker**: quando o WTA não termina de subir, o Hub avisa que pode ser preciso reiniciar mais de uma vez e aponta o módulo que falhou por estar em versão que não combina com os outros.
- **Ambiente WinThor → Docker**: com o login do WTA respondendo, um módulo atrasado no log aparece como aviso. Antes a verificação dizia que o login não subia.
- **Ambiente WinThor → Docker**: ao subir um ambiente, o Hub dá até 10 minutos para o WTA responder e mais 8 para o login. Antes desistia em 6 minutos no total.
- **Karaf em container**: o console do Karaf, a lista de features na atualização do WSH e o ensaio da Nova versão falhavam com "java command not found" em imagens do WTA sem Java no caminho. Agora usam o JDK do próprio WTA.
