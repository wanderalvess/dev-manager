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
    },
    {
      id: 'testcomplete-export',
      question: 'Como exportar o resultado do TestComplete em HTML, Markdown ou JSON?',
      category: 'Qualidade & Homologação',
      tags: ['testcomplete', 'exportar', 'relatório', 'html', 'pdf', 'markdown', 'json', 'compartilhar', 'imprimir', 'qa'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <ol className="list-decimal pl-4 space-y-1.5">
            <li>
              Com o resultado na tela, clique em {strong('Exportar')}. O relatório segue os {strong('Níveis da área')} escolhidos ali.
            </li>
            <li>
              Marque os formatos. {strong('HTML')} é um arquivo só, que abre no navegador sem internet; para ter um PDF, abra e use{' '}
              {code('Ctrl+P')}. {strong('Markdown')} serve para o Obsidian, o VS Code ou uma issue. {strong('JSON')} leva os dados para outra análise.
            </li>
            <li>
              Escolha a pasta dos logs ou outra desta máquina. Se o arquivo já existir, o Hub pergunta antes de substituir.
            </li>
          </ol>
          <p>
            {strong('O que vai no arquivo:')} todas as execuções lidas, o que mudou de cada uma para a seguinte, o resultado por área, as causas e a
            lista completa de falhas, com os valores inteiros. O filtro da lista na tela não muda o que é exportado.
          </p>
          <p>
            {strong('Antes de enviar para fora:')} o arquivo leva nome de máquina, de usuário e valores do banco de testes.
          </p>
          <p>
            {strong('Não gravou?')} Feche o arquivo se ele estiver aberto em outro programa ou escolha uma pasta em que você possa gravar. O Hub não
            grava direto em pasta de rede ({code('\\\\servidor')}): salve nesta máquina e copie depois.
          </p>
        </div>
      )
    },
    {
      id: 'testcomplete-steps',
      question: 'Como reproduzir à mão um cenário do TestComplete?',
      category: 'Qualidade & Homologação',
      tags: ['testcomplete', 'passo a passo', 'cenário', 'reproduzir', 'script', 'sql', 'planilha', 'ddt', 'valores esperados', 'projeto', 'qa'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <ol className="list-decimal pl-4 space-y-1.5">
            <li>
              Em {strong('Qualidade → TestComplete → Configurações')}, informe a rotina e a pasta do projeto, a que tem a subpasta{' '}
              {code('Script')}. Uma rotina pode ter várias pastas.
            </li>
            <li>
              Na aba {strong('Passo a passo')}, busque o cenário pelo número, nome, pasta do plano, rotina ou procedimento e clique nele.
            </li>
            <li>
              Siga as partes na ordem: {strong('Antes de começar')}, {strong('Na tela')}, {strong('Conferir no banco')} e{' '}
              {strong('Voltar ao normal')}. Antes de cada comando que altera o banco, rode o SELECT e anote o resultado.
            </li>
          </ol>
          <p>
            O Hub {strong('nunca executa um comando que altera dados')}: esses são só para copiar. O único que ele roda é o SELECT da
            conferência, em {strong('Rodar e comparar')}, quando você clica. Valor que a automação calcula na hora, como o número do caixa,
            vira um campo no alto da página e preenche os SQLs. Para trocar o nome de um campo, clique nele. A correção vale nesta máquina.
          </p>
          <p>
            {strong('Aparece “trecho não lido”?')} O script usa um comando que o Hub não entende. A linha mostra o arquivo e o número, para
            conferir no projeto. {strong('Mudou o script?')} Basta abrir o cenário de novo ou clicar em {strong('Atualizar')}. Os arquivos do
            projeto não são alterados, e a senha do {code('BD.ini')} não aparece na tela nem é guardada.
          </p>
        </div>
      )
    },
    {
      id: 'testcomplete-library',
      question: 'Como achar um cenário do TestComplete e montar um roteiro com vários?',
      category: 'Qualidade & Homologação',
      tags: ['testcomplete', 'biblioteca', 'filtro', 'buscar cenário', 'tabela', 'planilha', 'roteiro', 'selecionados', 'altera o banco'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Na aba {strong('Passo a passo')}, a lista mostra quantos passos cada cenário tem, as tabelas que ele confere e se ele{' '}
            {strong('altera o banco')}. Busque por número, nome, tabela, planilha ou procedimento, e filtre por rotina, projeto e pasta do
            plano de testes.
          </p>
          <p>
            Para um roteiro, marque os cenários e clique em {strong('Ver selecionados')}: eles aparecem um abaixo do outro, na ordem em que
            foram marcados, e dá para subir, descer ou tirar cada um. Os detalhes são lidos depois que a lista aparece e só de novo quando
            os arquivos do projeto mudam.
          </p>
        </div>
      )
    },
    {
      id: 'testcomplete-steps-export',
      question: 'Como enviar o passo a passo do TestComplete para outra pessoa?',
      category: 'Qualidade & Homologação',
      tags: ['testcomplete', 'passo a passo', 'exportar', 'html', 'markdown', 'pdf', 'roteiro', 'compartilhar'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Abra o cenário, ou monte um roteiro, e clique em {strong('Exportar')}. Escolha {strong('HTML')} (abre no navegador sem
            internet e imprime em PDF) ou {strong('Markdown')} e a pasta. O arquivo leva o que a tela mostra, com os nomes de campo que
            você ajustou e os valores que preencheu.
          </p>
          <p>Ele leva o endereço e o usuário do banco, sem a senha. Confira antes de enviar para fora da empresa.</p>
        </div>
      )
    },
    {
      id: 'testcomplete-run-check',
      question: 'Como o Hub confere no banco o resultado de um cenário do TestComplete?',
      category: 'Qualidade & Homologação',
      tags: ['testcomplete', 'rodar e comparar', 'conferir no banco', 'select', 'oracle', 'postgresql', 'esperado', 'obtido', 'conexão'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Em {strong('Configurações')}, ligue cada banco citado pelo projeto a uma conexão Oracle ou PostgreSQL já cadastrada no Hub.
            No cenário, faça a venda na tela e, em {strong('Conferir no banco')}, clique em {strong('Rodar e comparar')}: o Hub roda o
            SELECT e mostra esperado x obtido, campo a campo, com a diferença destacada.
          </p>
          <p>
            O botão só existe na conferência e só roda um SELECT por vez, com limite de linhas. Comandos que alteram dados são sempre
            para copiar. Se faltar um valor, como o número do caixa, o botão diz qual é. Bancos Firebird não são conectados.
          </p>
          <p>
            A trava olha o tipo do comando: um SELECT que chame uma função com efeito colateral passaria. Para garantia total, use na
            conexão um usuário de banco só de leitura.
          </p>
        </div>
      )
    },
    {
      id: 'testcomplete-failure-steps',
      question: 'Um cenário falhou no log do TestComplete. Como reproduzir à mão?',
      category: 'Qualidade & Homologação',
      tags: ['testcomplete', 'falha', 'log', 'passo a passo', 'reproduzir', 'rotina', 'suíte'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            No resultado, em {strong('Cenários com falha')}, clique em {strong('Ver passo a passo')}. Na primeira vez de cada suíte, o
            Hub pergunta de que rotina ela é, já com uma sugestão, e lembra da resposta. Se o cenário estiver em mais de uma pasta,
            você escolhe qual abrir.
          </p>
          <p>
            É preciso ter a pasta do projeto informada em {strong('Configurações')}. O cenário é procurado pelo nome: se não for achado,
            atualize a pasta do projeto ou escolha outra rotina.
          </p>
        </div>
      )
    },
    {
      id: 'testcomplete-recents',
      question: 'Como reabrir uma comparação do TestComplete ou ver o log original?',
      category: 'Qualidade & Homologação',
      tags: ['testcomplete', 'recentes', 'histórico', 'reabrir', 'log completo', 'log original', 'print', 'navegador', 'apagar', 'qa'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            {strong('Comparações recentes')}, na tela de escolha, guarda nesta máquina os 20 últimos resultados. Clique em um para abrir sem ler os
            logs de novo. Analisar os mesmos logs outra vez atualiza o resultado, sem repetir na lista. {strong('Apagar todas')} limpa a lista e não
            mexe nos {code('.mht')} nem nos relatórios exportados.
          </p>
          <p>
            {strong('Abrir log completo')}, ao lado da data de cada execução, mostra no navegador o log original do TestComplete, com as mensagens e as
            telas capturadas. Só esta máquina acessa esse endereço, e ele para de funcionar quando você fecha o Hub.
          </p>
          <p>
            {strong('O log completo não abre?')} O Hub não copia o {code('.mht')}: se ele foi movido, apagado ou trocado por outro com o mesmo nome, a
            tela diz o motivo. O resultado continua disponível. Para ver o log, devolva o arquivo ao lugar ou analise-o de novo onde ele está agora.
          </p>
        </div>
      )
    }
  ];
}
