### Alterado
- **Ambiente Dev**: Subir, Parar e Reiniciar ficam no topo, as outras ações foram para o menu Perfil e há um único "Editar etapas".
- **Containers**: grupos se criam, sobem e param só no painel Grupos. Escolher um grupo no cabeçalho não liga mais nada sem querer.
- **Containers**: sem arquivo, o Docker Compose mostra só o botão "Escolher docker-compose.yml". As opções ganharam nome por extenso.
- **Containers**: os filtros dizem o que são (Estado, Tipo, Ordenar por), e a lista vazia explica o motivo conforme o Docker escolhido.
- **Containers**: as contagens só aparecem depois da primeira leitura, em vez de mostrar zero enquanto carrega.

### Corrigido
- **Ambiente WinThor**: "Excluir distro" e "Desligar distro" agora pedem confirmação e dizem o que se perde.
- **Containers**: derrubar um compose pede confirmação, e apagar os volumes vale só para aquela vez.
- **Containers**: parar um grupo troca para a distro dele e desliga na ordem inversa, com o banco por último.
- **Ambiente Dev**: o estado de cada etapa é o mesmo na trilha e nos cartões, e "Estado desconhecido" aparece quando não deu para verificar.
- **Ambiente Dev**: a porta do Karaf escolhida na etapa é mantida ao salvar e usada ao iniciar.
- **Ambiente Dev**: quando salvar o perfil, parar um serviço ou encerrar um processo falha, a tela mostra o erro.
