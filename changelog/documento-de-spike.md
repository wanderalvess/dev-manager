### Adicionado
- **Documento de Spike**: em **Evidências → Spikes**, o resultado de um estudo vira um documento padrão em PDF ou HTML. O veredito e a conclusão em uma frase saem logo depois da capa, antes das análises, junto com as dúvidas da issue e o que precisa de decisão do PO e do SME.
- **Achados com grau de prova**: cada achado diz se foi comprovado no banco, visto só na API, lido no código ou ainda não verificado, e aponta as evidências da sessão que o sustentam.
- **Criação pela issue**: informando a issue, o título, a descrição e as horas previstas e gastas vêm do Jira.
- **Logo e rodapé do documento**: em **Configurações → Qualidade → Documento de Spike**, cada pessoa informa a imagem do logo e o texto do rodapé, que ficam só na máquina dela.
- **Publicar o Spike no Jira**: o PDF e os anexos marcados (auditorias, payloads) vão para a issue depois de uma prévia. O comentário é escolhido na hora: resumo da conclusão inteiro, só o veredito com a frase, ou nenhum, e o texto pode ser editado. Com seção obrigatória vazia, a publicação é barrada e a prévia diz o que falta.
- **Spike pelo assistente (MCP)**: o roteiro `documento_spike` lê a issue e o material do estudo, registra as evidências e monta o rascunho do documento. A revisão, o PDF e a publicação no Jira continuam com você, na tela.
