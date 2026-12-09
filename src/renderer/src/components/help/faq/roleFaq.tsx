import React from 'react';
import type { FaqItem } from '../helpData';
import { requestSettingsTab } from '../../../utils/settingsDeepLink';

// Papel (Dev/QA) e guia de instalação para QA (issue #15). Fora de helpData.tsx, que já passa do teto de linhas.
export function getRoleFaq(onNavigate?: (tab: string) => void): FaqItem[] {
  return [
    {
      id: 'role-dev-qa',
      question: 'O que muda quando escolho meu papel (Dev, QA ou ambos)?',
      category: 'Segurança & Configurações',
      tags: ['papel', 'perfil', 'dev', 'desenvolvedor', 'qa', 'qualidade', 'destaque', 'ordem', 'menu', 'métricas'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O papel só muda <strong className="text-foreground">destaque e ordem</strong>. Nenhum módulo é bloqueado ou escondido: quem
            é QA continua podendo abrir o Karaf, e quem é Dev continua podendo abrir o TAUT.
          </p>
          <ul className="list-disc pl-4 space-y-1">
            <li>
              <strong className="text-foreground">Desenvolvedor</strong>: destaca Ambiente Dev, Karaf, Banco de Dados e Git no menu.
            </li>
            <li>
              <strong className="text-foreground">QA</strong>: destaca Validador Regressivo, Test Runners e TAUT, sobe o grupo
              Qualidade para o topo do menu e sugere a Qualidade nos atalhos da tela de início.
            </li>
            <li>
              <strong className="text-foreground">Ambos</strong>: nada é destacado nem reordenado.
            </li>
          </ul>
          <p>
            O Hub pergunta o papel uma única vez, no primeiro uso (quem já usava o app recebe a pergunta uma vez também). Para trocar,
            abra <strong className="text-foreground">Configurações → Aparência → Seu papel</strong> e salve. O papel também aparece no
            resumo de uso, para separar Dev e QA; ele é só a escolha, sem nome, e-mail ou login.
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
              Abrir Configurações → Aparência
            </button>
          )}
        </div>
      )
    },
    {
      id: 'qa-install-guide',
      question: 'Sou QA e vou instalar o Hub Manager: por onde começo?',
      category: 'Instalação & Pré-requisitos',
      tags: ['qa', 'instalar', 'instalação', 'download', 'pré-requisitos', 'primeira configuração', 'taut', 'regressivo', 'oracle'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <ol className="list-decimal pl-4 space-y-1">
            <li>
              <strong className="text-foreground">Download:</strong> pegue o <code className="font-mono text-primary">Hub Manager Setup &lt;versão&gt;.exe</code>{' '}
              na pasta do release mais recente e execute (a versão portátil também serve). Windows 10 ou 11, 64-bit.
            </li>
            <li>
              <strong className="text-foreground">Pré-requisitos, só conforme o que for usar:</strong> o app abre sem nada instalado.
              Oracle 12c ou superior conecta direto; Oracle 11g ou anterior pede o Oracle Instant Client 64-bit. O TAUT precisa do
              projeto de testes na máquina, e o Test Runners das ferramentas de cada suíte.
            </li>
            <li>
              <strong className="text-foreground">Primeira abertura:</strong> escolha <strong className="text-foreground">QA</strong> na
              pergunta do papel e siga o onboarding.
            </li>
            <li>
              <strong className="text-foreground">Primeira configuração:</strong> em Configurações, cadastre a conexão Oracle da
              homologação (usada pelo Validador Regressivo) e, em <strong className="text-foreground">Qualidade</strong>, o projeto
              TAUT e o que mais os Test Runners precisarem. A checklist de Configurações mostra o que ainda falta.
            </li>
            <li>
              <strong className="text-foreground">Conheça as telas:</strong> o ✨ no topo de Regressivo, Runners e TAUT reabre o tour de
              cada uma.
            </li>
          </ol>
          <p>Os mesmos passos estão no README, na seção de instalação.</p>
        </div>
      )
    }
  ];
}
