import React from 'react';
import type { FaqItem } from '../helpData';

// Fora de helpData.tsx (que já passa do teto de linhas): FAQ da faixa de abas.
export function getTabsFaq(): FaqItem[] {
  return [
    {
      id: 'open-tabs',
      question: 'Como funcionam as abas de páginas abertas?',
      category: 'Configurações',
      tags: ['abas', 'aba', 'guias', 'páginas abertas', 'telas', 'ctrl clique', 'fechar', '+n telas', 'ponto', 'indicador', 'gravando', 'não salvo', 'navegação'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Cada página que você abre ganha uma aba abaixo do cabeçalho, seja pelo menu, por atalho ou pela busca (Ctrl+K). Abrir uma
            página que já tem aba só vai para ela.
          </p>
          <ul className="list-disc pl-4 space-y-1">
            <li>
              <strong className="text-foreground">Ctrl+clique</strong> no menu lateral abre a página em outra aba sem sair da atual.
            </li>
            <li>
              Feche pelo <strong className="text-foreground">×</strong> ou pela rodinha do mouse. Com o botão direito há também{' '}
              <strong className="text-foreground">Fechar as outras</strong> e <strong className="text-foreground">Fechar as da direita</strong>.
            </li>
            <li>Arraste uma aba para mudar a ordem.</li>
            <li>
              Um ponto na aba avisa o que está acontecendo na página: vermelho para <strong className="text-foreground">gravação</strong>,
              na cor do tema para <strong className="text-foreground">execução</strong> (deploy, testes, consulta) e amarelo para
              <strong className="text-foreground"> alterações pendentes</strong> (Configurações não salvas, transação ou edição no grid).
            </li>
            <li>
              As que não cabem ficam no botão <strong className="text-foreground">+N telas</strong>.
            </li>
          </ul>
          <p>
            Fechar a aba só a tira da faixa: a página continua como estava, com o que você digitou e o que estiver rodando nela, e volta
            assim quando for aberta de novo. As abas aparecem em janelas a partir de 1024 px de largura.
          </p>
        </div>
      )
    }
  ];
}
