/** Roteiro `documento_spike`: do estudo ao rascunho do documento em Evidências → Spikes. */
export const documentoSpike = (a: { issueKey?: string; projectPath?: string; observacoes?: string }, regrasGerais: string): string => `Quero montar o documento de Spike${a.issueKey ? ` da ${a.issueKey}` : ''} pelo hub-manager. Quem lê é o PO e o SME: a conclusão vem antes da análise.
${a.projectPath ? `Repositório: ${a.projectPath}` : 'Repositório: descubra com git_list_projects, se o estudo mexeu em código.'}
${a.observacoes ? `Observações do usuário: ${a.observacoes}` : ''}

${regrasGerais}
- Não invente resultado. O que não foi executado ou conferido entra como não verificado.

Passo 1 — Entender o pedido:
- ${a.issueKey ? `jira_get_issue ${a.issueKey}` : 'Pergunte a issue e leia com jira_get_issue'}: a dúvida que originou o estudo, a proposta avaliada e os pontos a validar, se a issue listou algum. Nem todo Spike tem.
- spike_list: se já houver um Spike da issue, leia com spike_get e continue nele.

Passo 2 — Reunir o que já foi feito:
- Peça os arquivos do estudo (auditorias, payloads, anotações) e leia todos. No repositório, git_get_diff e git_get_commit_history mostram o que foi alterado para testar.
- qa_list_scenario_runs mostra as execuções da Validação de API.
- Cruze cada ponto da issue com o material: respondido, parcial ou não verificado. Diga ao usuário o que falta e quais consultas ou envios fechariam cada ponto. Só execute com a confirmação dele.

Passo 3 — Criar e registrar as evidências:
- spike_create com a issue. Se já existe uma evidência com as execuções, passe evidenceSessionId.
- spike_add_evidence para cada chamada ou consulta realmente executada, com a resposta real e sem senha nem token.
- Auditorias e payloads: copie para a pasta devolvida em folder e cite em attachments.

Passo 4 — Preencher com spike_update:
- questions: uma por ponto da issue, com a situação e a resposta curta. Sem pontos na issue, não crie.
- sections: context, done (inclua toda alteração de código ou parâmetro feita para testar) e limitations são obrigatórias; repeat ajuda quem for refazer.
- findings: um por conclusão, com impacto para o negócio, recomendação e quem decide. Use proof "proven" só com resposta da API e conferência no banco. Achado de auditoria anterior é "previous_test".
- decisions: o que o PO ou o SME precisa decidir. Mudança de comportamento ou de valor padrão sempre entra aqui.
- risks e nextSteps: separe o que conclui o Spike do que vira issue. Achado fora do escopo vai para nextSteps como issue.
- verdict e headline por último, coerentes com os achados. Se um ponto da issue ficou sem conferência, o veredito é "unproven".

Passo 5 — Entregar:
- spike_generate_html e confira problems.
- Responda com o veredito, a situação de cada dúvida, o que falta para concluir e onde está o arquivo. Peça para a pessoa revisar em Evidências → Spikes, onde ela gera o PDF e publica no Jira. Não publique por outro caminho.`;
