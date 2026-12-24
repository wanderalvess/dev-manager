### Alterado
- **Configurações**: cada ajuste fica num lugar só. Conexões de banco, telemetria do Karaf, fontes de log e a sugestão depois do print são alteradas na própria tela, com um botão que leva até lá.
- **Configurações**: as portas vigiadas foram para "Ambiente de debug", junto de serviços e processos, e as rotinas do Azure DevOps para "WinThor & CCW".
- **Configurações, WinThor & CCW**: o portal WTA tem um endereço só. Se a porta que você usava for outra, ela é mantida e a tela avisa.
- **Configurações, IA & LLM**: "Usar este" escolhe o motor e "Disponível" liga ou desliga. A tela mostra quando a chave já está salva.
- **Configurações**: importar um arquivo, remover um motor de IA e remover um servidor MCP pedem confirmação.

### Corrigido
- **Configurações**: salvar não desfaz mais o que você mudou em outras telas.
- **Configurações**: se a leitura falhar, a tela mostra o erro em vez de valores padrão.
- **Configurações**: os campos não voltam ao padrão enquanto você digita, listas esvaziadas continuam vazias e "Descartar" desfaz tudo.
- **Configurações, Karaf**: com o Karaf em container, a tela não cobra mais a pasta no Windows.
- **Configurações, WinThor & CCW**: a versão do WinThor não vira mais 30 sozinha.
