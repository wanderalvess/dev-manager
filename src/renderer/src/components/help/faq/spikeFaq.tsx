import React from 'react';
import { settingsPath } from '../../../utils/settingsPath';
import type { FaqItem } from '../helpData';

const strong = (text: string) => <strong className="text-foreground">{text}</strong>;

export function getSpikeFaq(): FaqItem[] {
  return [
    {
      id: 'spike-document',
      question: 'Como gero o documento de um Spike?',
      category: 'Qualidade & Homologação',
      tags: ['spike', 'estudo', 'documento', 'pdf', 'conclusão', 'veredito', 'achado', 'po', 'sme', 'evidência', 'jira', 'publicar', 'anexo'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <ol className="list-decimal pl-4 space-y-1.5">
            <li>
              Em {strong('Evidências → Spikes')}, informe a issue e clique em {strong('Criar Spike')}. O título, a descrição e as horas vêm do Jira, e
              uma sessão de evidência é criada junto.
            </li>
            <li>
              Capture as provas em {strong('Abrir sessão')} (prints, chamadas de API, consultas), como em qualquer evidência. De volta ao Spike,
              marque quais entram no documento.
            </li>
            <li>
              Preencha as seções. Em {strong('Respostas e achados')}, cada achado leva o que foi encontrado, o impacto, a recomendação, quem decide
              e o quanto está provado. Achado comprovado precisa de uma evidência ligada.
            </li>
            <li>
              No {strong('Resumo da conclusão')}, escolha o veredito e escreva a conclusão em uma frase. Se a issue listou dúvidas, cadastre cada
              uma com a situação. {strong('Propor resumo pelas conclusões')} preenche o que estiver vazio a partir dos achados.
            </li>
            <li>
              {strong('Gerar documento')} cria o PDF ou o HTML na pasta da sessão. O resumo sai logo depois da capa, antes das análises. Com
              pendências, o documento sai marcado como rascunho.
            </li>
            <li>
              {strong('Publicar no Jira')} mostra a prévia antes de enviar: o PDF e os anexos marcados vão para a issue, e você escolhe o
              comentário (resumo inteiro, só o veredito ou nenhum) e pode editar o texto. Com seção obrigatória vazia, a publicação é barrada e
              a prévia diz o que falta.
            </li>
          </ol>
          <p>
            {strong('Pelo assistente (MCP):')} peça "monte o documento do Spike" com a chave da issue e diga onde estão as auditorias. Ele monta o
            rascunho com o roteiro {strong('documento_spike')}; você revisa aqui, gera o PDF e publica.
          </p>
          <p>
            O logo da capa e o texto do rodapé ficam em {strong(settingsPath('quality', 'Documento de Spike'))}, só nesta máquina. Apagar o
            Spike não apaga a sessão de evidência; apagar a sessão apaga o Spike junto.
          </p>
        </div>
      )
    }
  ];
}
