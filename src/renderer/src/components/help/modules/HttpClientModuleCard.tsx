import React from 'react';
import { ModuleBullets, ModuleCardShell, type ModuleCardProps } from './ModuleCardShell';

const Code: React.FC<{ children: string }> = ({ children }) => <code className="font-mono text-primary">{children}</code>;

export const HttpClientModuleCard: React.FC<ModuleCardProps> = ({ onNavigate }) => (
  <ModuleCardShell page="http-client" onNavigate={onNavigate}>
    <ModuleBullets>
      <span>
        <strong>Importar do Postman:</strong> traz coleções inteiras (.json v2.1/v2.0), com pastas, rotas e corpos.
      </span>
      <span>
        <strong>Ambientes &amp; Variáveis:</strong> o seletor <em>Ambiente</em> e o botão <em>Variáveis</em> ficam no topo da tela e
        abrem a tabela com <Code>{'{{host}}'}</Code>, <Code>{'{{port}}'}</Code>, <Code>{'{{TOKEN}}'}</Code> e outras. Abaixo da URL, a
        linha <em>Envia para</em> mostra o endereço já resolvido e destaca as variáveis sem valor. <Code>{'{{$randomInt}}'}</Code> e{' '}
        <Code>{'{{$uuid}}'}</Code> são geradas a cada envio.
      </span>
      <span>
        <strong>Login WinThor:</strong> o botão <em>Obter token</em>, na janela de variáveis, entra com LOGIN e SENHA em{' '}
        <Code>/winthor/autenticacao/v1/login</Code> e guarda o token para as próximas chamadas.
      </span>
      <span>
        <strong>Editor Swagger:</strong> o botão <em>Editor Swagger</em>, no topo, abre o texto da especificação (Swagger 2.0 ou OpenAPI
        3, em JSON ou YAML) ao lado da documentação. <em>Abrir arquivo</em> e <em>Importar URL</em> trazem um documento;{' '}
        <em>Converter</em> troca entre JSON e YAML. Em cada operação, <em>Executar</em> envia pelo Hub e <em>Copiar cURL</em> leva a
        chamada para o terminal. O que é digitado em <em>Autorizar</em> não é gravado, e o <Code>{'{{TOKEN}}'}</Code> do ambiente só vai
        sozinho quando o servidor é <Code>{'{{host}}'}</Code>.
      </span>
      <span>
        <strong>Corpo e resposta:</strong> editor de JSON com cores e formatação automática.
      </span>
    </ModuleBullets>
  </ModuleCardShell>
);
