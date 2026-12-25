### Corrigido
- **Salvar sem falha escondida**: consultas SQL salvas, webhooks de backup, perfis de deploy, atalhos de Rotinas e a opção "depois do print" das Evidências mudavam na tela mesmo quando a gravação falhava, e o valor antigo voltava depois. Agora o Hub diz que não salvou e por quê, e o formulário continua aberto.
- **API Studio, Evidências, servidores MCP e feedback**: a gravação espera quando outro programa está com o arquivo aberto, e uma queda no meio não deixa o arquivo pela metade.
- **Banco de Dados, excluir conexão**: tirar o backup agendado da conexão excluída não desfaz mais ajustes de backup feitos em outra tela.
