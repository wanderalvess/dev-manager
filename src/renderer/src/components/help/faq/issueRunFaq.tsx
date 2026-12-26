import React from 'react';
import { settingsPath } from '../../../utils/settingsPath';
import type { FaqItem } from '../helpData';

const code = (text: string) => <code className="font-mono text-primary">{text}</code>;
const strong = (text: string) => <strong className="text-foreground">{text}</strong>;

export function getIssueRunFaq(): FaqItem[] {
  return [
    {
      id: 'issue-run-guided-flow',
      question: 'Como testar uma tarefa do começo ao fim (issue, versão, casos do Zephyr, prints e envio)?',
      category: 'Qualidade & Homologação',
      tags: ['testar pela issue', 'fluxo', 'qa', 'jira', 'zephyr', 'versão', 'casos', 'ciclo', 'evidência', 'prints', 'enviar', 'retomar'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Abra {strong('Qualidade → Testar pela issue')} (também no {code('Ctrl+K')}). Pré-requisito: Jira e Zephyr cadastrados em{' '}
            {strong(settingsPath('tokens'))}. O fluxo tem cinco etapas na trilha do topo e guarda o andamento: dá para
            fechar o app e voltar em {strong('Retomar um teste')}.
          </p>
          <ol className="list-decimal pl-4 space-y-1.5">
            <li>
              {strong('Issue')}: informe a chave (ex.: {code('WIN-1234')}) ou o link e clique em {strong('Buscar')}. O Hub mostra o resumo, o status e o
              responsável; {strong('Quem vai testar')} entra nas evidências. O quadro {strong('Acessos')} confere na hora o Jira, o Zephyr e o Azure
              DevOps (só leitura); se um token venceu, ajuste e clique em {strong('Conferir de novo')}. Isso não impede de seguir, e a permissão de
              escrever no Jira e no Zephyr só é testada no envio.
            </li>
            <li>
              {strong('Versão')}: lista as versões citadas na issue e nas subtarefas, agrupadas por rotina. As de issues vinculadas, de outra rotina
              ou só da descrição ficam em {strong('Outras versões encontradas')}. Para ver qual é
              Master, Desenvolvimento e Suporte, preencha os ciclos em {strong(settingsPath('routines', 'Rotinas pelo Azure DevOps'))}. Escolha uma e clique em{' '}
              {strong('Baixar e instalar')} (faz backup da rotina atual, baixa pelo Azure e instala; só roda com o seu clique). Se a issue também cita outra rotina no
              mesmo ciclo, o Hub avisa e você marca se quer instalar junto. Já instalou por
              fora? Use {strong('Pular, já está instalada')}, que grava a versão e segue para os casos, ou digite a versão (ex.: {code('38.0.0.172')}). Se a issue não cita a rotina, o Hub
              pede o código dela.
            </li>
            <li>
              {strong('Casos')}: traz os casos do Zephyr vinculados à issue. Marque os que vai executar, informe o ciclo (ex.: {code('WIN-C45')}) e
              clique em {strong('Iniciar execução')}. Caso que não está vinculado: {strong('Informar casos à mão')}, pela chave (
              {code('WIN-T101')}). Issue sem caso vinculado não é erro.
            </li>
            <li>
              {strong('Execução')}: um caso por vez. Marque cada passo como {strong('Aprovado')}, {strong('Reprovado')} ou {strong('Bloqueado')},
              escreva o que aconteceu e cole o print do passo selecionado com {code('Ctrl+V')} (ou arraste, ou clique em {strong('Escolher ou colar print')}).
              No passo reprovado, {strong('Abrir bug')} cria a subtarefa no Jira a partir da issue testada. Tudo é salvo na hora.
            </li>
            <li>
              {strong('Envio')}: o resumo de todos os casos e o comentário exato que vai para o Jira. {strong('Enviar para o Zephyr e o Jira')}{' '}
              pede confirmação e então grava um resultado por caso no Zephyr (com os prints anexados) e um só comentário na issue, com o
              relatório em PDF de cada caso.
            </li>
          </ol>
          <p>
            {strong('Deu erro no envio?')} Zephyr e Jira são independentes: o erro de um não impede o outro, a tela mostra o motivo com{' '}
            {strong('Copiar erro')} e dá para {strong('Reenviar só o Zephyr')} ou {strong('Reenviar só o Jira')}. Só o que falhou é refeito, inclusive
            print que não subiu ({strong('Reenviar os prints que faltaram')}): não duplica resultado no Zephyr nem repete o comentário no Jira.
          </p>
          <p>
            {strong('Caso fora do ciclo:')} o Zephyr recusa resultado de caso que não está no ciclo. A tela Casos avisa; inclua o caso no ciclo
            pelo Zephyr e use {strong('Atualizar lista')}, ou desmarque-o. {strong('Caso que ficou fora da execução:')} se o Hub não conseguir preparar um
            caso marcado, a Execução mostra o motivo e o Envio espera você iniciar de novo ou desmarcá-lo. {strong('Só um print por passo:')} colar num passo que já tem print
            o substitui. O Envio só libera quando nenhum passo está pendente.
          </p>
        </div>
      )
    }
  ];
}
