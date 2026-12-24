### Adicionado
- **Banco de Dados**: botão direito (ou **⋯**) em qualquer tabela da lateral: ver dados, contar registros, inserir registro, gerar SELECT, INSERT, UPDATE ou DELETE com as colunas da tabela, e copiar nome, colunas ou DDL.
- **Banco de Dados**: formulário para inserir, editar ou duplicar um registro, com as colunas obrigatórias primeiro, busca de valores nas chaves estrangeiras e o comando à vista antes de gravar.
- **Banco de Dados**: erro do banco agora vem com **Copiar erro**, **Copiar erro e SQL** e **Como resolver**. No ORA-02291, por exemplo, mostra a tabela onde falta cadastrar e abre o formulário já preenchido.
- **Banco de Dados**: copiar a linha da grade como INSERT ou UPDATE e exportar o resultado como INSERTs.

### Alterado
- **Banco de Dados**: a lista de tabelas carrega sozinha ao escolher a conexão e se atualiza depois de um CREATE, ALTER ou DROP.
- **Banco de Dados**: clicar numa tabela já mostra os dados, sem apagar o que estava escrito no editor (nesse caso abre outra aba). Clicar numa coluna insere o nome onde está o cursor.
- **Banco de Dados**: a largura da lateral pode ser arrastada, e o texto de erros, histórico e DDL pode ser selecionado.

### Corrigido
- **Copiar**: no aplicativo instalado, vários botões de copiar (entre eles o do DDL) não copiavam nem avisavam. Agora copiam e, se falhar, dizem.
- **Banco de Dados**: **Aplicar** na grade executava de novo todo o texto do editor, que já podia ser outro comando. Agora repete só a consulta da grade.
- **Banco de Dados**: em janelas menores o botão **Executar** ficava fora da tela. Agora a barra quebra em linhas.
