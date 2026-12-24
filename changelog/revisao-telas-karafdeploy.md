### Alterado
- **Deploy**: o botão principal diz quantas etapas vão rodar, como "Executar 2 etapas", e fica desligado quando nenhuma está marcada.
- **Deploy**: cada etapa tem uma única caixa, "Incluir na execução do perfil", e a lista tem um "Marcar todas". Uma etapa que falha mostra o motivo embaixo do nome.
- **Deploy**: na cadeia multi-módulos, "Instalar a última camada no Karaf" vale para o projeto que estiver por último, mesmo depois de reordenar.
- **Deploy**: Histórico e Karaf viraram ícones no topo, e a descrição do perfil foi para o cartão das etapas.
- **Karaf**: os botões de iniciar agora são "Iniciar Karaf" e "Iniciar em outra janela", e os diagnósticos ficaram só com o que não se faz em Bundles.
- **Karaf**: em Bundles, a barra de seleção avisa quantos itens marcados estão escondidos pelo filtro.

### Corrigido
- **Deploy**: executar uma cadeia recém-criada podia rodar o perfil que estava aberto antes dela.
- **Deploy**: a cadeia instalava no Karaf sempre a versão 1.0.0-SNAPSHOT. Agora usa a versão do pom.xml do projeto e registra o repositório antes de instalar.
- **Karaf**: o erro de uma ação em Bundles sumia em segundos. Agora fica na tela, e o que falhou continua selecionado.
- **Karaf**: desinstalar uma feature pelo Catálogo mostra o mesmo aviso de impacto da lista de instaladas.
- **Karaf**: uma falha ao ler histórico, detalhes ou features aparece como erro, e não mais como lista vazia.
