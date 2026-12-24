### Alterado
- **Git**: "Sincronizar todos" virou "Reler repositórios", porque só lê as pastas deste computador. Stash e Pop viraram "Guardar alterações" e "Recuperar".
- **Rotinas (CCW)**: a Árvore CCW usa o cookie salvo nas Configurações. Restaurar ou excluir uma cópia pede confirmação com o nome do arquivo.
- **Serviços (801)**: a tela segue o endereço do WTA das Configurações e avisa quando está usando outro, com "Voltar ao padrão".
- **Servidores**: a tela ganhou o mesmo cabeçalho das outras, e as opções da gravação ficaram em "Opções de gravação". Sem nenhum cadastro, ela convida a criar a primeira conexão.
- **Rotinas**: o aviso de WTA fora do ar ocupa uma linha só e, sem rotina na pasta, a lista usa a largura toda.

### Corrigido
- **Git**: quando o git falha, a tela mostra o motivo em vez de dizer que não há nada pendente. Trocar de repositório não mostra mais os arquivos nem a mensagem de commit do anterior.
- **Git**: a branch de destino do Pull Request segue as Configurações até você escolher outra.
- **Git**: a busca de tarefas diz se não achou nada, se falta configurar o Jira ou o Azure DevOps, ou por que falhou.
- **Git**: o commit de um repositório que ainda está sendo enviado não fecha mais a janela de commit aberta para outro.
- **Serviços (801)**: ao instalar pelo console, o plano mostra como destino o Karaf das Configurações, e não o endereço do WTA.
- **Avisos**: as mensagens de erro citam o nome atual das seções das Configurações.
- **Rotinas**: a lista diz se a pasta não foi configurada, não existe mais ou está vazia, com um botão para resolver.
- **Servidores**: falha ao carregar não aparece mais como lista vazia, e clicar em um servidor destaca o servidor certo.
- **Servidores**: em uma conexão rápida que falhou, "Abrir no Windows" não fazia nada. Agora o botão é "Salvar conexão".
