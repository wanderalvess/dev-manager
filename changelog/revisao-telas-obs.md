### Alterado
- **Logs**: os arquivos abertos ficam numa barra só, e cadastrar, trocar ou remover um arquivo é feito na própria tela.
- **Logs**: zerar o arquivo e remover da lista pedem confirmação com o nome do arquivo e o que acontece.
- **APM & Traces**: as abas agora são "Visão geral" e "Traces", e os controles de lentidão viraram um só: "Mais lentos primeiro", com faixas de duração clicáveis.
- **APM & Traces**: o agente do Karaf é ligado em "Como conectar", dentro da tela.
- **Rastreio de Integração**: o relatório de erros saiu das Configurações e fica no Monitor do WSH, em "Erros mais frequentes".
- **Rastreio de Integração**: sem o Oracle do WSH, a tela mostra uma orientação só, com o botão "Escolher conexão".
- **Rastreio de Integração**: quando a busca por erros não acha nada, o botão "Ver todos os status" refaz a busca.

### Corrigido
- **Logs**: linhas que chegavam com o console pausado não se perdem mais.
- **Logs**: quando o arquivo é trocado por um novo com o mesmo nome, o novo é lido desde a primeira linha.
- **APM & Traces**: a tela aberta com milhares de traces ficou mais leve.
- **APM & Traces**: a contagem das faixas de duração bate com a lista, e falha ao carregar aparece como erro, não como lista vazia.
- **Rastreio de Integração**: falha ao ler os fluxos ou o histórico aparece com o motivo, não como lista vazia.
