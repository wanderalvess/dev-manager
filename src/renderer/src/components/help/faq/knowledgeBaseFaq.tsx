import React from 'react';
import { settingsPath } from '../../../utils/settingsPath';
import type { FaqItem } from '../helpData';

const CATEGORY = 'IA & Documentação';
const BODY = 'space-y-2 text-xs leading-relaxed text-muted-foreground';
const STRONG = 'text-foreground';
const CODE = 'font-mono text-primary font-bold';

const B: React.FC<{ children: React.ReactNode }> = ({ children }) => <strong className={STRONG}>{children}</strong>;
const C: React.FC<{ children: React.ReactNode }> = ({ children }) => <code className={CODE}>{children}</code>;

/** Ajuda da Base de Conhecimento compartilhada (APIs Java + TDN): o que é, como ligar e como usar cada parte. */
export function getKnowledgeBaseFaq(): FaqItem[] {
  return [
    {
      id: 'docs-tdn-issue',
      question: 'Como escrevo a documentação do TDN a partir de uma issue?',
      category: CATEGORY,
      tags: ['tdn', 'documentacao', 'jira', 'issue', 'titulo', 'solucao', 'rotulos', 'ia'],
      answer: (
        <div className={BODY}>
          <p>
            Em <B>Documentação → Escrever → A partir de uma issue</B>, informe a chave da issue. Ou, em <B>Testar pela issue</B>, clique em{' '}
            <B>Gerar documentação TDN</B>. O Hub lê a issue no Jira e monta quatro blocos: título, situação/requisito, solução e rótulos.
          </p>
          <p>
            O título segue o padrão <C>Ticket - Issue - DT - Rotina - Descrição</C>; ticket e rotina só entram quando a issue os informa (a rotina vem
            do campo Repositório). Os outros blocos são escritos pela IA ligada no Hub, só com o texto da issue.
          </p>
          <p>
            Revise, corrija e copie cada bloco. O Hub <B>não publica no TDN</B>. Sem IA configurada, o título sai pronto e você escreve o resto.
          </p>
        </div>
      )
    },
    {
      id: 'kb-shared-base',
      question: 'O que é a Base de Conhecimento compartilhada e onde eu a uso?',
      category: CATEGORY,
      tags: ['base de conhecimento', 'agile space', 'tdn', 'api java', 'chat', 'divergencias', 'mcp', 'kb', 'onde'],
      answer: (
        <div className={BODY}>
          <p>
            É um só lugar com a documentação das <B>APIs Java</B> (mapeada a partir do código), as páginas do <B>TDN</B>, prompts e skills. Ela fica no
            servidor do Agile Space; o Hub é quem consulta. Você usa de três jeitos:
          </p>
          <ul className="list-disc pl-4 space-y-1.5">
            <li>
              <B>Chat no Hub</B>: <B>Documentação → Perguntar</B>, com <B>Base compartilhada</B> escolhida. Você pergunta e a resposta cita as fontes{' '}
              <C>[n]</C>.
            </li>
            <li>
              <B>Divergências</B>: <B>Documentação → Código × TDN → Divergências</B>. Mostra onde o código e o TDN falam de coisas diferentes.
            </li>
            <li>
              <B>Seu assistente de IA (Copilot, Claude Code...)</B>: pelas tools MCP <C>kb_search</C>, <C>kb_ask_context</C> e{' '}
              <C>kb_list_divergences</C>.
            </li>
          </ul>
          <p>Para ligar, siga &quot;Como conecto o Hub à Base de Conhecimento e importo os documentos?&quot;.</p>
        </div>
      )
    },
    {
      id: 'kb-connect',
      question: 'Como conecto o Hub à Base de Conhecimento e importo os documentos?',
      category: CATEGORY,
      tags: ['conectar', 'url', 'chave de api', 'importar', 'prompt-hub', 'configurar', 'kb', 'salvar', 'knowledge_read'],
      answer: (
        <div className={BODY}>
          <p>
            Em <B>{settingsPath('ai', 'Base de Conhecimento (Agile Space)')}</B>:
          </p>
          <ol className="list-decimal pl-4 space-y-1.5">
            <li>
              Marque <B>Usar a Base de Conhecimento</B> e preencha a <B>URL do servidor</B> e a <B>Chave de API</B>. Para só consultar, a chave
              precisa do escopo <C>KNOWLEDGE_READ</C>; para importar, também <C>KNOWLEDGE_WRITE</C>. Quem cria a chave é um administrador do Agile Space.
            </li>
            <li>Clique em <B>Salvar alterações</B> na barra do rodapé. Os botões usam o que está <em>salvo</em>, não o que está digitado.</li>
            <li>
              <B>Testar conexão</B> confere a URL e a chave. Se a chave for recusada, confira os escopos; se você trocar a URL, digite a chave de novo.
            </li>
          </ol>
          <p>
            <B>Importar</B> (só quem alimenta a base): informe a pasta onde o repositório <B>prompt-hub</B> está clonado e clique em{' '}
            <B>Importar prompt-hub</B>. O servidor só grava o que mudou, então repetir é seguro. Isso envia a documentação de código e do TDN para o
            servidor configurado: confirme que o destino está autorizado para esse conteúdo.
          </p>
          <p>
            Quem só consulta <B>não precisa importar nem da pasta do prompt-hub</B>.
          </p>
        </div>
      )
    },
    {
      id: 'kb-chat-engine',
      question: 'O chat precisa de uma chave de IA? Posso usar o GitHub Copilot?',
      category: CATEGORY,
      tags: ['copilot', 'copilot cli', 'chat', 'motor de ia', 'sem chave', 'login', 'npm', 'github copilot', 'gemini'],
      answer: (
        <div className={BODY}>
          <p>
            Quem escreve a resposta é o <B>motor de IA</B>. Em <B>{settingsPath('ai', 'Base de Conhecimento')} › Quem escreve a resposta do chat</B>{' '}
            escolha um:
          </p>
          <ul className="list-disc pl-4 space-y-1.5">
            <li>
              <B>GitHub Copilot CLI</B>: usa a sua licença do Copilot, <B>sem chave de API</B>. É a opção para quem só tem o Copilot.
            </li>
            <li>
              <B>Motor de IA configurado no Hub</B>: usa um provedor com chave própria (Gemini, OpenAI, Ollama...), cadastrado em IA &amp; LLM.
            </li>
          </ul>
          <p>
            <B>Para usar o Copilot</B>, faça uma vez no terminal:
          </p>
          <ol className="list-decimal pl-4 space-y-1">
            <li>
              <C>npm install -g @github/copilot</C>
            </li>
            <li>
              <C>copilot login</C> (abre o navegador para entrar com a conta do GitHub que tem o Copilot)
            </li>
            <li>No Hub, escolha <B>GitHub Copilot CLI</B>, clique em <B>Testar Copilot CLI</B> (deve responder &quot;OK&quot;) e em <B>Salvar alterações</B>.</li>
          </ol>
          <p>
            Se o teste disser que o Copilot não foi encontrado, cole no campo <B>Caminho do Copilot CLI</B> o endereço do executável, normalmente{' '}
            <C>C:\Users\SEU_USUARIO\AppData\Roaming\npm\copilot.cmd</C>. O campo <B>Modelo</B> é opcional.
          </p>
          <p>
            <B>Segurança e privacidade:</B> o Copilot só escreve texto. As ferramentas dele (terminal, arquivos, web) ficam desligadas, ele não faz
            perguntas e o Hub não guarda nenhuma credencial do Copilot. Os <B>trechos da base são enviados</B> ao Copilot para ele escrever a resposta.
          </p>
        </div>
      )
    },
    {
      id: 'kb-chat-use',
      question: 'Como pergunto bem no chat da Base de Conhecimento e como leio a resposta?',
      category: CATEGORY,
      tags: ['chat', 'perguntar', 'fontes', 'citacoes', 'rota', 'embeddings', 'gerar embeddings', 'filtro', 'busca'],
      answer: (
        <div className={BODY}>
          <p>
            Abra <B>Documentação → Perguntar</B> e escreva a pergunta; <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono text-2xs text-foreground font-bold">Enter</kbd>{' '}
            envia e <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono text-2xs text-foreground font-bold">Shift+Enter</kbd> quebra a linha.
          </p>
          <ul className="list-disc pl-4 space-y-1.5">
            <li>
              <B>Cite a rota</B> (por exemplo <C>PUT /embalagem/salvar</C>) ou o nome da API: é o que mais ajuda a busca a achar o documento certo.
            </li>
            <li>
              Em <B>Procurar em</B>, no alto, escolha <B>Meus documentos</B> ou <B>Base compartilhada</B>. Na base, dá para restringir a <B>Só código</B> ou <B>Só TDN</B>. O Hub lembra a sua escolha.
            </li>
            <li>
              A resposta cita as fontes <C>[1]</C>, <C>[2]</C>... Abaixo dela estão os documentos, com módulo, origem e um link <B>abrir</B> para a página do TDN.
            </li>
            <li>
              Quando o aviso <B>&quot;combina código e TDN&quot;</B> aparecer, confira se os dois dizem o mesmo: se divergirem, a resposta mostra as duas versões.
            </li>
            <li>
              Se a base não tiver o assunto, a resposta diz que <B>não encontrou</B> em vez de inventar. Se não houver motor de IA, o chat mostra só os
              trechos encontrados.
            </li>
            <li>
              A conversa mantém as últimas mensagens, mas a <B>busca usa só a última pergunta</B>: em perguntas de acompanhamento, repita o nome da rota.
            </li>
          </ul>
          <p>
            <B>Resultados fracos?</B> Em {settingsPath('ai', 'Base de Conhecimento')}, clique em <B>Gerar embeddings</B>. Na primeira vez o Hub pergunta e
            baixa um modelo de cerca de 135 MB do huggingface.co; depois roda offline, e a busca passa a entender sinônimos (&quot;gravar&quot; e
            &quot;salvar&quot;). Clique de novo depois que novos documentos forem importados.
          </p>
        </div>
      )
    },
    {
      id: 'kb-divergences',
      question: 'Como leio a tela de Divergências código × TDN?',
      category: CATEGORY,
      tags: ['divergencias', 'codigo', 'tdn', 'comparar', 'similaridade', 'diverge', 'revisar', 'alinhado', 'detailedmessage', 'related'],
      answer: (
        <div className={BODY}>
          <p>
            Em <B>Documentação → Código × TDN → Divergências</B> cada linha é um documento de código ligado a uma página do TDN. Os pares aparecem do
            mais divergente ao mais alinhado, e dá para filtrar por status.
          </p>
          <ul className="list-disc pl-4 space-y-1.5">
            <li>
              <B>Diverge / Revisar / Alinhado</B> e a porcentagem são só um <B>guia</B>: a comparação é pelos nomes de rotas, campos e tabelas, não pelo
              sentido do texto. Um <B>&quot;Diverge&quot;</B> pode ser uma página do TDN grande demais para um único documento de código.
            </li>
            <li>
              <B>Só no código</B>: itens que o TDN não menciona. <B>Só no TDN</B>: itens que o código documentado não tem. As <B>rotas</B> vêm em destaque:
              se o TDN cita um caminho que o código não tem (ou o contrário), um dos dois pode estar desatualizado.
            </li>
            <li>
              <B>Campos padrão de resposta (informativo)</B>: campos de envelope, paginação e erro, como <C>detailedmessage</C> ou <C>hasnext</C>. Não entram
              na nota, mas ficam sempre à vista: se o TDN documenta um campo de erro que o código não devolve, você vê aqui.
            </li>
            <li>
              Abra <B>Em comum</B> para ver o que casou e <B>Abrir a página do TDN</B> para conferir a fonte. No fim da lista, os documentos de código
              <B> sem página do TDN ligada</B> (nada a comparar).
            </li>
          </ul>
          <p>
            Para ligar um documento de código a uma página do TDN, use a aba <B>Ligar páginas</B> e clique em <B>Importar agora</B>.
            Confira sempre os itens apontados antes de concluir que algo está errado.
          </p>
        </div>
      )
    },
    {
      id: 'kb-mcp-assistant',
      question: 'Como uso a Base de Conhecimento pelo meu assistente de IA (Copilot no VS Code, Claude Code)?',
      category: CATEGORY,
      tags: ['mcp', 'kb_search', 'kb_ask_context', 'kb_list_divergences', 'kb_sync_embeddings', 'copilot', 'assistente', 'agent'],
      answer: (
        <div className={BODY}>
          <p>
            O servidor MCP do Hub expõe a base como tools. Depois de conectar o MCP (veja &quot;Como configurar e conectar o servidor MCP no Visual Studio
            Code&quot;) e de configurar a base como em &quot;Como conecto o Hub...&quot;, peça em linguagem natural:
          </p>
          <ul className="list-disc pl-4 space-y-1.5">
            <li>
              <C>kb_search</C>: busca trechos, com filtro por tipo, origem (<C>code</C> ou <C>tdn</C>) e módulo.
            </li>
            <li>
              <C>kb_ask_context</C>: devolve as fontes numeradas e um prompt pronto; a IA que você usa escreve a resposta citando <C>[n]</C>.
            </li>
            <li>
              <C>kb_list_divergences</C>: lista os pares código × TDN do mais divergente ao mais alinhado.
            </li>
            <li>
              <C>kb_sync_embeddings</C>: calcula os vetores pendentes (o modelo precisa já estar baixado: use <B>Gerar embeddings</B> no Hub).
            </li>
            <li>
              <C>kb_import_folder</C>: envia a pasta do prompt-hub para a base. Ela publica conteúdo em um servidor externo, então o assistente pede
              confirmação.
            </li>
          </ul>
          <p>
            Exemplo: <em>&quot;Pergunte à base de conhecimento quais validações o PUT /embalagem/salvar faz e se o TDN diz o mesmo.&quot;</em>
          </p>
        </div>
      )
    },
    {
      id: 'kb-troubleshooting',
      question: 'O chat ou a Base de Conhecimento deu erro. O que eu faço?',
      category: CATEGORY,
      tags: ['erro', 'problema', '401', '403', 'chave recusada', 'desativada', 'copilot nao encontrado', 'login', 'vazio', 'nao encontrei', 'timeout'],
      answer: (
        <div className={BODY}>
          <ul className="list-disc pl-4 space-y-1.5">
            <li>
              <B>&quot;A Base de Conhecimento está desativada&quot;</B>: marque <B>Usar a Base de Conhecimento</B> e clique em <B>Salvar alterações</B>.
            </li>
            <li>
              <B>&quot;Chave de API recusada&quot; (401/403)</B>: a chave está errada, foi revogada ou não tem o escopo <C>KNOWLEDGE_READ</C> (e{' '}
              <C>KNOWLEDGE_WRITE</C> para importar). Peça uma nova a um administrador do Agile Space.
            </li>
            <li>
              <B>&quot;Não consegui falar com a Base de Conhecimento&quot;</B>: o servidor está fora do ar ou a URL está errada. Confira o endereço e a rede
              (VPN).
            </li>
            <li>
              <B>&quot;Copilot CLI não encontrado&quot;</B>: instale com <C>npm install -g @github/copilot</C> ou informe o caminho do <C>copilot.cmd</C> nas
              configurações.
            </li>
            <li>
              <B>&quot;O Copilot CLI não está autenticado&quot;</B>: rode <C>copilot login</C> no terminal.
            </li>
            <li>
              <B>&quot;O Copilot CLI não respondeu&quot; / respondeu vazio</B>: tente de novo; se persistir, rode <C>copilot</C> no terminal para ver se ele
              mesmo está funcionando.
            </li>
            <li>
              <B>&quot;Não encontrei isso na Base de Conhecimento&quot;</B>: use outras palavras, o nome da rota, ou tire o filtro de origem. O assunto pode
              não estar documentado.
            </li>
            <li>
              <B>Resposta ruim para uma pergunta que deveria existir</B>: cite a rota e use <B>Gerar embeddings</B> para melhorar a busca.
            </li>
          </ul>
        </div>
      )
    }
  ];
}
