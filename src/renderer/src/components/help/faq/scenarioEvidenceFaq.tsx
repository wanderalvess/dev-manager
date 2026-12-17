import React from 'react';
import type { FaqItem } from '../helpData';

const code = (text: string) => <code className="font-mono text-primary">{text}</code>;
const strong = (text: string) => <strong className="text-foreground">{text}</strong>;

export function getScenarioEvidenceFaq(): FaqItem[] {
  return [
    {
      id: 'api-scenario-save-as-evidence',
      question: 'Como evidencio que um campo novo está sendo retornado pela API?',
      category: 'Qualidade & Homologação',
      tags: ['api', 'campo novo', 'evidência', 'requestId', 'jsonpath', 'resposta', 'mcp', 'qa_save_scenario_run_as_evidence'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <ol className="list-decimal pl-4 space-y-1.5">
            <li>
              Em {strong('Validação de Cenários → Validação de API')}, salve um cenário para a rota. Para verificar o campo novo, crie uma regra
              JSON com o caminho (ex.: {code('$.novoCampo')}): use {code('exists')} para confirmar que está presente, {code('not-empty')} para
              exigir um valor, ou {code('equals')} com o valor esperado.
            </li>
            <li>
              Rode o cenário com {code('qa_run_api_scenario')}. A execução entra no histórico e retorna um {code('requestId')}; também dá para
              obter o id do histórico com {code('qa_list_scenario_runs')}.
            </li>
            <li>
              Chame {code('qa_save_scenario_run_as_evidence')} com {code('executionId')} igual ao id do histórico ou ao {code('requestId')}.
              Opcionalmente informe {code('issueKey')}, {code('kind')}, {code('responsible')} e {code('version')}; sem tipo, fica como{' '}
              {code('dev')}.
            </li>
          </ol>
          <p>
            A tool de execução <strong className="text-foreground">não cria Evidências automaticamente</strong>: exporte explicitamente a
            execução que quer arquivar. A sessão salva aparece em {strong('Evidências')} e na pasta padrão {code('evidencias')}, com os passos
            das regras e a prova da requisição/resposta (segredos mascarados).
          </p>
          <p>
            {strong('Mudou só um campo?')} Em vez de despejar a resposta inteira, passe {code('fields')} (ex.:{' '}
            {code('data.itens[0].lote')}) para a prova mostrar só o status e esses campos. Com duas execuções (antes e depois), use{' '}
            {code('mode: "compare"')}: sai um passo só com {strong('Antes')} e {strong('Depois')} lado a lado, e, sem {code('fields')}, o Hub
            mostra sozinho os campos que mudaram. A resposta completa continua nos {code('.json')} (com {code('saveJson')}).
          </p>
        </div>
      )
    },
    {
      id: 'scenario-evidence-edit-and-print',
      question: 'Posso editar a evidência exportada e adicionar passos ou prints pelo Hub?',
      category: 'Qualidade & Homologação',
      tags: ['evidências', 'editar', 'título', 'passo', 'print', 'captura', 'api', 'relatório'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Sim. Abra {strong('Evidências')} e selecione a sessão no histórico. Em {strong('Dados da evidência')}, o título, a issue, o tipo, o
            responsável e a versão/ambiente podem ser ajustados.
          </p>
          <p>
            Para complementar, use {strong('Passo sem print')} para registrar uma observação ou {strong('Tirar print')} para capturar uma janela
            ou a tela e anexar a imagem ao passo. As alterações ficam na sessão e o relatório HTML pode ser atualizado pelo Hub.
          </p>
        </div>
      )
    }
  ];
}
