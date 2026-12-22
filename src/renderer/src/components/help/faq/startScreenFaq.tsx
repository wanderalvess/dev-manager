import React from 'react';
import type { FaqItem } from '../helpData';

export function getStartScreenFaq(): FaqItem[] {
  return [
    {
      id: 'start-screen-jira',
      question: 'O que aparece na tela de início e como ligo o Jira nela?',
      category: 'Tela de início',
      tags: ['tela de início', 'início', 'abertura', 'jira', 'sprint', 'worklog', 'horas', 'issues', 'continuar de onde parou', 'retomar', 'repositórios', 'clima', 'cidade', 'goiânia', 'open-meteo', 'tela ao entrar', 'aba inicial', 'ultima aba'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Ao abrir o Hub você vê, à esquerda, a hora e a saudação com o resumo do dia e, à direita, os cartões: <strong className="text-foreground">Continuar de onde parou</strong>,{' '}
            <strong className="text-foreground">Jira · hoje</strong>, <strong className="text-foreground">Ambientes</strong>,{' '}
            <strong className="text-foreground">Sua semana</strong>, <strong className="text-foreground">Este PC</strong> e{' '}
            <strong className="text-foreground">Clima</strong>, além da faixa de novidades da versão. A tela acompanha o tema escolhido (claro ou escuro)
            e fica aberta até você clicar em <strong className="text-foreground">Entrar no Hub</strong>.
          </p>
          <p>
            O Jira usa a credencial cadastrada em <strong className="text-foreground">Configurações › Integrações &amp; Tokens</strong> (o cadastro único,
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
            <strong className="text-foreground">Sem fonte Jira</strong>, o primeiro cartão mostra em <strong className="text-foreground">Retomar</strong> os
            repositórios com alterações ainda sem commit (o clique abre o Git) e, abaixo, seus módulos mais usados na semana, cada um abrindo a sua aba.
            As barras da semana contam as automações do Hub; numa semana ainda sem nenhuma, o cartão sugere por onde começar, com o tempo que cada
            tarefa costuma levar à mão (uma estimativa, não uma medição). O cartão <strong className="text-foreground">Jira · opcional</strong> convida
            a ligar o Jira e some de vez no <strong className="text-foreground">X</strong>. Sem ambiente WinThor, <strong className="text-foreground">Criar
            um ambiente</strong> leva à tela WinThor &amp; WSL.
          </p>
          <p>
            <strong className="text-foreground">Clima:</strong> começa em Goiânia. <strong className="text-foreground">Trocar cidade</strong> muda o lugar;
            salvar o campo vazio desliga o clima, e o link <strong className="text-foreground">Clima desligado · ligar</strong> no rodapé liga de novo.
            Só o nome da cidade vai para o Open-Meteo; com o clima desligado, nada é consultado.
          </p>
          <p>
            <strong className="text-foreground">Para onde o Entrar no Hub leva:</strong> a aba escolhida em{' '}
            <strong className="text-foreground">Configurações › Aparência › Tela ao entrar</strong>; sem escolha, a última aba que você usou.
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
            Toda vez que o Hub abre, ele mostra a abertura: no centro da tela o logo se monta, o nome sobe e uma barra fina mostra as áreas do Hub ficando prontas. Ela só começa
            depois de a janela aparecer e dura cerca de 3 segundos (um pouco mais na primeira vez); no fim a cena se desfaz por cima da tela seguinte. Em seguida você cai na{' '}
            <strong className="text-foreground">tela de início</strong>.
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
