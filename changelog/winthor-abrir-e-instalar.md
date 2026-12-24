### Adicionado
- **Rotinas**: o detalhe mostra em que etapa a abertura está (sessão no WTA, banco, WinThor Start e rotina). Se ela parar, aparece o motivo e "Como resolver", com o botão certo para cada caso.
- **Ambiente WinThor**: o assistente do ambiente local agora também instala o WinThor. Escolha a pasta compartilhada pelo time ou um zip dela: o Hub copia para C:\Winthor sem apagar nada, confere o que falta e deixa pronto o texto do chamado de ativação.

### Corrigido
- **Rotinas**: o Hub só diz que a rotina abriu quando o log do WinThor Start confirma. Antes bastava o pedido ser aceito.
- **Rotinas**: abertura demorada não é mais dada como falha em 8 segundos. A espera agora vai até 55 segundos.

### Segurança
- **Rotinas**: os dados da sessão, com token e senha do banco, não são mais escritos no log do Hub ao abrir uma rotina.
