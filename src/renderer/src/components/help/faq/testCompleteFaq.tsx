import React from 'react';
import type { FaqItem } from '../helpData';

const code = (text: string) => <code className="font-mono text-primary">{text}</code>;
const strong = (text: string) => <strong className="text-foreground">{text}</strong>;

export function getTestCompleteFaq(): FaqItem[] {
  return [
    {
      id: 'testcomplete-log-compare',
      question: 'Como analisar um log do TestComplete ou comparar várias execuções?',
      category: 'Qualidade & Homologação',
      tags: ['testcomplete', 'log', 'mht', 'comparar', 'execução', 'falha', 'cenário', 'automação', 'suíte', 'regressão', 'campo divergente', 'qa'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Abra {strong('Qualidade → TestComplete')} (também no {code('Ctrl+K')}). Funciona só no aplicativo instalado, porque os logs ficam na sua
            máquina. Os arquivos não são alterados.
          </p>
          <ol className="list-decimal pl-4 space-y-1.5">
            <li>
              No TestComplete, exporte o log em {strong('File › Export Log')}, no formato {code('.mht')}, ou baixe o {code('.mht')} da pipeline. Se
              veio em {code('.zip')} ou {code('.7z')}, descompacte antes.
            </li>
            <li>
              Arraste os arquivos ou a pasta para a tela, ou use {strong('Escolher arquivos')} e {strong('Escolher uma pasta')}. Arquivo com problema
              mostra o motivo na própria linha e não impede os outros.
            </li>
            <li>
              Com um log, clique em {strong('Analisar execução')}. Com dois ou mais, em {strong('Comparar execuções')}: a ordem é a data gravada no
              log, e não o nome do arquivo.
            </li>
          </ol>
          <p>
            {strong('O que o resultado mostra:')} a aprovação e as falhas, o resultado por área, onde as falhas se concentram, os campos com valor
            diferente do esperado, os outros erros e a lista de cenários com falha. Clique numa área, num campo ou num item de{' '}
            {strong('Onde está a concentração')} para ver só aqueles cenários. Com mais de um log aparecem também a evolução e o que mudou entre
            cada execução e a anterior.
          </p>
          <p>
            {strong('O total é menor que o do TestComplete?')} O Hub conta os cenários com log de teste próprio; o TestComplete também conta os
            grupos. {strong('Uma área junta ou separa demais?')} Mude {strong('Níveis da área')}, no topo do resultado.{' '}
            {strong('Nome repetido na mesma área')} não entra na comparação, porque não dá para saber qual cenário virou qual; a tela lista esses nomes.
          </p>
        </div>
      )
    }
  ];
}
