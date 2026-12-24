export interface QaAssertionTypeInfo {
  type: string;
  label: string;
  example?: string;
  description: string;
}

export const QA_ASSERTION_TYPES: QaAssertionTypeInfo[] = [
  {
    type: 'jsonPath',
    label: 'Igual ao campo do payload',
    example: '$.vlTotal ou $.itens[0].codProd',
    description: 'A coluna deve ter o mesmo valor do campo no payload JSON. Use para conferir se o total gravado é o total enviado.'
  },
  {
    type: 'literal',
    label: 'Igual ao valor',
    example: '1, S, 4387',
    description: 'A coluna deve ter um valor fixo, como um status ou um tipo de operação.'
  },
  {
    type: 'notNull',
    label: 'Preenchido',
    description: 'A coluna não pode estar vazia. Use para números gerados na gravação, como NUMTRANSVENDA e a chave da nota.'
  },
  {
    type: 'null',
    label: 'Vazio',
    description: 'A coluna deve estar vazia, como a data de cancelamento de uma venda ativa.'
  },
  {
    type: 'zero',
    label: 'Zero',
    description: 'A coluna numérica deve ser igual a 0, como um saldo pendente.'
  },
  {
    type: 'regex',
    label: 'Expressão regular',
    example: '^[0-9]{44}$ (chave de nota)',
    description: 'A coluna deve seguir um formato, como chave de acesso, CNPJ ou protocolo.'
  }
];

export const QA_TEMPLATE_WORKFLOW_STEPS = [
  {
    title: 'Escolha o banco',
    description: 'A conexão Oracle de homologação onde a rotina ou a API gravou os dados.'
  },
  {
    title: 'Escolha o template',
    description: 'Em "Gerenciar templates" você cria, edita, duplica e exclui; "Usar este" volta para a execução com ele escolhido.'
  },
  {
    title: 'Informe o payload',
    description: 'Cole o JSON enviado ou use "Buscar payload". As variáveis, como :codFilial e :numCupom, são preenchidas com os valores dele e podem ser mudadas na aba Variáveis.'
  },
  {
    title: 'Execute a validação',
    description: 'O Hub roda a consulta de cada passo e mostra as verificações aprovadas, reprovadas e em alerta.'
  },
  {
    title: 'Copie a evidência',
    description: '"Copiar tabela para o Jira" ou "Copiar Markdown", com data, banco e resultado.'
  },
  {
    title: 'Compartilhe com a equipe',
    description: 'No gerenciador, "Exportar" gera o arquivo de um template e "Exportar todos" gera um só com todos. Quem recebe usa "Importar".'
  }
];

export const SAMPLE_TEMPLATE_JSON = `{
  "id": "minha-venda-pdv",
  "name": "Venda no PDV",
  "description": "Confere o cabeçalho da nota gravado pela venda.",
  "category": "Vendas PDV",
  "author": "QA",
  "version": "1.0.0",
  "createdAt": "2026-10-01T12:00:00.000Z",
  "updatedAt": "2026-10-02T07:30:00.000Z",
  "defaultVariables": {
    "codFilial": "1",
    "numCupom": "4387"
  },
  "sampleJson": "{\\n  \\"codFilial\\": \\"1\\",\\n  \\"numCupom\\": 4387,\\n  \\"vlTotal\\": 768.70\\n}",
  "steps": [
    {
      "id": "step-nota-fiscal",
      "title": "Cabeçalho da nota",
      "tableName": "PCNFSAID",
      "enabled": true,
      "query": "SELECT NUMNOTA, CODFILIAL, VLTOTAL, DTHUSAIDA, CHAVENFE FROM PCNFSAID WHERE CODFILIAL = :codFilial AND NUMNOTA = :numCupom",
      "assertions": [
        {
          "id": "ass-filial",
          "column": "CODFILIAL",
          "expectedType": "literal",
          "expectedValue": "1"
        },
        {
          "id": "ass-total",
          "column": "VLTOTAL",
          "expectedType": "jsonPath",
          "expectedValue": "$.vlTotal"
        },
        {
          "id": "ass-data",
          "column": "DTHUSAIDA",
          "expectedType": "notNull"
        }
      ]
    }
  ]
}`;
