### Corrigido
- **Rotinas**: o Hub dizia "aberta" assim que o WinThor Start iniciava a rotina, mesmo quando ela parava num aviso ou fechava em seguida. Agora ele confere a janela e, se faltar uma DLL, diz qual e traz o texto do chamado.
- **Objetos de banco (814)**: atualizações com mais de 5 minutos apareciam como falha com o WTA ainda trabalhando. Agora o Hub acompanha até 10 minutos e confere a versão no banco.
