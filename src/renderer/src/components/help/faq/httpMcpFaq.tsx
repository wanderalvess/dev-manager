import React from 'react';
import type { FaqItem } from '../helpData';

const code = (text: string) => <code className="font-mono text-primary">{text}</code>;

export function getHttpMcpFaq(): FaqItem[] {
  return [
    {
      id: 'http-mcp-settings-auth',
      question: 'Como faço chamadas HTTP pelo MCP usando as credenciais WTA salvas?',
      category: 'Desenvolvimento & Entrega',
      tags: ['mcp', 'http', 'api studio', 'rest', 'winthor', 'wta', 'autenticação', 'credenciais', 'token'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Ao chamar a tool MCP {code('http_send_request')}, passe {code('authMode: "settings-wta"')}. O Hub usa o login e a senha
            WTA das Configurações para obter um token ou usa o token WTA salvo, e monta a URL de login a partir da URL WTA
            configurada.
          </p>
          <p>
            A senha e o token não precisam ser enviados pelo assistente. O resultado mascara o token e os cabeçalhos de
            autenticação; se não conseguir autenticar, a chamada à API de destino não é feita.
          </p>
          <p>
            Sem {code('authMode')}, continuam valendo as chamadas anônimas ou com token manual. Para confrontar a resposta
            com regras esperadas e guardar um relatório no histórico, use {code('qa_run_api_scenario')}.
          </p>
        </div>
      )
    }
  ];
}
