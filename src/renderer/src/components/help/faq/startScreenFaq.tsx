import React from 'react';
import { settingsPath } from '../../../utils/settingsPath';
import type { FaqItem } from '../helpData';

export function getStartScreenFaq(): FaqItem[] {
  return [
    {
      id: 'start-screen-jira',
      question: 'O que aparece na tela de início e como ligo o Jira nela?',
      category: 'Tela de início',
      tags: ['tela de início', 'início', 'abertura', 'jira', 'sprint', 'worklog', 'horas', 'issues', 'continuar de onde parou', 'retomar', 'repositórios', 'colmeia', 'atalhos', 'cubos', 'clima', 'cidade', 'goiânia', 'open-meteo', 'tela ao entrar', 'aba inicial', 'ultima aba'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Ao abrir o Hub você vê, à esquerda, a <strong className="text-foreground">colmeia de atalhos</strong>, a hora, a saudação com o resumo
            do dia e o clima; à direita, um painel com o seu dia. A tela acompanha o tema escolhido (claro ou escuro) e fica aberta até você clicar
            em <strong className="text-foreground">Entrar no Hub</strong> (ou no cubo do centro).
          </p>
          <p>
            <strong className="text-foreground">Colmeia:</strong> os seis cubos são os módulos que você mais usou na semana, na cor do tema,
            completados por sugestões em branco. Clique no cubo ou no nome para abrir o módulo. Em janela estreita ela vira a lista{' '}
            <strong className="text-foreground">Atalhos da semana</strong>, no alto do painel.
          </p>
          <p>
            <strong className="text-foreground">Ambientes:</strong> cada ambiente WinThor é uma torre de cubos, um andar por container (de baixo
            para cima: banco, WTA e WSH), verde quando está rodando. O painel traz também <strong className="text-foreground">Sua semana</strong>,{' '}
            <strong className="text-foreground">Este PC</strong> e, embaixo, as novidades da versão.
          </p>
          <p>
            O Jira usa a credencial cadastrada em <strong className="text-foreground">{settingsPath('tokens')}</strong> (o cadastro único,
            Jira ativa, com URL e token). Com ela, a tela mostra:
          </p>
          <ul className="list-disc pl-4 space-y-1">
            <li>a issue em que você lançou horas por último, com o total que você lançou naquele dia;</li>
            <li>suas issues em andamento e as que têm prazo até hoje (clique para abrir no Jira);</li>
            <li>a sprint ativa, com o progresso do time e quantos dias faltam;</li>
            <li>as horas que você lançou desde segunda, dia a dia.</li>
          </ul>
          <p>
            Só leitura: o Hub não altera nada no Jira. A consulta fica guardada por 5 minutos, o token nunca aparece na tela e a descrição e os
            comentários das issues não são lidos. Dá para ligar o Jira também na etapa <strong className="text-foreground">Tela de início</strong> do
            onboarding.
          </p>
          <p>
            Com o Jira ligado, essas informações aparecem em <strong className="text-foreground">Continuar de onde parou</strong> e{' '}
            <strong className="text-foreground">Jira · hoje</strong>, no alto do painel.
          </p>
          <p>
            <strong className="text-foreground">Sem fonte Jira</strong>, o alto do painel mostra em <strong className="text-foreground">Retomar</strong>{' '}
            os repositórios com alterações ainda sem commit (o clique abre o Git). As barras da semana contam as automações do Hub; numa semana
            ainda sem nenhuma, o painel sugere por onde começar, com o tempo que cada tarefa costuma levar à mão (uma estimativa, não uma medição).
            A faixa <strong className="text-foreground">Jira · opcional</strong> convida a ligar o Jira e some de vez no{' '}
            <strong className="text-foreground">X</strong>. Sem ambiente WinThor, <strong className="text-foreground">Criar um ambiente</strong> leva
            à tela WinThor &amp; WSL.
          </p>
          <p>
            <strong className="text-foreground">Clima:</strong> começa em Goiânia. <strong className="text-foreground">Trocar cidade</strong> muda o lugar;
            salvar o campo vazio desliga o clima, e o link <strong className="text-foreground">Clima desligado · ligar</strong>, no mesmo lugar, liga de novo.
            Sensação, umidade e vento aparecem ao passar o mouse sobre a temperatura.
            Só o nome da cidade vai para o Open-Meteo; com o clima desligado, nada é consultado.
          </p>
          <p>
            <strong className="text-foreground">Para onde o Entrar no Hub leva:</strong> a aba escolhida em{' '}
            <strong className="text-foreground">{settingsPath('appearance', 'Tela ao entrar')}</strong>; sem escolha, a última aba que você usou.
          </p>
        </div>
      )
    },
    {
      id: 'start-screen-splash',
      question: 'Como funciona a abertura do Hub e como faço para pulá-la?',
      category: 'Tela de início',
      tags: ['abertura', 'splash', 'carregamento', 'pular', 'esc', 'animação', 'tela preta', 'primeiro acesso'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Toda vez que o Hub abre, ele mostra a abertura: o Hub se monta num conjunto de cubos, um para cada área do app. Cada cubo ganha cor
            quando a área fica pronta, com o nome dela ao lado, e o progresso embaixo do nome do app mostra quantas das 6 já estão prontas. Ela só
            começa depois de a janela aparecer e dura cerca de 3 segundos (um pouco mais na primeira vez); no fim os cubos pousam na colmeia da tela
            seguinte. Em seguida você cai na <strong className="text-foreground">tela de início</strong>.
          </p>
          <ul className="list-disc pl-4 space-y-1">
            <li>
              Para pular, aperte <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono font-bold">Esc</kbd> ou clique em{' '}
              <strong className="text-foreground">Pular abertura</strong>.
            </li>
            <li>
              Na primeira vez, ela termina perguntando se você quer <strong className="text-foreground">Configurar o Hub</strong> (a configuração em
              etapas) ou <strong className="text-foreground">Explorar sozinho</strong>.
            </li>
            <li>
              Com os <strong className="text-foreground">efeitos de animação do Windows desligados</strong> (Configurações › Acessibilidade ›
              Efeitos visuais), a abertura é pulada e o Hub vai direto para a tela de início.
            </li>
          </ul>
        </div>
      )
    }
  ];
}
