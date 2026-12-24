### Alterado
- **Configurações, Qualidade**: o cadastro de fontes de teste saiu, porque nenhuma tela usava. O que já estava salvo não foi apagado.
- **Validador Regressivo**: menos botões e os mesmos nomes em toda a tela. "Usar este" volta com o template escolhido, e a descrição e o JSON de exemplo podem ser editados.
- **TAUT**: o projeto aparece em uma linha, e as ações são "Rodar sem abrir janela", "Abrir Cypress" e "Gerar roteiro".
- **Test Runners e TAUT**: o mesmo console e o mesmo resumo nas duas telas. Interromper pede confirmação.
- **Homologação**: restaurar os exemplos só aparece com a matriz vazia, e a tela não mostra mais uma sincronização que não existe.

### Corrigido
- **Jira & Zephyr**: trocar de issue não leva mais o nome do ciclo nem os casos da anterior. É preciso carregar o projeto de novo, e remover um caso preenchido pede confirmação.
- **Validador Regressivo**: o token da busca de payload não fica mais salvo, a lista mostra só bancos Oracle e o template padrão excluído não volta.
- **Test Runners**: os runners de exemplo não voltam depois de excluídos, e abrir um log do histórico não se mistura com a execução atual.
- **Test Runners e TAUT**: interromper termina a execução mesmo quando um processo do teste fica para trás.
- **Cenários**: falha ao ler, baixar ou apagar o histórico mostra o erro, em vez de uma lista vazia.
- **TAUT e Jira & Zephyr**: sem projeto ou servidor, a tela mostra no centro o que falta e o botão para resolver.
- **TAUT**: se o Cypress não abrir, a tela avisa e não mostra o resultado da execução anterior.
- **Qualidade**: quando uma lista não carrega, a tela mostra o erro e "Tentar de novo". "Copiado" só aparece quando o texto foi mesmo copiado.
