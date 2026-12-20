import React from 'react';
import type { FaqItem } from '../helpData';

export function getTokensFaq(): FaqItem[] {
  return [
    {
      id: 'shared-tokens',
      question: 'Onde cadastro o token do Jira, Confluence ou Zephyr? Preciso repetir em cada módulo?',
      category: 'Segurança & Configurações',
      tags: ['jira', 'confluence', 'zephyr', 'token', 'pat', 'api', 'credencial', 'cadastro único', 'e-mail', 'cypress', 'integrações'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Não. Cadastre uma vez em <strong className="text-foreground">Configurações › Integrações &amp; Tokens</strong>: URL base, e-mail (só no Confluence Cloud) e token.
            A tela de início, <strong className="text-foreground">Evidências</strong> (publicar no Jira), as tarefas do <strong className="text-foreground">Git</strong>, a
            indexação de <strong className="text-foreground">Docs</strong> e as fontes de <strong className="text-foreground">Qualidade</strong> leem dali.
          </p>
          <ul className="list-disc pl-4 space-y-1">
            <li>O Jira sempre autentica com Bearer e o token (PAT do Data Center); o e-mail não entra nessa autenticação. Só o Confluence Cloud usa Basic, quando há e-mail.</li>
            <li>Uma fonte de Docs ou de Qualidade pode deixar o token em branco para usar o cadastro único; se tiver token próprio, ele vence.</li>
            <li>
              <strong className="text-foreground">Cypress:</strong> o botão <strong className="text-foreground">Sincronizar .env com Oracle Ativo</strong> (projeto TAUT/Cypress) também grava URL e token do Jira/Zephyr nas variáveis que o projeto já tem no <code className="font-mono text-primary">.env</code> (<code className="font-mono text-primary">JIRA_BASE_URL</code>, <code className="font-mono text-primary">JIRA_TOKEN</code>, <code className="font-mono text-primary">ZEPHYR_API_TOKEN</code> e similares); não cria variáveis novas.
            </li>
            <li>O token fica criptografado no disco e nunca volta para a tela; deixar o campo em branco ao editar mantém o atual. Se mudar a URL, é preciso digitar o token de novo.</li>
            <li>O PAT do Azure DevOps tem cartão próprio, <strong className="text-foreground">Token de acesso ao Azure DevOps</strong>, no topo da aba <strong className="text-foreground">Git &amp; Azure DevOps</strong> das Configurações.</li>
          </ul>
        </div>
      )
    }
  ];
}
