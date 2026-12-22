import React from 'react';
import { ZEPHYR_PUBLISH_QUESTION } from '../../../utils/helpQuestions';
import type { FaqItem } from '../helpData';

const code = (text: string) => <code className="font-mono text-primary">{text}</code>;
const strong = (text: string) => <strong className="text-foreground">{text}</strong>;

export function getZephyrPublishFaq(): FaqItem[] {
  return [
    {
      id: 'zephyr-publish-cases-cycle',
      question: ZEPHYR_PUBLISH_QUESTION,
      category: 'Qualidade & Homologação',
      tags: ['zephyr', 'mcp', 'casos de teste', 'ciclo', 'criar', 'publicar', 'ia', 'copilot', 'autorização', 'jira'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Pré-requisito: o servidor MCP do Zephyr cadastrado em {strong('Configurações › Integrações & Tokens')} (importe o mesmo {code('mcp.json')} do
            VS Code). Disponível só no app desktop.
          </p>
          <ol className="list-decimal pl-4 space-y-1.5">
            <li>
              Em {strong('Jira & Zephyr → Publicar no Zephyr')}, informe a issue (ex.: {code('WIN-1234')}) e clique em {strong('Carregar projeto')}. O Hub
              traz as pastas, as prioridades e os campos que o projeto exige.
            </li>
            <li>
              Escreva os casos e os passos. {strong('Sugerir casos com IA')} é opcional: envia o texto da issue ao Copilot CLI e só preenche o
              rascunho. Revise antes de publicar.
            </li>
            <li>Preencha a pasta e os campos obrigatórios e clique em {strong('Publicar')}. Os casos ficam vinculados à issue.</li>
            <li>
              O servidor mostra o que vai criar e pede sua autorização. Leia, escolha {strong('Sim, li e autorizo')} e confirme. Sem isso, nada é
              gravado. O pedido expira em alguns minutos.
            </li>
            <li>Os casos criados entram em {strong('Criar o ciclo')}, que também aceita chaves que já existem (ex.: {code('WIN-T10')}).</li>
          </ol>
          <p>
            {strong('Pasta do projeto:')} o servidor guarda os campos e os valores padrão em {code('.zephyr/<PROJETO>.json')}, sem credenciais. Escolha a
            pasta do seu projeto para usar o arquivo que já está lá; sem escolha, o Hub usa uma pasta própria.
          </p>
          <p>
            {strong('Não funcionou?')} {code('Token do Zephyr inválido ou expirado')}: gere outro token no Jira e rode de novo o {code('setup.ps1')} do
            servidor MCP. A credencial dele é separada da do Hub. Se um caso falhar, ele continua na tela com o motivo, e os criados saem da lista. Se a conexão cair no envio, confira
            no Zephyr se algo foi criado antes de repetir.
          </p>
          <p>
            O passo a passo completo está em {strong('Guias passo a passo › Casos e ciclos no Zephyr')}, aqui na Ajuda.
          </p>
        </div>
      )
    }
  ];
}
