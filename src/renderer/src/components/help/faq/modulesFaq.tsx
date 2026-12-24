import React from 'react';
import { NAV_THEME_GROUPS } from '../../header/headerNavConfig';
import { settingsPath } from '../../../utils/settingsPath';
import type { FaqItem } from '../helpData';
import { requestSettingsTab } from '../../../utils/settingsDeepLink';

// Fora de helpData.tsx (que já passa do teto de linhas): FAQ de ligar/desligar módulos da navegação.
export function getModulesFaq(onNavigate?: (tab: string) => void): FaqItem[] {
  return [
    {
      id: 'modules-toggle',
      question: 'Como esconder páginas que eu não uso (ligar/desligar módulos)?',
      category: 'Configurações',
      tags: ['módulos', 'modulos', 'páginas', 'esconder', 'ocultar', 'desligar', 'navegação', 'cabeçalho', 'perfil'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Em <strong className="text-foreground">{settingsPath('appearance')}</strong>, ligue ou desligue cada página, agrupada pelos
            mesmos 5 grupos do menu lateral, e clique em <strong className="text-foreground">Salvar</strong>. Use{' '}
            <strong className="text-foreground">Ligar todos</strong> para voltar ao padrão.
          </p>
          <p>
            Página desligada some do menu (o grupo inteiro some se ficar vazio), da busca rápida (Ctrl+K) e do tour inicial, e o
            atalho Alt+N dela deixa de navegar. Com Rotinas ou Git desligados, a busca rápida também deixa de listar
            rotinas ou repositórios. Nada é apagado: configurações e dados do módulo continuam salvos para quando você religá-lo.
          </p>
          <p>
            Pelo menos uma página fica sempre ligada; Integrações, Ajuda e Configurações não podem ser desligadas. Se você desligar a
            página em que está, o app abre a primeira página ligada.
          </p>
          <p>
            Para ganhar espaço sem desligar nada, use <strong className="text-foreground">Recolher menu</strong>, no topo do menu lateral:
            ele vira uma faixa com um ícone por grupo, e clicar num deles abre o menu já naquele grupo. O botão fica sempre à vista,
            mesmo em monitor baixo (só a lista de módulos rola). A escolha fica salva nesta máquina.
          </p>
          {onNavigate && (
            <button
              type="button"
              onClick={() => {
                requestSettingsTab('appearance');
                onNavigate('settings');
              }}
              className="text-2xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Abrir {settingsPath('appearance')}
            </button>
          )}
        </div>
      )
    },
    {
      id: 'modules-favorites',
      question: 'Como deixar os módulos que mais uso no topo do menu?',
      category: 'Configurações',
      tags: ['favoritos', 'favoritar', 'estrela', 'mais usados', 'menu', 'módulos', 'atalho'],
      answer: (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Em <strong className="text-foreground">{settingsPath('appearance')}</strong>, no quadro de módulos, clique na estrela ao lado
          de cada um e depois em <strong className="text-foreground">Salvar</strong>. Eles saem dos grupos de origem e passam para o
          grupo <strong className="text-foreground">Favoritos</strong>, no topo do menu. Os atalhos Alt+N continuam os mesmos.
        </p>
      )
    },
    {
      id: 'modules-menu-groups',
      question: 'Onde foram parar as páginas do menu (Rotinas, Logs, APM)?',
      category: 'Configurações',
      tags: ['menu', 'menu lateral', 'grupos', 'observabilidade', 'rotinas', 'logs', 'apm', 'rastreio', 'onde fica', 'mudou de lugar', 'submenu', 'abrir grupo', 'fechar grupo', 'sumiu'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O menu lateral tem 5 grupos. Eles abrem e fecham como pastas: clique no nome do grupo para ver as páginas dele. O grupo
            da página em que você está abre sozinho, o de Favoritos já vem aberto e o que você abrir ou fechar fica salvo nesta
            máquina.
          </p>
          <ul className="list-disc pl-4 space-y-1">
            {NAV_THEME_GROUPS.map((group) => (
              <li key={group.id}>
                <strong className="text-foreground">{group.title}</strong>: {group.items.map((page) => page.label).join(', ')}.
              </li>
            ))}
          </ul>
          <p>
            Os nomes ficaram mais curtos, e os antigos (Catálogo de Rotinas, Karaf & OSGi, Deploy & Esteiras) continuam valendo na busca
            rápida (Ctrl+K). Os atalhos Alt+N não mudaram.
          </p>
        </div>
      )
    }
  ];
}
