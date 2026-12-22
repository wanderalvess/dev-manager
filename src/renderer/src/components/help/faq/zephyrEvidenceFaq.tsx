import React from 'react';
import type { FaqItem } from '../helpData';

const code = (text: string) => <code className="font-mono text-primary">{text}</code>;
const strong = (text: string) => <strong className="text-foreground">{text}</strong>;

export function getZephyrEvidenceFaq(): FaqItem[] {
  return [
    {
      id: 'evidence-zephyr-issue-cases',
      question: 'Como trago os casos de teste do Zephyr de uma issue e publico o resultado com os prints?',
      category: 'Qualidade & Homologação',
      tags: ['evidências', 'zephyr', 'issue', 'casos de teste', 'ciclo', 'prints', 'anexo', 'bloqueado', 'blocked', 'publicar'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Pré-requisito: URL e token do Zephyr em {strong('Configurações › Integrações & Tokens')} (no Jira da empresa, é o mesmo token
            do Jira; sem token próprio, o Hub usa o do Jira do mesmo servidor).
          </p>
          <ol className="list-decimal pl-4 space-y-1.5">
            <li>
              Em {strong('Evidências → Nova evidência')}, digite a chave da issue (ex.: {code('WIN-1234')}) no campo {strong('Tarefa')} e saia do
              campo. Depois do Jira, o Hub busca no Zephyr os casos vinculados à issue e mostra a lista abaixo do campo. Issue sem caso
              vinculado, ou Zephyr não configurado, não mostra nada.
            </li>
            <li>
              Marque os casos e clique em {strong('Criar evidências dos casos marcados')}. Cada caso vira uma evidência de teste com os passos,
              os dados de teste e o resultado esperado do Zephyr. O ciclo você informa na hora de publicar.
            </li>
            <li>
              Em cada passo escolha {strong('Aprovado')}, {strong('Reprovado')} ou {strong('Bloqueado')} e use {strong('Tirar print neste passo')}, ou escolha, cole ou arraste a imagem na área ao lado.
              {strong(' Bloqueado')} é para o passo que não pôde ser executado (ambiente fora, dado ou dependência faltando).
            </li>
            <li>
              Clique em {strong('Publicar no Zephyr')}, informe o ciclo (ex.: {code('WIN-C45')}) e o caso, confira o resumo e autorize. O
              resultado geral é {code('Fail')} se algum passo reprovou, senão {code('Blocked')} se algum bloqueou, senão {code('Pass')}.
            </li>
          </ol>
          <p>
            {strong('Prints:')} a caixa {strong('Anexar os prints à execução no Zephyr')} vem marcada. Cada print vai como anexo da execução, com o
            número do passo no nome (ex.: {code('passo-2-total-do-pedido.png')}). Se algum não subir, o resultado continua gravado no Zephyr e a tela
            diz qual faltou e o motivo, com {strong('Reenviar os prints que faltaram')}, que anexa só eles no mesmo resultado.
          </p>
          <p>
            {strong('Não funcionou?')} Se aparecer HTTP 404 na busca por issue ou no anexo, a sua versão do Zephyr pode não ter esse endereço: use a
            busca por ciclo (digite {code('WIN-C45')} no campo Tarefa) e anexe os prints à mão. Se o Zephyr recusar o resultado com HTTP 400 num
            passo bloqueado, confira se o status de bloqueio da sua instância se chama {code('Blocked')}. A janela avisa quando a evidência
            já foi publicada: publicar de novo envia outro resultado.
          </p>
        </div>
      )
    },
    {
      id: 'evidence-sql-expected',
      question: 'Como comparo o resultado de uma consulta com a planilha de valores esperados?',
      category: 'Qualidade & Homologação',
      tags: ['evidências', 'sql', 'esperado', 'obtido', 'planilha', 'excel', 'comparar', 'relatório'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Na {strong('Prova de SQL')} do passo, cole em {strong('Resultado esperado')} o cabeçalho e as linhas copiados do Excel. Ao executar a
            consulta, o Hub compara os valores e marca o passo como {strong('Aprovado')} ou {strong('Reprovado')}. No relatório, o que ficou diferente
            aparece em vermelho com o valor esperado.
          </p>
          <ul className="list-disc pl-4 space-y-1.5">
            <li>Só as colunas coladas são conferidas, pelo nome. Deixe de fora as de controle da planilha, como {code('ID')}.</li>
            <li>As linhas são comparadas na ordem: use {code('ORDER BY')} na consulta. Linha a mais ou a menos reprova.</li>
            <li>{code('597,94')} e {code('597.94')} são iguais, e vazio é igual a {code('NULL')}. Já {code('000')} e {code('0')} são diferentes: no Excel, deixe a coluna de código como texto.</li>
            <li>Textos com mais de 80 caracteres são cortados no resultado e não conferem. Datas precisam estar no formato que a consulta devolve; prefira {code('TO_CHAR')}.</li>
          </ul>
        </div>
      )
    }
  ];
}
