import React from 'react';
import type { FaqItem } from '../helpData';
import { requestSettingsTab } from '../../../utils/settingsDeepLink';

// Papel (Dev/QA), guia de instalação para QA (issue #15) e feedback (issue #16). Fora de helpData.tsx, que já passa do teto de linhas.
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
    },
    {
      id: 'feedback-send',
      question: 'Como dou feedback sobre o Hub Manager, e o que acontece com ele?',
      category: 'Segurança & Configurações',
      tags: ['feedback', 'depoimento', 'avaliação', 'nota', 'comentário', 'webhook', 'privacidade', 'nome'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Clique no ícone de balão no cabeçalho (<strong className="text-foreground">Enviar feedback</strong>), ou em{' '}
            <strong className="text-foreground">Configurações → Uso & privacidade → Feedback</strong>. Dê uma nota de 1 a 5, escolha a parte do Hub e escreva o
            comentário.
          </p>
          <ul className="list-disc pl-4 space-y-1">
            <li>
              <strong className="text-foreground">Fica nesta máquina.</strong> Nada sai sem você marcar. Se houver um webhook de feedback
              configurado (Teams, Slack, Discord ou outro, dos mesmos de Banco &amp; Backup), aparece &quot;Enviar também para o webhook&quot;,
              desmarcado por padrão.
            </li>
            <li>
              <strong className="text-foreground">Seu nome só vai com autorização.</strong> Marque &quot;Autorizo usar este comentário como
              depoimento, com meu nome&quot; e informe o nome. Sem isso, nenhum nome é guardado nem enviado, e só os comentários autorizados
              podem entrar em relatório consolidado.
            </li>
            <li>
              <strong className="text-foreground">Ver e apagar.</strong> Em <strong className="text-foreground">Meus envios</strong> você lê tudo o
              que já mandou e apaga um comentário ou todos. Apagar não recolhe o que já foi enviado a um webhook.
            </li>
            <li>
              <strong className="text-foreground">Pedido leve.</strong> Na tela de início o Hub pode perguntar como está sendo usar o app, só
              depois de bastante uso e no máximo uma vez a cada 14 dias. &quot;Agora não&quot; adia o próximo pedido, e ele nunca aparece por
              cima de uma tela em uso. Só pergunta com a contagem de uso ligada.
            </li>
          </ul>
          <p>Não cole senhas, tokens nem dados de clientes no comentário.</p>
        </div>
      )
    },
    {
      id: 'support-ticket',
      question: 'Como abro um chamado sobre o Hub Manager?',
      category: 'Segurança & Configurações',
      tags: ['chamado', 'suporte', 'erro', 'bug', 'dúvida', 'sugestão', 'ajuda', 'protocolo', 'google chat'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Clique no ícone de boia no cabeçalho (<strong className="text-foreground">Abrir chamado</strong>), escolha Erro, Dúvida ou
            Sugestão e conte o que aconteceu. A tela em que você está já vem escolhida.
          </p>
          <ul className="list-disc pl-4 space-y-1">
            <li>
              <strong className="text-foreground">Para onde vai.</strong> Para o Google Chat de quem mantém o Hub, com seu nome, o contato (se
              informado) e, se a opção ficar marcada, a versão do Hub e do sistema. Nenhum log ou configuração vai junto.
            </li>
            <li>
              <strong className="text-foreground">Resposta.</strong> Vem por fora do app, no contato que você informar. O Hub mostra um
              protocolo ao enviar, mas ainda não acompanha o andamento nem aceita anexos.
            </li>
            <li>
              <strong className="text-foreground">Não vejo o botão.</strong> Esta instalação não tem um canal de chamados configurado.
            </li>
          </ul>
          <p>Não cole senhas, tokens nem dados de clientes no chamado.</p>
        </div>
      )
    },
    {
      id: 'usage-report-send',
      question: 'Como envio minhas métricas de uso para a equipe, e o que vai nesse envio?',
      category: 'Segurança & Configurações',
      tags: ['métricas', 'metricas', 'enviar', 'portal', 'portal tech', 'api', 'json', 'pasta compartilhada', 'adoção', 'privacidade', 'vpn'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Em <strong className="text-foreground">Configurações → Uso & privacidade → Enviar métricas à equipe</strong> há dois caminhos, os dois desligados
            até você configurar. Eles levam <strong className="text-foreground">exatamente o mesmo relatório</strong>.
          </p>
          <ul className="list-disc pl-4 space-y-1">
            <li>
              <strong className="text-foreground">API do Portal Tech:</strong> informe a URL e a chave de API (guardada criptografada) e ligue. O
              Hub envia uma vez por dia e ao abrir. Se o Portal não responder (por exemplo, fora da VPN), ele guarda o que falta e tenta de novo
              com espera crescente; o status mostra o último envio, quantos dias estão pendentes e o último erro.
            </li>
            <li>
              <strong className="text-foreground">JSON:</strong> <strong className="text-foreground">Exportar JSON</strong> gera o arquivo{' '}
              <code className="font-mono text-primary">hub-usage-&lt;id&gt;-&lt;data&gt;.json</code> para você entregar a um admin importar no
              Portal. Em <strong className="text-foreground">Pasta compartilhada</strong> o app atualiza o próprio arquivo uma vez por dia
              (ex.: <code className="font-mono text-primary">\\servidor\hub-metricas</code>).
            </li>
          </ul>
          <p>
            <strong className="text-foreground">O que vai:</strong> contadores e durações dos últimos 30 dias por módulo e ação, os minutos
            economizados, as chamadas MCP por risco, a versão do app, seu papel (se escolheu) e o ID aleatório da instalação.{' '}
            <strong className="text-foreground">O que nunca vai:</strong> SQL, caminhos, schemas, prompts, respostas da IA, credenciais, nome ou
            e-mail. <strong className="text-foreground">Ver o que será enviado</strong> mostra o JSON exato antes de qualquer envio.
          </p>
          <p>Com a contagem de uso desligada, nada é enviado. Salve as configurações antes de usar Enviar agora ou Gravar agora.</p>
        </div>
      )
    }
  ];
}
