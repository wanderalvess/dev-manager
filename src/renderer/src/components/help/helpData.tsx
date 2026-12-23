import React from 'react';
import {
  BookOpen,
  Settings,
  Download,
  ExternalLink,
  Check,
  Copy,
  RotateCcw,
  Activity
} from 'lucide-react';
import { getModulesFaq } from './faq/modulesFaq';
import { getRoleFaq } from './faq/roleFaq';
import { getTabsFaq } from './faq/tabsFaq';
import { getLogsFaq } from './faq/logsFaq';
import { getKnowledgeBaseFaq } from './faq/knowledgeBaseFaq';
import { getRoutineDependenciesFaq } from './faq/routineDependenciesFaq';
import { getIntegrationTraceFaq } from './faq/integrationTraceFaq';
import { getAuthLockoutFaq } from './faq/authLockoutFaq';
import { getApiScenarioFaq } from './faq/apiScenarioFaq';
import { getScenarioEvidenceFaq } from './faq/scenarioEvidenceFaq';
import { getZephyrEvidenceFaq } from './faq/zephyrEvidenceFaq';
import { getZephyrPublishFaq } from './faq/zephyrPublishFaq';
import { getIssueRunFaq } from './faq/issueRunFaq';
import { getTestCompleteFaq } from './faq/testCompleteFaq';
import { getHttpMcpFaq } from './faq/httpMcpFaq';
import { getRemoteControlFaq } from './faq/remoteControlFaq';
import { getDeployCancellationFaq } from './faq/deployCancellationFaq';
import { getUpdateFaq } from './faq/updateFaq';
import { getTokensFaq } from './faq/tokensFaq';
import { getStartScreenFaq } from './faq/startScreenFaq';
import { getInfrVersionFaq } from './faq/infrVersionFaq';
import { McpSafetyNote } from './modules/McpSafetyNote';
import { MCP_TOOL_COUNT } from '../../../../shared/mcpCatalog';
import { BUNDLED_APP_VERSION } from '../../utils/bundledVersion';

export type { HelpCategory } from './helpSections';

// O Setup já instala o MCP em <pasta do app>\resources\mcp (caminho padrão do instalador por usuário). Prompt de Comando: %LOCALAPPDATA% expande no cmd.
export const MCP_ADD_COMMAND = 'claude mcp add dev-manager --scope user -- cmd /c "%LOCALAPPDATA%\\Programs\\Hub Manager\\resources\\mcp\\dev-manager-mcp.cmd"';

// Mesmos links do LEIA-ME.txt gerado no release (scripts/release-templates/LEIA-ME.txt) e do README.
export const OPTIONAL_DOWNLOADS = {
  ragModel: 'https://storage.googleapis.com/qdrant-fastembed/sentence-transformers-all-MiniLM-L6-v2.tar.gz',
  oracleInstantClient: 'https://www.oracle.com/database/technologies/instant-client/winx64-64-downloads.html',
  vcRedist: 'https://aka.ms/vs/17/release/vc_redist.x64.exe',
  ollama: 'https://ollama.com/download'
};

export interface FaqItem {
  id: string;
  question: string;
  category: string;
  answer: React.ReactNode;
  tags: string[];
}

export interface GetFaqListOptions {
  debugPort: number;
  webPort: number;
  sshPort: number;
  portalWebUrl: string;
  consoleUrl: string;
  onNavigate?: (tab: string) => void;
  copyToClipboard: (text: string, key?: string) => void;
  copiedItem: string | null;
  handleOpenLink: (url: string) => void;
  handleOpenMcpDocs: () => void;
  appInfo?: { appVersion?: string } | null;
}

export function getFaqList({
  debugPort,
  webPort,
  sshPort,
  onNavigate,
  copyToClipboard,
  copiedItem,
  handleOpenLink,
  handleOpenMcpDocs,
  appInfo
}: GetFaqListOptions): FaqItem[] {
  return [
    {
      id: 'admin-privileges',
      question: 'Por que o status indica "Sem Elevação" ou não consigo parar/iniciar serviços do Windows?',
      category: 'Ambiente & Windows',
      tags: ['uac', 'administrador', 'serviços', 'permissão', 'net start', 'net stop'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O Windows exige permissões de <strong className="text-foreground">Administrador</strong> para gerenciar e interromper serviços do sistema e processos em segundo plano.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-1.5 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Como resolver:</span>
            <ul className="list-disc pl-4 space-y-1">
              <li>Feche o Hub Manager.</li>
              <li>Clique com o botão direito no atalho ou executável do programa.</li>
              <li>Selecione <strong className="text-foreground">"Executar como Administrador"</strong>.</li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'llm-lynn-setup',
      question: 'Como configurar a LYNN, a IA da TOTVS, no Assistente IA?',
      category: 'Ambiente & Windows',
      tags: ['lynn', 'totvs', 'ia', 'llm', 'proxy', 'assistente', 'chave'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O Hub usa o Proxy da LYNN, que segue o formato da OpenAI. A busca nos dados continua no Hub; a LYNN só recebe a pergunta e os trechos escolhidos e gera a resposta.
          </p>
          <ol className="list-decimal pl-4 space-y-1">
            <li>Em <strong>Configurações → IA</strong>, clique no preset <strong>LYNN (TOTVS)</strong>. Ele preenche a URL <code className="font-mono text-foreground">https://proxy.lynn.totvs.ai</code> (sem <code className="font-mono">/v1</code>) e o modelo <code className="font-mono">gpt-4o-mini</code>.</li>
            <li>Cole a chave do Proxy, gerada em <em>Chaves de Acesso</em> na LYNN. Ela fica criptografada no computador e nunca vai para o repositório.</li>
            <li>Confira em <em>Chaves de Modelos</em> quais modelos de chat a sua chave libera e troque o modelo, se preciso.</li>
            <li>Clique em <strong>Testar conexão</strong>. Erro 401/403 indica chave ou modelo não liberado; 400, nome de modelo errado; erro de certificado, veja a pergunta sobre certificado TLS.</li>
          </ol>
        </div>
      )
    },
    {
      id: 'llm-corporate-ca',
      question: 'O "Testar conexão" da IA (LYNN, OpenAI) acusa certificado TLS não confiável ou falha ao conectar. O que fazer?',
      category: 'Ambiente & Windows',
      tags: ['proxy', 'certificado', 'tls', 'ssl', 'lynn', 'ca', 'NODE_EXTRA_CA_CERTS', 'llm'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Redes com inspeção SSL trocam o certificado dos sites pelo da empresa. O Hub já confia nos certificados raiz instalados no Windows; se a CA da empresa não estiver lá, aponte o arquivo dela antes de abrir o Hub.
          </p>
          <ul className="list-disc pl-4 space-y-1">
            <li>Defina a variável de ambiente <code className="font-mono text-foreground">NODE_EXTRA_CA_CERTS</code> com o caminho do <code className="font-mono">.pem</code>/<code className="font-mono">.crt</code> da CA e reinicie o Hub.</li>
            <li>Para o Proxy da LYNN, use a URL <code className="font-mono text-foreground">https://proxy.lynn.totvs.ai</code> (sem <code className="font-mono">/v1</code>) no provedor OpenAI. Erro 401/403 depois disso indica chave ou modelo não habilitado.</li>
          </ul>
        </div>
      )
    },
    {
      id: 'intellij-debug',
      question: `Como conectar a depuração remota do IntelliJ IDEA ao Servidor Debug (Porta ${debugPort})?`,
      category: 'Debug & IDE',
      tags: ['intellij', 'debug', String(debugPort), 'jvm', 'remote', 'breakpoints'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O script de inicialização do servidor ativa automaticamente o modo de depuração remota Java na porta <strong className="text-foreground font-mono">:{debugPort}</strong> via JDWP (<code className="font-mono text-primary font-semibold">transport=dt_socket,server=y,suspend=n,address={debugPort}</code>).
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Passo a passo no IntelliJ IDEA:</span>
            <ol className="list-decimal pl-4 space-y-1.5">
              <li>No IntelliJ, vá no menu superior em <strong className="text-foreground">Run &gt; Edit Configurations...</strong></li>
              <li>Clique no botão <strong className="text-foreground">+</strong> e adicione uma configuração do tipo <strong className="text-foreground">Remote JVM Debug</strong>.</li>
              <li>Defina o Host como <code className="font-mono text-primary font-semibold">localhost</code> e a Porta como <code className="font-mono text-primary font-semibold">{debugPort}</code>.</li>
              <li>Clique em <strong className="text-foreground">Apply</strong> e inicie o Debug (<kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono text-2xs text-foreground font-bold shadow-2xs">Shift+F9</kbd>). Seus breakpoints nos bundles Maven serão acionados instantaneamente!</li>
            </ol>
          </div>
        </div>
      )
    },
    {
      id: 'karaf-client-bat',
      question: 'A aba Deploy informa que o executável client.bat não foi localizado. O que fazer?',
      category: 'Karaf OSGi',
      tags: ['karaf', 'client.bat', 'deploy', 'caminho', 'diretório'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Isso ocorre quando a pasta raiz do Apache Karaf nas <strong className="text-foreground">Configurações</strong> não corresponde ao diretório onde o Karaf está instalado no seu computador.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Solução:</span>
            <p>
              Verifique se o arquivo <code className="font-mono text-primary font-semibold">bin\\client.bat</code> existe dentro da pasta configurada para o Apache Karaf.
            </p>
            {onNavigate && (
              <button
                onClick={() => onNavigate('settings')}
                className="mt-1 px-3 py-1.5 bg-primary text-primary-foreground font-semibold rounded-lg text-2xs flex items-center gap-1.5 hover:opacity-90 transition-opacity shadow-xs"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Abrir Configurações para Ajustar Caminho</span>
              </button>
            )}
          </div>
        </div>
      )
    },
    {
      id: 'karaf-resolution-missing-requirement',
      question: 'O deploy de uma feature Karaf falhou com "missing requirement" ou erro de resolução OSGi. O que fazer?',
      category: 'Karaf OSGi',
      tags: ['karaf', 'deploy', 'missing requirement', 'resolutionexception', 'dependencia', 'osgi', 'bundle', 'pom'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            No ecossistema OSGi/Karaf, quando um bundle importa um pacote ou serviço Java (<code className="font-mono text-primary font-semibold">osgi.wiring.package</code>) fornecido por outro módulo ou feature, o container só consegue ativar a feature se esse fornecedor já estiver instalado e ativo na versão exigida.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Diagnóstico Inteligente do Hub Manager:</span>
            <p>
              Ao detectar esse erro, o Hub Manager analisa automaticamente a árvore causal da falha, extrai o pacote e a faixa de versão requerida e correlaciona com o <code className="font-mono text-primary font-semibold">pom.xml</code> do projeto.
            </p>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong className="text-foreground">Card de Ação Rápida:</strong> Se você já possui um perfil de deploy ou projeto local cadastrado para essa dependência (ex: <em>matcon</em>), um botão destacado permite executar o perfil correspondente em 1 clique.
              </li>
              <li>
                <strong className="text-foreground">Release do Nexus:</strong> Oferece botão para instalar a release oficial diretamente do repositório remoto via comandos Karaf (<code className="font-mono text-primary font-semibold">feature:repo-add</code> / <code className="font-mono text-primary font-semibold">feature:install</code>).
              </li>
              <li>
                <strong className="text-foreground">Verificação:</strong> O botão de verificação roda <code className="font-mono text-primary font-semibold">bundle:diag</code> para analisar bundles com pendências no container.
              </li>
              <li>
                <strong className="text-foreground">Cadeia no log do Karaf:</strong> no <code className="font-mono text-primary font-semibold">winthor.log</code> a falha vem encadeada (<em>Unable to resolve A ... [caused by: Unable to resolve B ...]</em>). O analisador de log aponta o último elo, o pacote que nenhum bundle exporta e a faixa de versão (ex.: <code className="font-mono text-primary font-semibold">br.com.pcsist.winthor.core.data [1.38.0, 2.0.0)</code>): é ele que se corrige, não o primeiro bundle da lista. O <em>HealthService não consegue reiniciar</em> do mesmo bundle é consequência.
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'karaf-deploy-no-deployment-change',
      question: 'Rodei mvn clean install e o deploy, mas o Karaf diz "No deployment change" e o código novo não entrou. Por quê?',
      category: 'Karaf OSGi',
      tags: ['karaf', 'deploy', 'no deployment change', 'already installed', 'bundle:update', 'snapshot', 'versão'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Com versão fixa (ex.: <code className="font-mono text-primary font-semibold">0.39.10.99</code>, sem <code className="font-mono text-primary font-semibold">-SNAPSHOT</code>), o Karaf compara só a feature e o endereço <code className="font-mono text-primary font-semibold">mvn:</code> de cada bundle. Iguais, ele responde <em>is already installed</em> e <em>No deployment change</em> e continua com o jar antigo, mesmo com um jar novo no <code className="font-mono text-primary font-semibold">.m2</code>.
          </p>
          <p>
            O deploy do Hub percebe essa resposta e roda <code className="font-mono text-primary font-semibold">bundle:update</code> em cada bundle do projeto (mesmo grupo e versão do <code className="font-mono text-primary font-semibold">pom.xml</code>), que relê o jar, e depois <code className="font-mono text-primary font-semibold">bundle:refresh</code>. Se nenhum bundle do projeto estiver no contêiner, o deploy termina com erro dizendo que nada novo foi carregado.
          </p>
          <p>
            À mão, no console: <code className="font-mono text-primary font-semibold">bundle:list -l | grep &lt;projeto&gt;</code>, <code className="font-mono text-primary font-semibold">bundle:update &lt;id&gt;</code> em cada um e <code className="font-mono text-primary font-semibold">bundle:refresh</code>. Se o Karaf roda como serviço Windows, ele lê o <code className="font-mono text-primary font-semibold">.m2</code> da conta do serviço, não o seu.
          </p>
        </div>
      )
    },
    {
      id: 'karaf-install-etc',
      question: 'O Hub lê as portas, o log e o serviço Windows da própria instalação do Karaf?',
      category: 'Karaf OSGi',
      tags: ['karaf', 'etc', 'porta', '8101', '8889', 'winthor.log', 'serviço', 'yajsw', 'jdk', 'configurações'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Sim. Em <em>Configurações → Karaf</em>, o cartão <em>O que a instalação diz</em> lê da pasta salva: versão e instância (<code className="font-mono text-primary font-semibold">etc/distribution.info</code>, <code className="font-mono text-primary font-semibold">system.properties</code>), porta SSH (<code className="font-mono text-primary font-semibold">org.apache.karaf.shell.cfg</code>), porta HTTP do WTA (<code className="font-mono text-primary font-semibold">org.ops4j.pax.web.cfg</code>), log principal (<code className="font-mono text-primary font-semibold">org.ops4j.pax.logging.cfg</code>), o JDK fixado no <code className="font-mono text-primary font-semibold">bin/winthor.bat</code> e o serviço Windows do wrapper yajsw com o estado. Não abre <code className="font-mono text-primary font-semibold">users.properties</code> nem arquivos com senha.
          </p>
          <p>
            Quando o app está diferente da instalação (porta SSH, JDK ou a porta da URL do WTA), o cartão mostra os dois valores e <em>Usar os valores da instalação</em> copia para o formulário; salve para gravar. O log lido quando o buffer do Karaf está vazio passa a ser o do <code className="font-mono text-primary font-semibold">etc/</code>.
          </p>
          <p>
            Com o serviço (ex.: <em>WinThor</em>) rodando, o app não inicia o Karaf embutido por cima (brigariam pela porta e pela pasta <code className="font-mono text-primary font-semibold">data/</code>) e o <em>Parar Karaf</em> não mata o processo do serviço: pare pelo <code className="font-mono text-primary font-semibold">services.msc</code>. A busca automática da pasta e do JDK também procura <code className="font-mono text-primary font-semibold">C:\pcsist\produtos\winthor</code> e <code className="font-mono text-primary font-semibold">winthor-jdk</code>, o padrão do instalador.
          </p>
        </div>
      )
    },
    {
      id: 'karaf-jvm-memory-oom',
      question: 'Como funciona o monitor de memória Heap da JVM e a prevenção de OutOfMemoryError no Karaf?',
      category: 'Karaf OSGi',
      tags: ['jvm', 'heap', 'non-heap', 'metaspace', 'outofmemory', 'oom', 'gc', 'garbage collection', 'jmx'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O Apache Karaf roda sobre uma Java Virtual Machine (JVM). Durante compilações volumosas ou múltiplos deploys de bundles OSGi sem reinício, o consumo de memória Heap e Metaspace pode crescer até causar um <strong className="text-danger font-bold">java.lang.OutOfMemoryError (OOM)</strong>, travando os serviços.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Recursos do Monitor de Memória JVM:</span>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong className="text-foreground">Telemetria em Tempo Real:</strong> Gráfico SVG com histórico temporal do consumo de Heap (usado, alocado e máximo em MB) e Non-Heap (Metaspace/CodeCache), com contagem de threads e classes carregadas.
              </li>
              <li>
                <strong className="text-foreground">Alertas Preventivos de OOM:</strong> Quando o consumo ultrapassa 70%, o painel entra em estado de <span className="text-warning font-bold">AVISO</span>; acima de 85%, é emitido um alerta <span className="text-danger font-bold">CRÍTICO</span> de risco iminente de travamento.
              </li>
              <li>
                <strong className="text-foreground">Disparo de GC em 1 Clique:</strong> Botão <em>"Executar GC"</em> que solicita coleta imediata de lixo via JMX (<code className="font-mono text-primary font-semibold">java.lang:type=Memory gc</code>) ou shell nativo.
              </li>
            </ul>
            <p className="pt-1 text-2xs">
              Acesse o monitor pelo cartão <strong className="text-foreground">"Memória JVM"</strong> da tela <strong className="text-foreground">Karaf &amp; OSGi</strong> (menu Infra, ou Ctrl+K).
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'karaf-wsl-integration',
      question: 'Como utilizar o Apache Karaf rodando dentro de uma distribuição WSL 2 (Linux)?',
      category: 'Karaf OSGi',
      tags: ['wsl', 'wsl2', 'karaf', 'linux', 'ubuntu', 'debian', 'distro', 'mirrored', 'ssh'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O Hub Manager suporta nativamente tanto o Karaf instalado no Windows quanto virtualizado dentro do WSL 2:
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Configuração Passo a Passo:</span>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong className="text-foreground">Ativar Ambiente WSL:</strong> Em <strong className="text-foreground">Configurações &gt; Apache Karaf</strong>, marque a opção <em>"WSL 2 (Linux Virtualizado)"</em> e selecione sua distro (ex: Ubuntu ou Debian).
              </li>
              <li>
                <strong className="text-foreground">Diretório do Karaf:</strong> Informe o caminho Linux (ex: <code className="font-mono text-primary">/home/usuario/karaf</code>) ou o caminho UNC Windows (<code className="font-mono text-primary">\\wsl.localhost\Ubuntu\home\usuario\karaf</code>). O Hub Manager resolve ambos automaticamente.
              </li>
              <li>
                <strong className="text-foreground">Rede Espelhada (Recomendado):</strong> Para máxima estabilidade nas portas SSH (<code className="font-mono text-primary">8101</code>) e Debug (<code className="font-mono text-primary">5005</code>), configure seu <code className="font-mono text-foreground">%USERPROFILE%\.wslconfig</code> com <code className="font-mono text-primary">[wsl2] networkingMode=mirrored</code>.
              </li>
              <li>
                <strong className="text-foreground">Execução Transparente:</strong> Os comandos OSGi, deploys, start debug e leitura de logs são roteados automaticamente via <code className="font-mono text-primary">wsl.exe</code> sem necessidade de scripts manuais.
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'karaf-features-repos',
      question: 'Como gerenciar repositórios Maven e features OSGi na tela de Deploy?',
      category: 'Karaf OSGi',
      tags: ['feature', 'repositório', 'repo-list', 'repo-add', 'repo-refresh', 'maven', 'xml', 'winthor'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            No Apache Karaf, features são grupos lógicos de bundles e dependências declarados em arquivos XML distribuídos via Maven.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Gerenciador de Features &amp; Repositórios:</span>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong className="text-foreground">Aba Features:</strong> Lista todas as features disponíveis e instaladas com filtro rápido para módulos WinThor/TOTVS e botão de 1 clique para instalar ou desinstalar.
              </li>
              <li>
                <strong className="text-foreground">Aba Repositórios:</strong> Lista repositórios registrados (<code className="font-mono text-primary font-semibold">feature:repo-list</code>) com destaque para WinThor, botão de atualização (<code className="font-mono text-primary font-semibold">feature:repo-refresh</code>), remoção segura e formulário para cadastrar novos repositórios com URL Maven (<code className="font-mono text-primary font-semibold">mvn:groupId/artifactId/version/xml/features</code>).
              </li>
            </ul>
            <p className="pt-1 text-2xs">
              Acesse pelo cartão <strong className="text-foreground">"Features &amp; Repositórios"</strong> da tela <strong className="text-foreground">Karaf &amp; OSGi</strong> (menu Infra, ou Ctrl+K).
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'log-analyzer-winthor',
      question: 'Como utilizar o Log Analyzer para diagnosticar erros ORA-XXXXX, NullPointer e conflitos OSGi?',
      category: 'Logs & Diagnóstico',
      tags: ['log', 'analyzer', 'ora', 'oracle', 'nullpointer', 'npe', 'bundleexception', 'exceção', 'diagnóstico'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O módulo de Logs conta com um analisador contínuo de exceções projetado especificamente para o ecossistema WinThor e Apache Karaf:
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Classificação Automática de Falhas:</span>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong className="text-foreground">Erros Oracle (ORA-XXXXX):</strong> Reconhece códigos comuns (ex: <code className="font-mono text-primary font-semibold">ORA-00942</code> Tabela inexistente, <code className="font-mono text-primary font-semibold">ORA-00001</code> Unique constraint, <code className="font-mono text-primary font-semibold">ORA-01403</code> No data found) e sugere queries de diagnóstico.
              </li>
              <li>
                <strong className="text-foreground">NullPointerException (NPE):</strong> Detecta a classe e método do stacktrace onde o valor nulo foi acessado.
              </li>
              <li>
                <strong className="text-foreground">BundleException &amp; OSGi:</strong> Aponta pacotes ou serviços que não puderam ser resolvidos pelo ClassLoader OSGi.
              </li>
              <li>
                <strong className="text-foreground">OutOfMemoryError:</strong> Identifica esgotamento de Heap ou Metaspace.
              </li>
            </ul>
            <p className="pt-1 text-2xs">
              As linhas do log exibem pílulas com o código do erro (ex: <span className="bg-danger/20 text-danger px-1 py-0.2 rounded font-mono font-bold">ORA-00942</span>). Clique na pílula ou no botão <strong className="text-foreground">"Analisar Exceções"</strong> na barra de ferramentas para abrir a gaveta com filtros e comandos sugeridos de diagnóstico!
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'port-in-use',
      question: `Uma porta monitorada (:${webPort}, :${sshPort}, :${debugPort}, etc.) está aparecendo como "Em uso" (Ocupada). Como liberar ou customizar?`,
      category: 'Ambiente & Rede',
      tags: ['porta', String(webPort), String(sshPort), String(debugPort), 'conflito', 'pid', 'em uso'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Quando uma porta está com indicador ativo, significa que um processo no Windows (como o Portal Web, Karaf SSH, Tomcat, Java ou serviço local) está escutando nela.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Portas 100% Customizáveis:</span>
            <p>
              Você pode alterar a porta do Portal Web Local (ex: <code className="font-mono text-primary font-bold">{webPort}</code>), a porta SSH do Karaf e adicionar ou remover qualquer porta TCP na aba <strong className="text-foreground">Configurações &gt; Portas de Rede Monitoradas</strong>.
            </p>
            <span className="font-semibold text-foreground block pt-1 text-xs text-primary">Como liberar em 1 clique:</span>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                Na aba <strong className="text-foreground">Ambiente Dev</strong>, clique no botão principal <strong className="text-foreground">"Preparar Ambiente Dev"</strong> com a opção "Liberar Portas" ativa.
              </li>
              <li>
                Para finalizar um processo específico, clique no botão "Matar" no painel de processos em segundo plano.
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'git-pr-creation',
      question: 'Como funciona a abertura de Pull Request no Azure DevOps em 1 clique?',
      category: 'Git & Azure DevOps',
      tags: ['git', 'azure', 'pull request', 'pr', 'branch', 'develop'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O Hub Manager inspeciona o arquivo de configuração do Git (<code className="font-mono text-primary font-semibold">.git/config</code>) de cada repositório, identifica a URL do Azure DevOps (organização, projeto e repositório) e a branch em que você está trabalhando no momento.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-1.5 shadow-xs">
            <p>
              Ao clicar em <strong className="text-foreground">"Abrir Formulário de Pull Request no Azure DevOps"</strong>, seu navegador padrão é aberto diretamente na URL de criação de PR já com o <em>Source Branch</em> (sua branch) e o <em>Target Branch</em> (ex: <code className="font-mono text-primary font-bold">develop</code>) pré-configurados.
            </p>
            <p>
              Antes de abrir, o Hub consulta o <code className="font-mono text-primary font-bold">origin</code>: se a branch ainda existe só no seu computador (selo <strong className="text-foreground">SÓ LOCAL</strong>), o botão vira <strong className="text-foreground">"Publicar Branch e Abrir Pull Request"</strong> e pede confirmação para publicá-la (<code className="font-mono text-primary font-bold">git push --set-upstream origin</code>). Sem isso o Azure DevOps responde <em>TF401175: The version descriptor ... could not be resolved</em>. Também avisa quando há commits locais ainda sem push. O botão <strong className="text-foreground">Publicar/Push</strong> da barra da branch faz o mesmo envio sem abrir o PR.
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'routines-favorites',
      question: 'Como fixar minhas rotinas favoritas e onde elas ficam salvas?',
      category: 'Catálogo de Rotinas',
      tags: ['rotinas', 'favoritos', 'estrelas', 'executaveis'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Na aba <strong className="text-foreground">Catálogo de Rotinas</strong>, clique no ícone de <strong className="text-warning font-semibold">estrela (★)</strong> no cartão de qualquer rotina.
          </p>
          <p>
            As rotinas marcadas são exibidas no topo do painel na seção "Rotinas Favoritas" para acesso instantâneo. A lista é persistida automaticamente no seu perfil de usuário local.
          </p>
        </div>
      )
    },
    {
      id: 'optional-downloads',
      question: 'O que preciso baixar à parte? (Oracle Instant Client, modelo do RAG, LLM)',
      category: 'Instalação & Pré-requisitos',
      tags: ['download', 'instalar', 'instant client', 'oracle', 'thick', '11g', 'expdp', 'modelo', 'rag', 'embeddings', 'proxy', 'offline', 'llm', 'ollama', 'leia-me', 'extras'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Nada disso é obrigatório para usar o Hub Manager: cada item só libera uma funcionalidade. Se a pasta do release já trouxer os arquivos, rode o <code className="font-mono text-primary font-semibold">instalar-extras.cmd</code> que está nela: ele instala o modelo do RAG e extrai o Instant Client em <code className="font-mono text-primary">C:\\oracle</code>.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-3 shadow-xs">
            <div className="space-y-1">
              <span className="font-semibold text-foreground block text-xs text-primary">Modelo do RAG (busca semântica):</span>
              <p>
                O app baixa sozinho na primeira indexação da <strong className="text-foreground">Documentação Semântica</strong>. Baixe à mão só se a rede bloquear (proxy corporativo) e extraia em <code className="font-mono text-primary">%APPDATA%\\dev-manager\\models</code>, de modo que exista <code className="font-mono text-primary">models\\fast-all-MiniLM-L6-v2\\model.onnx</code>. Sem o modelo, a busca funciona em modo textual.
              </p>
              <button
                onClick={() => handleOpenLink(OPTIONAL_DOWNLOADS.ragModel)}
                className="px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 w-fit cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Baixar modelo (.tar.gz)</span>
              </button>
            </div>
            <div className="space-y-1 pt-2 border-t border-border/50">
              <span className="font-semibold text-foreground block text-xs text-primary">Oracle Instant Client 64-bit:</span>
              <p>
                Só para Oracle 11g ou anterior (<strong className="text-foreground">Modo Thick / Suporte a Oracle 11g (Instant Client)</strong> na conexão) e para backup/restore com <code className="font-mono text-primary">expdp</code>/<code className="font-mono text-primary">impdp</code>/<code className="font-mono text-primary">exp</code>/<code className="font-mono text-primary">imp</code>. Oracle 12c ou mais novo conecta sem nada instalado. Baixe os pacotes <strong className="text-foreground">Basic</strong> e, para backup, <strong className="text-foreground">Tools</strong>, extraia os dois na mesma pasta e informe essa pasta na conexão. Requer o Visual C++ Redistributable x64.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => handleOpenLink(OPTIONAL_DOWNLOADS.oracleInstantClient)}
                  className="px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 w-fit cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Oracle Instant Client</span>
                </button>
                <button
                  onClick={() => handleOpenLink(OPTIONAL_DOWNLOADS.vcRedist)}
                  className="px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 w-fit cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Visual C++ Redistributable x64</span>
                </button>
              </div>
            </div>
            <div className="space-y-1 pt-2 border-t border-border/50">
              <span className="font-semibold text-foreground block text-xs text-primary">LLM para o Assistente IA:</span>
              <p>
                Use uma chave de API sua (OpenAI, Gemini, Anthropic, OpenRouter, Groq, DeepSeek) ou rode um modelo local com o Ollama (<code className="font-mono text-primary">ollama pull llama3.2</code>). Configure em <strong className="text-foreground">Configurações → IA &amp; LLM (BYOK)</strong>.
              </p>
              <button
                onClick={() => handleOpenLink(OPTIONAL_DOWNLOADS.ollama)}
                className="px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 w-fit cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Baixar Ollama</span>
              </button>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'routines-karaf-offline-auth',
      question: 'Por que a rotina apresenta erro ao iniciar quando o Apache Karaf está desligado?',
      category: 'Catálogo de Rotinas',
      tags: ['rotinas', 'karaf', 'wta', 'winthor start', 'autenticação', 'datasnap', '8889', '9195', 'sessão', 'erro ao iniciar'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            A inicialização de rotinas pelo <strong className="text-foreground">WinThor Start</strong> depende da geração de parâmetros de autenticação e sessão pelo portal <strong className="text-foreground">WinThor Anywhere (WTA)</strong>, que roda dentro do container <strong className="text-foreground">Apache Karaf</strong> (na porta padrão <code className="font-mono text-primary font-bold">8889</code>).
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Como funciona o fluxo de autenticação:</span>
            <ol className="list-decimal pl-4 space-y-1.5">
              <li>
                O Hub Manager faz uma requisição HTTP para a API do WTA (<code className="font-mono text-primary">:8889</code>) buscando os tokens de sessão da rotina (<code className="font-mono text-primary">m, u, p, t, s</code>).
              </li>
              <li>
                Com a sessão autenticada, envia os parâmetros para o serviço local do WinThor Start (<code className="font-mono text-primary">:9195</code>), que abre a rotina já logada no ERP.
              </li>
              <li>
                <strong className="text-warning">Quando o WTA não está respondendo:</strong> a chamada ao WTA falha por conexão recusada. Sem o token da sessão, a rotina não consegue autenticar e apresenta erro de inicialização. O WinThor Start só precisa do WTA iniciado e respondendo para gerar esse token.
              </li>
            </ol>
            <p className="pt-1.5 border-t border-border/50">
              <strong className="text-foreground">Como resolver:</strong> No próprio Catálogo de Rotinas, observe o badge <strong className="text-foreground">Karaf (WTA)</strong> no cabeçalho ou clique em <strong className="text-foreground">"Ir para Ambiente Dev &amp; Iniciar Karaf (Alt+1)"</strong> para subir o container antes de abrir rotinas. Caso queira abrir o executável diretamente pelo Windows sem sessão do ERP, utilize a opção <em>"Tentar abrir direto (sem autenticação)"</em> no aviso de erro.
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'routines-ccw-download-and-backup',
      question: 'Como baixar e atualizar rotinas do WinThor direto da Central de Controle (CCW)?',
      category: 'Catálogo de Rotinas',
      tags: ['ccw', 'central de controle', 'download rotinas', 'backup', 'prod', 'atualizar rotina', 'totvs', 'pc sistemas'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O Hub Manager se integra diretamente à <strong className="text-foreground">Central de Controle do WinThor (CCW)</strong> em <code className="font-mono text-primary">centraldecontrole.pcinformatica.com.br</code> para baixar e atualizar rotinas sem precisar abrir o navegador nem descompactar arquivos manualmente.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Como utilizar:</span>
            <ul className="list-disc pl-4 space-y-1.5">
              <li>
                <strong className="text-foreground">Botão "Atualizar Rotina (CCW)":</strong> No cabeçalho da página de Rotinas, clique no botão azul para abrir a central de download.
              </li>
              <li>
                <strong className="text-foreground">Atualização Rápida no Cartão:</strong> No card de qualquer rotina existente, clique no ícone de nuvem (<Download className="w-3 h-3 inline text-primary" />) para abrir o diálogo já com o código da rotina e versão preenchidos.
              </li>
              <li>
                <strong className="text-foreground">Ciclos de Evolução Atuais:</strong> A CCW adota ciclos de evolução modernos (ex: <code className="font-mono text-primary font-bold">37.00</code> padrão, <code className="font-mono text-primary">38.00</code>, <code className="font-mono text-primary">36.00</code>). O download utiliza o endpoint oficial <code className="font-mono text-primary">rotinaVersaoComDependencia</code> trazendo a rotina com dependências, com fallback inteligente e opção de sincronizar os ciclos da CCW.
              </li>
              <li>
                <strong className="text-foreground">Backup Automático (.bak):</strong> Sempre que um executável já existir no diretório de destino (ex.: <code className="font-mono text-primary">C:\\Winthor\\Prod\\MOD-001\\PCSIS101.EXE</code>), o Hub Manager cria automaticamente uma cópia de segurança renomeada com timestamp (ex.: <code className="font-mono text-primary">PCSIS101.EXE.20260929_120000.bak</code>).
              </li>
              <li>
                <strong className="text-foreground">Suporte a ZIP e EXE:</strong> Caso a CCW retorne um pacote ZIP compactado, o Hub Manager extrai os binários transparentemente sem requerer ferramentas externas.
              </li>
              <li>
                <strong className="text-foreground">Azure DevOps (versão liberada):</strong> A aba <strong>Azure</strong> baixa direto do Azure DevOps. Ela lista as versões liberadas pelo desenvolvedor (a CCW não informa isso): as <em>releases</em> com algum estágio da CCW concluído (Suporte, Corrente, Produção) e as builds do pipeline <code className="font-mono text-primary">PCSIS&lt;código&gt;</code>. Você escolhe uma ou digita a versão da issue. Rotinas comuns vão como <code className="font-mono text-primary">PCSIS&lt;código&gt;.PC</code> para <code className="font-mono text-primary">Prod\MOD-&lt;módulo&gt;</code>; a 2075 é extraída em <code className="font-mono text-primary">MOD-020</code> e a 2030 (PDV, pipeline <code className="font-mono text-primary">PCINF2030MG</code>) na pasta de compilados do WinVarejo. Configure o PAT (escopos Build: Read e, para as releases, Release: Read) em Configurações → Azure; a organização padrão é totvstfs.
              </li>
              <li>
                <strong className="text-foreground">Instalação Local ou Árvore CCW:</strong> Você também pode instalar arquivos <code className="font-mono text-primary">.exe</code> ou <code className="font-mono text-primary">.zip</code> baixados manualmente ou explorar a árvore oficial com cookie de sessão.
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'routines-rollback-versioning-batch',
      question: 'Como funciona o Gerenciador de Rollback (.bak), a leitura de versão PE e o download em lote de rotinas?',
      category: 'Catálogo de Rotinas',
      tags: ['rollback', 'bak', 'backup', 'pe header', 'fileversion', 'productversion', 'batch', 'download em lote', 'versao executavel'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O Hub Manager oferece gestão completa do ciclo de vida das rotinas WinThor no disco local:
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2.5 shadow-xs">
            <div>
              <span className="font-semibold text-foreground block text-xs text-primary mb-1">
                1. Histórico de Versões &amp; Rollback em 1 Clique (.bak)
              </span>
              <p>
                No card de qualquer rotina, clique no ícone de retorno (<RotateCcw className="w-3 h-3 inline text-warning" />) ou na aba <strong>Histórico &amp; Rollback</strong> da central de rotinas. O sistema lista todos os arquivos <code className="font-mono text-primary">.bak</code> encontrados com data, hora e tamanho. Ao clicar em <strong>Restaurar</strong>, uma cópia preventiva de segurança (<code className="font-mono text-primary">_pre_rollback.bak</code>) é gerada automaticamente antes da substituição do executável, garantindo reversibilidade total.
              </p>
            </div>
            <div className="pt-2 border-t border-border/50">
              <span className="font-semibold text-foreground block text-xs text-primary mb-1">
                2. Leitura Binária de Versão do Executável (PE Header / FileVersion)
              </span>
              <p>
                O Hub Manager inspeciona o cabeçalho binário (PE Header / <code className="font-mono text-primary">.rsrc</code>) do executável sem depender de ferramentas externas do Windows. Ele extrai e exibe diretamente no card o badge verde com a <code className="font-mono text-primary">FileVersion</code> (ex: <span className="text-success font-bold">v30.0.12</span>) e a <code className="font-mono text-primary">ProductVersion</code>, facilitando a comparação visual com as versões publicadas na CCW.
              </p>
            </div>
            <div className="pt-2 border-t border-border/50">
              <span className="font-semibold text-foreground block text-xs text-primary mb-1">
                3. Download e Atualização em Lote (Batch Download)
              </span>
              <p>
                No cabeçalho do catálogo, clique em <strong>Atualização em Lote</strong> para atualizar de uma só vez todas as suas rotinas favoritas, um módulo funcional inteiro (ex: <code className="font-mono text-primary">MOD-001</code>) ou uma lista personalizada de códigos. O processo exibe progresso em tempo real rotina a rotina com preservação de backups.
              </p>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'routine-801-connection-troubleshooting',
      question: 'Por que o Catálogo da Rotina 801 informa que localhost:8889 não responde se a porta está aberta?',
      category: 'Deploy & OSGi',
      tags: ['801', 'rotina 801', 'wta', 'catalogo', '8889', 'localhost', '127.0.0.1', 'karaf', 'servidor', 'instalacao', 'conexão'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            No Windows, o host <code className="font-mono text-primary font-bold">localhost</code> pode ser resolvido prioritariamente para o endereço IPv6 (<code className="font-mono text-primary">::1</code>), enquanto a JVM do Apache Karaf / WTA normalmente se vincula apenas à interface IPv4 (<code className="font-mono text-primary">127.0.0.1:8889</code>).
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Como o Hub Manager trata e como resolver:</span>
            <ul className="list-disc pl-4 space-y-1.5">
              <li>
                <strong className="text-foreground">Fallback automático:</strong> O Hub Manager implementa detecção automática (Happy Eyeballs) e fallback transparente de <code className="font-mono text-primary">localhost</code> para <code className="font-mono text-primary">127.0.0.1</code> ao consultar a API da Rotina 801.
              </li>
              <li>
                <strong className="text-foreground">Botões rápidos no modal:</strong> No cabeçalho do Catálogo Oficial (Rotina 801), clique em <strong className="text-foreground">Conexão</strong> e utilize os botões rápidos para alternar diretamente entre <code className="font-mono text-primary">localhost</code> e <code className="font-mono text-primary">127.0.0.1</code>.
              </li>
              <li>
                <strong className="text-foreground">Bundle de serviço:</strong> Os endpoints do catálogo (<code className="font-mono text-primary">/winthor/ferramenta/servidor/v1/instalacao</code> e <code className="font-mono text-primary">/atualizacao</code>) exigem que o bundle <strong className="text-foreground">ferramenta-servidor</strong> esteja ativo no container Karaf.
              </li>
              <li>
                <strong className="text-foreground">Modos de Instalação:</strong> Você pode alternar no cabeçalho do catálogo entre o <strong className="text-foreground">Console Karaf</strong> (executa client.bat com streaming em tempo real dos comandos feature:repo-add e feature:install) e a <strong className="text-foreground">API WTA</strong> (dispara a instalação diretamente via endpoint REST da ferramenta servidor).
              </li>
              <li>
                <strong className="text-foreground">Filtro por Família de Versão &amp; Seleção em Lote:</strong> Filtre instantaneamente as funcionalidades por linhas de versão (ex: <code className="font-mono text-primary">1.39.*</code>, <code className="font-mono text-primary">1.38.*</code>, <code className="font-mono text-primary">0.39.*</code>) e utilize o botão rápido <strong className="text-foreground">+ Selecionar N da vX.X.x</strong> para marcar todos os serviços e rotinas daquela release para instalação conjunta.
              </li>
              <li>
                <strong className="text-foreground">Instalação Direta &amp; Override de Versão:</strong> Precisa instalar uma versão específica que não consta no catálogo ativo ou montar um ambiente com pacotes pontuais? Use o botão <strong className="text-foreground">+ Instalação Direta</strong> no cabeçalho ou informe a versão no campo <strong className="text-foreground">Versão Alvo (Override)</strong> na barra de lote / drawer de inspeção.
              </li>
              <li>
                <strong className="text-foreground">Resolução de "No matching features":</strong> Esse erro ocorre no Karaf quando o comando <code className="font-mono text-primary">feature:install</code> é executado sem que o repositório Maven (<code className="font-mono text-primary">features.xml</code>) tenha sido registrado previamente via <code className="font-mono text-primary">feature:repo-add</code>. O Hub Manager agora infere automaticamente as coordenadas canônicas Maven do WinThor (<code className="font-mono text-primary">mvn:br.com.pcsist.winthor...</code>) e executa o <code className="font-mono text-primary">feature:repo-add</code> antes da instalação, além de oferecer o botão dedicado <strong className="text-foreground">Registrar Repositórios</strong> para pré-adicionar as features no Karaf.
              </li>
              <li>
                <strong className="text-foreground">Download e Timeout Estendido:</strong> Instalar serviços ou rotinas completas baixa dezenas de dependências Maven do Nexus/Artifactory. O Hub Manager aplica timeouts dedicados de até 5 minutos para que downloads pesados nunca sejam cancelados prematuramente.
              </li>
              <li>
                <strong className="text-foreground">Credenciais WTA:</strong> Caso o ambiente exija autenticação (Apache Shiro), o Hub Manager envia automaticamente o token/cookie do usuário configurado em Configurações.
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'deploy-selective-step-execution',
      question: 'Como selecionar quais etapas vão rodar no fluxo automático de deploy ou pular etapas demoradas?',
      category: 'Deploy & OSGi',
      tags: ['deploy', 'etapas', 'pular', 'checkbox', 'fluxo automatico', 'daqui em diante', 'clean', 'perfil'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            No painel <strong className="text-foreground">Etapas</strong> da tela de Deploy (<kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono text-2xs text-foreground font-bold shadow-2xs">Alt+4</kbd>), cada etapa do perfil ativo agora possui uma caixa de seleção (<strong className="text-foreground">checkbox</strong>) direta para inclusão no fluxo automático:
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Controles e Recursos:</span>
            <ul className="list-disc pl-4 space-y-1.5">
              <li>
                <strong className="text-foreground">Checkbox por Etapa:</strong> Desmarque qualquer etapa (ex.: uma compilação <code className="font-mono text-primary">mvn clean</code> de 145 segundos que já foi feita) para pulá-la. A etapa ganha o selo visual <code className="font-mono text-muted-foreground font-bold">pulada</code>, nome riscado e será ignorada automaticamente ao clicar em Executar.
              </li>
              <li>
                <strong className="text-foreground">Botão "Daqui em diante":</strong> Passe o mouse sobre qualquer etapa intermediária e clique no botão com ícone de avanço rápido para executar a partir daquela etapa até o final do perfil, sem precisar desmarcar manualmente as anteriores.
              </li>
              <li>
                <strong className="text-foreground">Marcar / Desmarcar Todas:</strong> No topo da lista de etapas, o checkbox mestre e o botão de ação rápida alternam todas as etapas de uma vez e exibem o contador <strong className="text-foreground">Etapas (X/Y)</strong> e o badge de quantas foram puladas.
              </li>
              <li>
                <strong className="text-foreground">Botão Dinâmico no Cabeçalho:</strong> O botão principal atualiza seu texto para <strong className="text-foreground">"Executar Selecionadas (N)"</strong> quando houver etapas puladas, e fica desabilitado se nenhuma etapa estiver marcada, prevenindo disparos vazios.
              </li>
              <li>
                <strong className="text-foreground">Execução Isolada Preservada:</strong> Mesmo se uma etapa estiver desmarcada/pulada para o fluxo em lote, você ainda pode clicar no botão individual <strong className="text-foreground">"Executar"</strong> no card dela para dispará-la isoladamente a qualquer momento.
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'build-executable',
      question: 'Como gerar o executável (.exe) de produção do Hub Manager para o Windows?',
      category: 'Build & Executável',
      tags: ['executavel', 'exe', 'build', 'electron-builder', 'producao', 'instalador', 'nsis', 'portable', 'release'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O Hub Manager pode ser empacotado em executáveis nativos do Windows (<code className="font-mono text-primary font-bold">.exe</code>) através do script configurado com o Electron Builder.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Comando para compilar e gerar na pasta release/:</span>
            <div className="flex items-center justify-between p-2 rounded-lg bg-muted font-mono text-2xs text-primary border border-border/60">
              <code>npm run build:electron</code>
              <button
                onClick={() => copyToClipboard('npm run build:electron', 'cmd-build-faq')}
                className="p-1 hover:text-foreground transition-colors cursor-pointer"
                title="Copiar comando"
              >
                {copiedItem === 'cmd-build-faq' ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <span className="font-semibold text-foreground block pt-1 text-xs text-primary">Arquivos gerados na pasta release/:</span>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong className="text-foreground">Hub Manager {appInfo?.appVersion || BUNDLED_APP_VERSION}.exe (Portátil):</strong> Não precisa instalar. Basta clicar duas vezes e usar. Ideal para rodar de pendrives ou pastas de rede.
              </li>
              <li>
                <strong className="text-foreground">Hub Manager Setup {appInfo?.appVersion || BUNDLED_APP_VERSION}.exe (Instalador):</strong> Instalador assistido (NSIS) que cria atalhos no Desktop e Menu Iniciar.
              </li>
              <li>
                <strong className="text-foreground">LEIA-ME.txt, instalar-extras.cmd e mcp\\:</strong> guia do usuário com os links dos downloads opcionais, script que instala o modelo do RAG e o Oracle Instant Client colocados na pasta, e o servidor MCP pronto para uso. Para regenerar só esses arquivos: <code className="font-mono text-primary">npm run release:folder</code>.
              </li>
              <li>
                <strong className="text-foreground">LEIA-ME.txt &amp; RELEASE_NOTES.md (Notas da Versão):</strong> Gerados automaticamente ao empacotar a release ou via <code className="font-mono text-primary font-semibold">npm run release:notes</code>. Contêm o resumo das novidades extraídas do CHANGELOG, guia de instalação para anexar ao usuário e instruções do Windows SmartScreen ("Mais informações" &gt; "Executar assim mesmo").
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'git-diff-and-task-branches',
      question: 'Como funciona o Visualizador de Diff de Arquivos e a Criação de Branch por Tarefa (Azure DevOps / Jira)?',
      category: 'Git & Azure DevOps',
      tags: ['git', 'diff', 'ide', 'intellij', 'branch', 'azure', 'jira', 'tarefa', 'uncommitted', 'work items'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O Hub <strong className="text-foreground">Git &amp; Azure DevOps</strong> centraliza o ciclo de vida do código antes do commit e agiliza a abertura de branches padronizadas vinculadas a tarefas:
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2.5 shadow-xs">
            <div>
              <span className="font-semibold text-foreground block text-xs text-primary mb-1">
                1. Visualizador de Diff &amp; Ação "Abrir na IDE"
              </span>
              <p>
                No painel de <strong>Alterações Pendentes</strong> do repositório selecionado ou na janela de Commit, clique em qualquer arquivo modificado para inspecionar o diff em modal com realce de sintaxe (linhas adicionadas em verde, removidas em vermelho e blocos de contexto). Use o botão <strong>"Abrir na IDE"</strong> (<ExternalLink className="w-3 h-3 inline text-primary" />) no cabeçalho ou ao lado de cada arquivo para abrir diretamente o arquivo e linha no seu IntelliJ IDEA ou editor do sistema.
              </p>
            </div>
            <div className="pt-2 border-t border-border/50">
              <span className="font-semibold text-foreground block text-xs text-primary mb-1">
                2. Criação Integrada de Branch por Tarefa
              </span>
              <p>
                Clique no botão <strong>"Branch por Tarefa"</strong> no cabeçalho da branch ativa. Você pode:
              </p>
              <ul className="list-disc pl-4 space-y-1 mt-1">
                <li>Colar a URL completa da tarefa (Azure DevOps ou Jira) ou texto como <code className="font-mono text-primary font-semibold">SRE-1234 Ajustes no faturamento</code>; o sistema faz o parsing automático do ID e título.</li>
                <li>Buscar tarefas ativas no Azure DevOps ou Jira diretamente pela API REST / WIQL (usando o Personal Access Token configurado em Configurações &gt; Azure/Jira).</li>
                <li>Escolher o prefixo semântico (<code className="font-mono text-primary">feature/</code>, <code className="font-mono text-primary">bugfix/</code>, <code className="font-mono text-primary">hotfix/</code>, etc.) e a branch base (ex: <code className="font-mono text-primary">develop</code> ou <code className="font-mono text-primary">main</code>).</li>
                <li>Gerar o slug normalizado (sem acentos e caracteres inválidos) e executar o checkout em 1 clique com validação completa de nomes de branch do Git.</li>
              </ul>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'docs-rag-search',
      question: 'O que é a aba de Documentação (RAG) e para que serve a vetorização de documentos?',
      category: 'Documentação & RAG',
      tags: ['rag', 'docs', 'documentacao', 'atualizar', 'recarregar', 'arquivo novo', 'vetorizacao', 'embeddings', 'busca semantica', 'fastembed', 'offline', 'ia'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            A aba <strong className="text-foreground">Documentação</strong> é a central de busca inteligente do Hub Manager. Ela indexa manuais, diagnósticos de projetos, mapeamentos de rotinas e contratos de API REST (<code className="font-mono text-primary">.md, .txt, .pdf, .docx</code>), permitindo encontrar informações técnicas em segundos.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Busca Vetorizada (Embeddings) vs. Ctrl+F:</span>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong className="text-foreground">Busca comum (Ctrl+F):</strong> Faz correspondência literal de caracteres. Se buscar por <em>"estoque"</em> e o documento falar em <em>"saldo de mercadoria"</em>, nada é encontrado.
              </li>
              <li>
                <strong className="text-foreground">Busca Vetorizada (RAG Local):</strong> O modelo de IA local (<code className="font-mono text-primary font-semibold">FastEmbed AllMiniLML6V2</code>) converte cada trecho em um vetor matemático de 384 dimensões que representa seu significado conceitual. Ao buscar <em>"como consultar saldo disponível na filial?"</em>, o sistema traz os trechos exatos de contratos de API e rotinas correspondentes, mesmo com vocabulário diferente.
              </li>
            </ul>
          </div>
          <p>
            <strong className="text-foreground">Colocou arquivos novos na pasta e eles não aparecem?</strong> Clique em <strong className="text-foreground">Atualizar</strong>, em Documentos, ou em recarregar, no topo. Só o que mudou é processado. Para não precisar clicar, ligue <strong className="text-foreground">Reindexar sozinho quando um arquivo mudar</strong>, em Configurar.
          </p>
        </div>
      )
    },
    {
      id: 'mcp-server',
      question: 'O que é o servidor MCP e como automatizar tarefas via assistentes de IA (Copilot, IntelliJ, Claude)?',
      category: 'Integração & MCP',
      tags: ['mcp', 'claude', 'copilot', 'intellij', 'ia', 'agente', 'automação', 'model context protocol', 'stdio'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O Hub Manager inclui um servidor <strong className="text-foreground">MCP (Model Context Protocol)</strong> que expõe as mesmas automações do Hub como <strong className="text-foreground">{MCP_TOOL_COUNT} tools</strong> que assistentes de IA (GitHub Copilot no IntelliJ IDEA, Claude Code, JetBrains AI Assistant, Antigravity, VS Code, Cursor) podem chamar diretamente — sem passar pela interface gráfica.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-3 shadow-xs">
            <div>
              <span className="font-semibold text-foreground block text-xs text-primary mb-1">O que a IA consegue realizar por você:</span>
              <ul className="list-disc pl-4 space-y-1 mb-2">
                <li><strong className="text-foreground">Build Maven &amp; Deploy Karaf:</strong> Roda <code className="font-mono text-primary font-semibold">mvn clean install</code>, instala features Maven via <code className="font-mono text-primary font-semibold">client.bat</code> e confirma se os bundles ficaram no estado <strong className="text-success font-semibold">Started / Active</strong>.</li>
                <li><strong className="text-foreground">Diagnóstico OSGi:</strong> Identifica bundles parados, com falha de fiação (wiring) ou dependências ausentes (<code className="font-mono text-primary">ResolutionException</code>).</li>
                <li><strong className="text-foreground">Ambiente Windows:</strong> Checa portas TCP ocupadas, finaliza processos conflitantes e inicia/para serviços.</li>
                <li><strong className="text-foreground">Banco de Dados:</strong> Executa consultas no Oracle/Postgres/MySQL e rastreia queries lentas com captura de binds.</li>
                <li><strong className="text-foreground">Qualidade &amp; Regressivo QA:</strong> Cria e gerencia templates (<code className="font-mono text-primary">qa_save_template</code>, <code className="font-mono text-primary">qa_delete_template</code>), roda validações regressivas por arquivo de payload (<code className="font-mono text-primary">qa_run_regression_suite</code>) e dispara suítes Cypress/TAUT.</li>
                <li><strong className="text-foreground">Documentação RAG:</strong> Pesquisa semanticamente em manuais, arquivos Markdown e contratos de API locais.</li>
                <li><strong className="text-foreground">Git &amp; Tarefas:</strong> Cria branches padronizadas a partir de work items do Azure DevOps/Jira e inspeciona diffs de arquivos.</li>
              </ul>
              <button
                onClick={handleOpenMcpDocs}
                className="px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary rounded-lg text-xs font-semibold transition-colors flex items-center space-x-2 w-fit cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Ver Catálogo Completo das {MCP_TOOL_COUNT} Ferramentas e Prompts</span>
              </button>
            </div>
            
            <div className="pt-2 border-t border-border/50">
              <span className="font-semibold text-foreground block text-xs text-primary">Com o app instalado (pasta do release):</span>
              <p className="mb-2">
                O Setup já instala o servidor pronto em <code className="font-mono text-primary font-semibold">resources\mcp</code>, dentro da pasta do app (por padrão <code className="font-mono text-primary">%LOCALAPPDATA%\Programs\Hub Manager</code>), sem precisar do código-fonte nem de Node.js: o launcher usa o próprio <code className="font-mono text-primary">Hub Manager.exe</code>. Registre no Claude Code (Prompt de Comando):
              </p>
              <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-muted font-mono text-2xs text-primary border border-border/60 mb-2">
                <code className="break-all">{MCP_ADD_COMMAND}</code>
                <button
                  onClick={() => copyToClipboard(MCP_ADD_COMMAND, 'cmd-mcp-add-faq')}
                  className="p-1 hover:text-foreground transition-colors cursor-pointer shrink-0"
                  title="Copiar comando"
                >
                  {copiedItem === 'cmd-mcp-add-faq' ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="mb-2">
                No VS Code/Copilot e no Antigravity, use <code className="font-mono text-primary">"command": "cmd"</code> com <code className="font-mono text-primary">"args": ["/c", "C:\\Users\\SEU_USUARIO\\AppData\\Local\\Programs\\Hub Manager\\resources\\mcp\\dev-manager-mcp.cmd"]</code>. Instalou em outra pasta? Use o caminho dela: o launcher acha o <code className="font-mono text-primary">Hub Manager.exe</code> duas pastas acima. O <code className="font-mono text-primary">LEIA-ME.txt</code> do release traz os exemplos completos. A versão portátil não traz o MCP em pasta fixa: use o Setup.
              </p>
            </div>

            <McpSafetyNote copyToClipboard={copyToClipboard} copiedItem={copiedItem} copyKey="cmd-mcp-readonly-faq" />

            <div className="pt-2 border-t border-border/50">
              <span className="font-semibold text-foreground block text-xs text-primary">A partir do código-fonte (Claude Code):</span>
              <p className="mb-2">
                O servidor roda localmente via stdio utilizando Node.js/tsx (mesmo mecanismo do app, sem portas HTTP expostas):
              </p>
              <div className="flex items-center justify-between p-2 rounded-lg bg-muted font-mono text-2xs text-primary border border-border/60">
                <code>npm run mcp</code>
                <button
                  onClick={() => copyToClipboard('npm run mcp', 'cmd-mcp-faq')}
                  className="p-1 hover:text-foreground transition-colors cursor-pointer"
                  title="Copiar comando"
                >
                  {copiedItem === 'cmd-mcp-faq' ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'mcp-guia-uso',
      question: 'Guia do MCP: como usar no dia a dia e preciso deixar o Hub aberto?',
      category: 'Integração & MCP',
      tags: ['mcp', 'guia', 'hub aberto', 'app aberto', 'ferramentas', 'não aparece', 'copilot', 'vscode', 'intellij', 'claude', 'apm', 'stdio'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Preciso deixar o Hub aberto?</span>
            <p>
              <strong className="text-foreground">Na maioria das ferramentas, não.</strong> A IDE inicia o servidor sozinha, em segundo plano, quando você abre o chat do assistente (o launcher roda o <code className="font-mono text-primary">Hub Manager.exe</code> só como motor, sem abrir janela) e o encerra junto com a IDE. Ele lê as mesmas configurações do app (<code className="font-mono text-primary">%APPDATA%\dev-manager</code>), então conexões de banco, Jira, caminhos e demais dados precisam ter sido salvos antes pelo Hub.
            </p>
            <p>
              <strong className="text-foreground">Exceção: traces (APM) e Percurso do lote.</strong> As ferramentas <code className="font-mono text-primary">apm_*</code> e as de trace de integração consultam o receptor OpenTelemetry, que vive no app desktop (ou no <code className="font-mono text-primary">npm run server</code>). Com o Hub fechado elas respondem <em>"Nenhum receptor APM do Hub Manager está ativo"</em>: abra o Hub e deixe o receptor ligado para receber os spans.
            </p>
          </div>

          <div className="pt-2 border-t border-border/50">
            <span className="font-semibold text-foreground block text-xs text-primary mb-1">Passo a passo</span>
            <ol className="list-decimal pl-4 space-y-1">
              <li>Instale o Hub pelo <strong className="text-foreground">Setup</strong> (versão 1.103.1 ou mais nova). O MCP já vem em <code className="font-mono text-primary">resources\mcp</code>, dentro da pasta do app; a versão portátil não serve.</li>
              <li>Registre o servidor: no Claude Code, use o comando da pergunta anterior; no VS Code/Copilot e no IntelliJ, aponte o <code className="font-mono text-primary">mcp.json</code> para <code className="font-mono text-primary">cmd /c</code> + o caminho do <code className="font-mono text-primary">dev-manager-mcp.cmd</code>.</li>
              <li><strong className="text-foreground">Reinicie a IDE</strong> e, no Copilot, abra o chat em modo <strong className="text-foreground">Agent</strong> (no modo Ask/Chat simples as ferramentas não são usadas).</li>
              <li>Confira se conectou: no Claude Code, <code className="font-mono text-primary">/mcp</code>; no VS Code, o ícone de ferramentas do chat ou <em>MCP: List Servers</em>; no IntelliJ, a lista de ferramentas do chat. Deve aparecer <code className="font-mono text-primary">dev-manager</code> com {MCP_TOOL_COUNT} tools.</li>
              <li>Peça em linguagem natural, por exemplo: <em>"Compile o projeto X com Maven e confira se os bundles subiram"</em> ou <em>"Mostre os traces com erro dos últimos 15 minutos"</em> (este último com o Hub aberto).</li>
            </ol>
          </div>

          <div className="pt-2 border-t border-border/50">
            <span className="font-semibold text-foreground block text-xs text-primary mb-1">Não aparece nenhuma ferramenta do Hub?</span>
            <ul className="list-disc pl-4 space-y-1">
              <li>O caminho do <code className="font-mono text-primary">.cmd</code> no <code className="font-mono text-primary">mcp.json</code> não existe. Teste no Prompt de Comando: <code className="font-mono text-primary">"%LOCALAPPDATA%\Programs\Hub Manager\resources\mcp\dev-manager-mcp.cmd"</code>. Deve ficar parado e mostrar só <em>"Servidor conectado via stdio"</em>; Ctrl+C sai.</li>
              <li>Caminho antigo (<code className="font-mono text-primary">C:\DevManager\mcp</code> ou <code className="font-mono text-primary">tsx src/mcp/index.ts</code>) de uma instalação anterior: troque pelo caminho novo.</li>
              <li>No VS Code a chave raiz do JSON é <code className="font-mono text-primary">servers</code>; no Claude Code e no Antigravity é <code className="font-mono text-primary">mcpServers</code>.</li>
              <li>A IDE não foi reiniciada depois de editar o arquivo, ou o Copilot não está em modo Agent.</li>
              <li>Hub instalado antes da 1.103.1: não traz o MCP embutido. Atualize pelo Setup.</li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'mcp-intellij-setup',
      question: 'Como configurar e conectar o servidor MCP no IntelliJ IDEA (GitHub Copilot e JetBrains AI)?',
      category: 'Integração & MCP',
      tags: ['mcp', 'intellij', 'copilot', 'github copilot', 'ai assistant', 'jetbrains', 'configuracao', 'mcp.json', 'stdio'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Você pode conectar o servidor MCP do Hub Manager ao <strong className="text-foreground">IntelliJ IDEA</strong> tanto pelo <strong className="text-foreground">GitHub Copilot Chat</strong> (modo Agent) quanto pelo <strong className="text-foreground">JetBrains AI Assistant</strong> ou pelo plugin <strong className="text-foreground">Continue</strong>.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-3 shadow-xs">
            <div>
              <span className="font-semibold text-foreground block text-xs text-primary mb-1">Método 1: GitHub Copilot no IntelliJ IDEA</span>
              <p className="mb-2">
                Crie ou edite o arquivo <code className="font-mono text-primary font-semibold">.mcp.json</code> (ou <code className="font-mono text-primary font-semibold">mcp.json</code>) na raiz do projeto aberto na IDE com a seguinte configuração:
              </p>
              <div className="relative p-2.5 rounded-lg bg-muted font-mono text-2xs text-foreground border border-border/60 overflow-x-auto">
                <pre>{`{
  "mcpServers": {
    "dev-manager": {
      "command": "npx.cmd",
      "args": [
        "tsx",
        "C:/caminho/para/winthor-dev-manager/src/mcp/index.ts"
      ],
      "cwd": "C:/caminho/para/winthor-dev-manager"
    }
  }
}`}</pre>
                <button
                  onClick={() =>
                    copyToClipboard(
                      JSON.stringify(
                        {
                          mcpServers: {
                            'dev-manager': {
                              command: 'npx.cmd',
                              args: ['tsx', 'C:/caminho/para/winthor-dev-manager/src/mcp/index.ts'],
                              cwd: 'C:/caminho/para/winthor-dev-manager'
                            }
                          }
                        },
                        null,
                        2
                      ),
                      'snippet-mcp-copilot'
                    )
                  }
                  className="absolute right-2 top-2 p-1.5 bg-card/80 hover:bg-card text-foreground rounded-md border border-border transition-colors cursor-pointer"
                  title="Copiar JSON"
                >
                  {copiedItem === 'snippet-mcp-copilot' ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-border/50">
              <span className="font-semibold text-foreground block text-xs text-primary mb-1">Método 2: JetBrains AI Assistant (Nativo - 2025.1+)</span>
              <ol className="list-decimal pl-4 space-y-1 text-2xs">
                <li>No IntelliJ IDEA, abra as configurações: <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono text-2xs text-foreground font-bold shadow-2xs">Ctrl+Alt+S</kbd>.</li>
                <li>Navegue até <strong className="text-foreground">Tools &gt; AI Assistant &gt; Model Context Protocol (MCP)</strong>.</li>
                <li>Clique no botão <strong className="text-foreground">+</strong> (Add Server):
                  <ul className="list-disc pl-4 mt-1 space-y-0.5">
                    <li><strong className="text-foreground">Type:</strong> STDIO</li>
                    <li><strong className="text-foreground">Name:</strong> <code className="font-mono text-primary">dev-manager</code></li>
                    <li><strong className="text-foreground">Command:</strong> <code className="font-mono text-primary">npx.cmd</code> (ou <code className="font-mono text-primary">npm.cmd</code>)</li>
                    <li><strong className="text-foreground">Arguments:</strong> <code className="font-mono text-primary">tsx src/mcp/index.ts</code> (ou <code className="font-mono text-primary">run mcp</code>)</li>
                    <li><strong className="text-foreground">Working Directory:</strong> pasta raiz do winthor-dev-manager</li>
                  </ul>
                </li>
                <li>Clique em <strong className="text-foreground">Apply</strong> e <strong className="text-foreground">OK</strong>. As ferramentas surgirão automaticamente no chat do assistente!</li>
              </ol>
            </div>

            <div className="pt-2 border-t border-border/50 bg-warning/5 p-2 rounded-lg border border-warning/20">
              <span className="font-semibold text-warning block text-xs mb-0.5">⚠️ Dica Essencial para Windows:</span>
              <p className="text-2xs">
                No Windows, sempre utilize <code className="font-mono text-foreground font-bold">npx.cmd</code> ou <code className="font-mono text-foreground font-bold">npm.cmd</code> no campo <code className="font-mono text-foreground">command</code>. Executar apenas <code className="font-mono text-foreground">npx</code> sem extensão faz o subprocesso do IntelliJ acusar erro de arquivo não encontrado (<code className="font-mono text-warning">CreateProcess error=2</code>).
              </p>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'mcp-vscode-setup',
      question: 'Como configurar e conectar o servidor MCP no Visual Studio Code (VS Code & Copilot)?',
      category: 'Integração & MCP',
      tags: ['mcp', 'vscode', 'vs code', 'copilot', 'github copilot', 'agent mode', 'cline', 'roo code', 'mcp.json', 'stdio'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            No <strong className="text-foreground">Visual Studio Code (VS Code)</strong>, você pode utilizar o servidor MCP do Hub Manager tanto com o <strong className="text-foreground">GitHub Copilot Chat</strong> (no modo <em>Agent</em>) quanto com extensões agênticas como <strong className="text-foreground">Cline</strong>, <strong className="text-foreground">Roo Code</strong> ou <strong className="text-foreground">Continue</strong>.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-3 shadow-xs">
            <div>
              <span className="font-semibold text-foreground block text-xs text-primary mb-1">Método 1: GitHub Copilot Chat (Arquivo .vscode/mcp.json)</span>
              <p className="mb-2">
                O VS Code com GitHub Copilot Chat suporta servidores MCP diretamente pelo arquivo de configuração de workspace. Crie a pasta <code className="font-mono text-primary font-semibold">.vscode</code> na raiz do projeto e dentro dela o arquivo <code className="font-mono text-primary font-semibold">mcp.json</code>:
              </p>
              <div className="relative p-2.5 rounded-lg bg-muted font-mono text-2xs text-foreground border border-border/60 overflow-x-auto">
                <pre>{`{
  "servers": {
    "dev-manager": {
      "type": "stdio",
      "command": "npx.cmd",
      "args": [
        "tsx",
        "C:/caminho/para/winthor-dev-manager/src/mcp/index.ts"
      ],
      "cwd": "C:/caminho/para/winthor-dev-manager"
    }
  }
}`}</pre>
                <button
                  onClick={() =>
                    copyToClipboard(
                      JSON.stringify(
                        {
                          servers: {
                            'dev-manager': {
                              type: 'stdio',
                              command: 'npx.cmd',
                              args: ['tsx', 'C:/caminho/para/winthor-dev-manager/src/mcp/index.ts'],
                              cwd: 'C:/caminho/para/winthor-dev-manager'
                            }
                          }
                        },
                        null,
                        2
                      ),
                      'snippet-mcp-vscode'
                    )
                  }
                  className="absolute right-2 top-2 p-1.5 bg-card/80 hover:bg-card text-foreground rounded-md border border-border transition-colors cursor-pointer"
                  title="Copiar JSON para VS Code"
                >
                  {copiedItem === 'snippet-mcp-vscode' ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="mt-2 text-2xs">
                💡 <em>Dica:</em> Se o projeto aberto no VS Code for o próprio Hub Manager, você também pode usar <code className="font-mono text-primary font-semibold">{'${workspaceFolder}'}/src/mcp/index.ts</code>.
              </p>
            </div>

            <div className="pt-2 border-t border-border/50">
              <span className="font-semibold text-foreground block text-xs text-primary mb-1">Como acionar no GitHub Copilot Chat do VS Code:</span>
              <ol className="list-decimal pl-4 space-y-1 text-2xs">
                <li>Abra o Copilot Chat (<kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono text-2xs text-foreground font-bold shadow-2xs">Ctrl+Alt+I</kbd>).</li>
                <li>Selecione o modo <strong className="text-foreground">Agent</strong> (ou digite <code className="font-mono text-primary">@agent</code> no campo de mensagem).</li>
                <li>No campo de chat, clique no ícone de ferramentas / anexos (🛠️) para conferir que as {MCP_TOOL_COUNT} tools do <code className="font-mono text-primary">dev-manager</code> estão ativas.</li>
                <li>Envie sua solicitação diretamente (ex.: <em>"Faça o clean install (pulando testes) do projeto atual e instale a feature no Karaf. No final, confirme se ela ficou ativa."</em>).</li>
              </ol>
            </div>

            <div className="pt-2 border-t border-border/50">
              <span className="font-semibold text-foreground block text-xs text-primary mb-1">Método 2: Extensões Cline / Roo Code / Continue</span>
              <ul className="list-disc pl-4 space-y-1 text-2xs">
                <li>
                  <strong className="text-foreground">Cline / Roo Code:</strong> Abra a aba da extensão, clique em ⚙️ (Configurações) ➔ aba <strong>MCP Servers</strong> ➔ clique em <em>"Edit MCP Settings"</em> e adicione a chave <code className="font-mono text-primary">"mcpServers"</code> com o comando <code className="font-mono text-primary">npx.cmd</code>.
                </li>
                <li>
                  <strong className="text-foreground">Continue.dev:</strong> Adicione no arquivo <code className="font-mono text-primary">%USERPROFILE%\\.continue\\config.json</code> dentro do array <code className="font-mono text-primary">"mcpServers"</code>.
                </li>
              </ul>
            </div>

            <div className="pt-2 border-t border-border/50 bg-warning/5 p-2 rounded-lg border border-warning/20">
              <span className="font-semibold text-warning block text-xs mb-0.5">⚠️ Dica Windows:</span>
              <p className="text-2xs">
                No Windows, utilize sempre <code className="font-mono text-foreground font-bold">npx.cmd</code> ou <code className="font-mono text-foreground font-bold">npm.cmd</code> no campo <code className="font-mono text-foreground">command</code>. Isso impede que o VS Code falhe com erro de <code className="font-mono text-warning">spawn ENOENT</code> ao inicializar o servidor em segundo plano.
              </p>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'mcp-karaf-maven-deploy',
      question: 'Como pedir para a IA (Copilot no IntelliJ/VS Code ou Claude) fazer Clean Install Maven e Deploy da Feature no Karaf?',
      category: 'Integração & MCP',
      tags: ['mcp', 'copilot', 'karaf', 'clean install', 'maven', 'deploy', 'feature', 'prompt', 'exemplo', 'verify', 'active', 'intellij', 'vscode', 'vs code'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Com o MCP conectado no IntelliJ IDEA, VS Code (Copilot/Cline) ou Claude Code, você pode solicitar o ciclo completo de build Maven e publicação de features OSGi no Apache Karaf em uma única frase em linguagem natural.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-3 shadow-xs">
            <div>
              <span className="font-semibold text-foreground block text-xs text-primary mb-1">Exemplo de Prompt Recomendado (Testado e Aprovado):</span>
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-primary/10 text-foreground font-medium text-xs">
                <span>"Faça o clean install (pulando testes) do projeto atual e instale a feature no Karaf. No final, confirme se ela ficou ativa."</span>
                <button
                  onClick={() =>
                    copyToClipboard(
                      'Faça o clean install (pulando testes) do projeto atual e instale a feature no Karaf. No final, confirme se ela ficou ativa.',
                      'prompt-deploy-karaf'
                    )
                  }
                  className="p-1 hover:text-primary transition-colors cursor-pointer shrink-0 ml-2"
                  title="Copiar prompt"
                >
                  {copiedItem === 'prompt-deploy-karaf' ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5 text-primary" />}
                </button>
              </div>
            </div>

            <div>
              <span className="font-semibold text-foreground block text-xs text-primary mb-1">Como a IA orquestra os passos nos bastidores:</span>
              <ol className="list-decimal pl-4 space-y-1.5 text-2xs">
                <li>
                  <strong className="text-foreground">Compilação Maven:</strong> A IA dispara <code className="font-mono text-primary font-semibold">mvn clean install -DskipTests</code> (ou chama <code className="font-mono text-primary font-semibold">karaf_run_maven_build</code>) no diretório do projeto e aguarda o <code className="font-mono text-success font-bold">BUILD SUCCESS</code>.
                </li>
                <li>
                  <strong className="text-foreground">Injeção no Karaf:</strong> Invoca a ferramenta <code className="font-mono text-primary font-semibold">karaf_exec_command</code> do Hub Manager para executar <code className="font-mono text-primary">feature:repo-add mvn:.../features.xml</code> e <code className="font-mono text-primary">feature:install &lt;nome-da-feature&gt;</code> via <code className="font-mono text-primary">client.bat</code>.
                </li>
                <li>
                  <strong className="text-foreground">Verificação Pós-Deploy:</strong> Invoca a ferramenta <code className="font-mono text-primary font-semibold">karaf_verify_bundle</code> para validar <code className="font-mono text-primary">feature:list -i</code> e <code className="font-mono text-primary">bundle:list</code>, confirmando que a feature passou para o estado <strong className="text-success font-bold">Started (Ativa)</strong>.
                </li>
              </ol>
            </div>

            <div className="pt-2 border-t border-border/50">
              <span className="font-semibold text-foreground block text-xs text-primary mb-1">Outros Exemplos de Prompts Úteis para o Chat da IA:</span>
              <ul className="list-disc pl-4 space-y-1 text-2xs">
                <li><em className="text-foreground">"Verifique se o Apache Karaf está rodando antes de iniciar o deploy."</em> (Chama <code className="font-mono text-primary">karaf_is_running</code>)</li>
                <li><em className="text-foreground">"Liste os bundles que estão com status de falha ou problema de fiação no Karaf."</em> (Chama <code className="font-mono text-primary">karaf_detect_wiring_conflicts</code>)</li>
                <li><em className="text-foreground">"Verifique o status do meu ambiente, mate qualquer processo na porta 8181 e inicie a IDE."</em> (Chama <code className="font-mono text-primary">env_check_ports</code> e <code className="font-mono text-primary">env_batch_kill_processes</code>)</li>
                <li><em className="text-foreground">"Consulte as últimas 50 linhas do arquivo karaf.log e resuma se há exceções recentes."</em> (Chama <code className="font-mono text-primary">karaf_get_log</code> ou <code className="font-mono text-primary">logs_read_last_lines</code>)</li>
              </ul>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'database-backup-custom',
      question: 'Como configurar e personalizar backups de banco de dados (especialmente Oracle 11g/12c/19c)?',
      category: 'Banco de Dados & Backup',
      tags: ['backup', 'oracle', 'expdp', 'exp', '11g', '19c', 'dump', 'cron', 'retenção', 'postgres', 'mysql'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            A <strong className="text-foreground">Central de Backup &amp; Restauração</strong> (aba Banco de Dados) suporta os utilitários nativos de exportação do Oracle, PostgreSQL e MySQL, além de um modo flexível de <strong className="text-foreground">Comando Personalizado</strong>.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Destaques Oracle:</span>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong className="text-foreground">Oracle 11g / 12c (Data Pump):</strong> Requer os parâmetros <code className="font-mono text-primary font-semibold">VERSION=11.2</code> e <code className="font-mono text-primary font-semibold">EXCLUDE=STATISTICS</code> para compatibilidade.
              </li>
              <li>
                <strong className="text-foreground">Oracle Remoto / Docker (exp clássico):</strong> Quando você não tem acesso à pasta física <code className="font-mono text-primary font-semibold">DATA_PUMP_DIR</code> no servidor remoto, use o utilitário clássico <code className="font-mono text-primary font-semibold">exp</code>, que salva o <code className="font-mono text-primary">.dmp</code> diretamente na sua estação de trabalho local.
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'database-edit-grid',
      question: 'Como inserir, editar ou excluir linhas de uma tabela sem escrever SQL na mão?',
      category: 'Banco de Dados & Backup',
      tags: ['insert', 'update', 'delete', 'editar', 'inserir', 'excluir', 'grid', 'planilha', 'linha', 'célula', 'chave primária'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Clique numa tabela na barra lateral do Database Studio para abrir um <code className="font-mono text-primary">SELECT * FROM</code> simples — quando o resultado vem exatamente desse tipo de consulta (uma única tabela, sem JOIN/agregação), a grade de resultados exibe o selo <strong className="text-foreground">"Editável"</strong> e passa a funcionar como uma planilha:
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <ul className="list-disc pl-4 space-y-1">
              <li><strong className="text-foreground">Nova linha:</strong> botão na barra da grade abre uma linha em branco no topo — preencha e confirme (✓) para inserir.</li>
              <li><strong className="text-foreground">Editar célula:</strong> duplo-clique no valor, digite o novo valor e pressione Enter (ou clique fora para confirmar). Digite <code className="font-mono text-primary">[NULL]</code> para gravar nulo.</li>
              <li><strong className="text-foreground">Excluir linha:</strong> botão direito na linha → "Excluir linha".</li>
            </ul>
          </div>
          <p>
            A edição usa a <strong className="text-foreground">chave primária</strong> da tabela (via metadados já lidos pelo navegador de colunas) para montar o <code className="font-mono text-primary">WHERE</code> do UPDATE/DELETE. Tabelas sem chave primária definida caem no fallback de usar todas as colunas da linha como condição — funciona na maioria dos casos, mas pode afetar mais de uma linha se houver registros duplicados. Resultado de consultas com JOIN, agregação ou múltiplas tabelas continua somente leitura (não há como saber de qual tabela cada linha veio); para esses casos, use o editor SQL com INSERT/UPDATE/DELETE manual, que sempre esteve disponível.
          </p>
        </div>
      )
    },
    {
      id: 'oracle-statement-tracer',
      question: 'Como descobrir qual SQL outro sistema executou no Oracle (Statement Tracer)?',
      category: 'Banco de Dados & Backup',
      tags: ['tracer', 'statement', 'oracle', 'v$session', 'v$sql', 'sql_id', 'sessão', 'captura', 'rastrear', 'winthor'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            A aba <strong className="text-foreground">Statement Tracer</strong> do Database Studio acompanha a atividade do Oracle consultando <code className="font-mono text-primary">v$session</code> e <code className="font-mono text-primary">v$sql</code> em intervalos. Serve para descobrir que SQL uma rotina ou API rodou sem precisar ligar trace no servidor.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Passo a passo:</span>
            <ol className="list-decimal pl-4 space-y-1">
              <li>Selecione uma conexão <strong className="text-foreground">Oracle</strong> na barra lateral do Banco de Dados e abra a aba <strong className="text-foreground">Statement Tracer</strong>.</li>
              <li>Escolha o intervalo (2s, 5s, 10s ou 30s) e clique em <strong className="text-foreground">Iniciar Captura</strong>.</li>
              <li>Vá até o outro sistema (rotina WinThor, API no Karaf etc.) e dispare a ação. A captura continua mesmo se você trocar de aba ou de página no Hub Manager.</li>
              <li>Volte e veja a <strong className="text-foreground">Linha do tempo</strong> (cada troca de SQL por sessão, com SID/SERIAL, schema, programa e módulo) ou a lista <strong className="text-foreground">SQL capturado</strong> (instruções distintas por <code className="font-mono text-primary">SQL_ID</code>, com número de execuções). Os filtros por schema e por texto ajudam a achar a sua sessão.</li>
            </ol>
            <p className="pt-1">
              A captura para sozinha depois de <strong className="text-foreground">30 minutos</strong>. O usuário da conexão precisa ter permissão de leitura nas views <code className="font-mono text-primary">v$session</code>/<code className="font-mono text-primary">v$sql</code> (ex.: <code className="font-mono text-primary">SELECT_CATALOG_ROLE</code>); sem isso, o painel mostra o erro do Oracle.
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'oracle-bind-capture-tracer',
      question: 'Como inspecionar os parâmetros (binds) passados nas queries do Oracle e evitar o log:set trace root no Karaf?',
      category: 'Banco de Dados & Backup',
      tags: ['binds', 'parametros', 'tracer', 'oracle', 'v$sql_bind_capture', 'sql interpolado', 'karaf', 'trace root', 'oratrace', 'winthor'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O <strong className="text-foreground">Statement Tracer</strong> do Hub Manager agora captura automaticamente os valores dos parâmetros passados nas instruções SQL (<code className="font-mono text-primary">v$sql_bind_capture</code>), eliminando a necessidade de habilitar <code className="font-mono text-primary font-bold">log:set trace root</code> no Karaf ou depender de utilitários externos como o <em>Statement Tracer for Oracle (OraTracer.exe)</em>.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2.5 shadow-xs">
            <div>
              <span className="font-semibold text-foreground block text-xs text-primary mb-1">
                Por que evitar o "log:set trace root" no Karaf?
              </span>
              <p>
                Ativar o nível <code className="font-mono text-primary">TRACE</code> em todo o contêiner OSGi satura o log com milhares de linhas internas do framework por segundo, degrada a performance da JVM, enche o disco e torna difícil achar a query que você procura. Consultar <code className="font-mono text-primary">v$sql_bind_capture</code> direto no Oracle lê apenas os parâmetros reais gravados no cursor da query (<code className="font-mono text-primary">SQL_ID</code>) com zero impacto nos logs do servidor.
              </p>
            </div>
            <div className="pt-2 border-t border-border/50">
              <span className="font-semibold text-foreground block text-xs text-primary mb-1">
                Como inspecionar e rodar o SQL pronto:
              </span>
              <ol className="list-decimal pl-4 space-y-1">
                <li>No <strong>Statement Tracer</strong>, selecione qualquer query na tabela para abrir o inspetor inferior.</li>
                <li>Na aba <strong>Parâmetros (Binds)</strong>, veja a posição (<code className="font-mono text-primary">:1</code>, <code className="font-mono text-primary">:NOME</code>), o tipo do dado (VARCHAR2, NUMBER, DATE, etc.) e o valor exato capturado.</li>
                <li>O Hub Manager formata e interpola os valores no SQL automaticamente, tratando aspas, datas e números.</li>
                <li>Clique em <strong>"Usar no Editor"</strong> para abrir a query já pronta no Editor SQL do DB Studio, ou <strong>"Copiar SQL"</strong> para colar onde precisar.</li>
              </ol>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 'apm-connect',
      question: 'Como envio traces do Karaf/WinThor para a tela APM & Traces?',
      category: 'APM & Traces',
      tags: ['apm', 'traces', 'opentelemetry', 'otel', 'otlp', '4318', 'javaagent', 'telemetria', 'latência', 'span'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O Hub Manager traz um receptor <strong className="text-foreground">OpenTelemetry (OTLP/HTTP, JSON ou Protobuf)</strong> embutido, que escuta por padrão na porta <code className="font-mono text-primary font-semibold">4318</code>. Os spans recebidos alimentam o <strong className="text-foreground">Dashboard</strong> (vazão, latências p50/p95/p99, taxa de erros, % do tempo em banco, endpoints e queries lentas) e o <strong className="text-foreground">Traces Explorer</strong> (waterfall, atributos, SQL, stacktrace e divisão do tempo entre banco, chamadas externas e aplicação). Métricas e logs OTLP não são coletados, só traces.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Karaf iniciado pelo Hub:</span>
            <p>
              Coloque o <code className="font-mono text-primary font-semibold">opentelemetry-javaagent.jar</code> na pasta <code className="font-mono text-primary">bin</code> do Karaf e ative a opção <strong className="text-foreground">"Ativar Telemetria APM (OpenTelemetry Java Agent) ao iniciar o Karaf"</strong> em <strong className="text-foreground">Configurações → Apache Karaf</strong> ou em <strong className="text-foreground">APM &amp; Traces → Como Conectar</strong> — desligado por padrão, para não poluir o log do Karaf nem adicionar overhead quando você não estiver inspecionando traces. Com a opção ligada, o agente é anexado e exporta para a porta configurada a cada start pelo Hub Manager. Para scripts externos (ex.: <code className="font-mono text-primary">winthor.bat</code>), copie o comando pronto na mesma tela.
            </p>
            <span className="font-semibold text-foreground block pt-1 text-xs text-primary">Porta ocupada?</span>
            <p>
              Se outro coletor (OTel Collector, Jaeger, SigNoz) já usa a 4318, o receptor fica inativo e a tela avisa. Troque a porta em <strong className="text-foreground">Como Conectar</strong>: a nova porta é aberta antes de fechar a atual, então o receptor em uso não cai se a nova estiver ocupada. O Karaf passa a exportar para ela no próximo start.
            </p>
            <span className="font-semibold text-foreground block pt-1 text-xs text-primary">Teste rápido:</span>
            <p>
              A aba <strong className="text-foreground">cURL</strong> de Como Conectar envia um span de exemplo para conferir se o receptor está recebendo.
            </p>
            <span className="font-semibold text-foreground block pt-1 text-xs text-primary">Nome do serviço:</span>
            <p>
              O campo <strong className="text-foreground">Nome do serviço</strong> em Como Conectar define o <code className="font-mono text-primary">otel.service.name</code> anexado pelo Hub (padrão genérico <code className="font-mono text-primary">karaf-app</code>) — use o nome real da sua aplicação para identificá-la no Dashboard e nos filtros por serviço.
            </p>
          </div>
          {onNavigate && (
            <button
              onClick={() => onNavigate('apm')}
              className="px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary rounded-lg text-xs font-semibold transition-colors flex items-center space-x-2 w-fit cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Abrir APM &amp; Traces</span>
            </button>
          )}
        </div>
      )
    },
    {
      id: 'apm-waterfall-and-slow-queries',
      question: 'Como funciona o gráfico Waterfall e a detecção de chamadas e queries lentas no APM?',
      category: 'APM & Traces',
      tags: ['apm', 'waterfall', 'régua', 'http', 'java', 'jdbc', 'gargalo', 'queries lentas', 'endpoints', 'top lentos'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O <strong className="text-foreground">Traces Explorer</strong> decompõe automaticamente cada requisição em uma régua de tempo visual dividida em 3 camadas semânticas essenciais:
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Régua de Tempo Visual (Time Budget):</span>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong className="text-info">Requisição HTTP:</strong> tempo gasto em I/O de rede, filtros de servlet e recepção/despacho do servidor web.
              </li>
              <li>
                <strong className="text-primary">Processamento Java:</strong> tempo gasto em regras de negócio, transformações de dados e handlers OSGi dentro do Apache Karaf.
              </li>
              <li>
                <strong className="text-warning">Queries JDBC no banco:</strong> tempo dedicado a consultas e comandos SQL executados no Oracle/PostgreSQL.
              </li>
            </ul>
            <span className="font-semibold text-foreground block pt-1 text-xs text-primary">Detecção de Consultas e Endpoints Lentos:</span>
            <p>
              O sistema detecta automaticamente chamadas com duração elevada (&gt;400ms ou &gt;1s) e exibe o badge <code className="font-mono text-warning font-bold">⚡ Lenta</code> diretamente nos spans do Waterfall. Na barra de filtros e no Dashboard, use os botões rápidos <strong className="text-foreground">Top Lentos</strong>, <strong className="text-foreground">🗄️ Queries Lentas</strong>, <strong className="text-foreground">🌐 Endpoints Lentos</strong> ou ordene por <strong className="text-foreground">Mais Lentos</strong> em 1 clique.
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'winthor-start',
      question: 'Como as rotinas do WinThor abrem já autenticadas (WinThor Start e WTA)?',
      category: 'Catálogo de Rotinas',
      tags: ['winthor', 'winthor start', 'wta', 'datasnap', '9195', '8889', 'rotinas', 'login', 'token'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Quando o serviço local <strong className="text-foreground">WinThor Start</strong> (<code className="font-mono text-primary">http://localhost:9195</code>) está ativo, o Catálogo de Rotinas abre executáveis (<code className="font-mono text-primary">.EXE</code>, <code className="font-mono text-primary">.PC</code>) por ele, já com contexto autenticado e sem precisar do menu do WinThor aberto. O badge no topo do Catálogo mostra se o serviço está disponível.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong className="text-foreground">Login no WTA:</strong> o Hub Manager se autentica no portal WinThor Anywhere para obter token, matrícula e dados de banco da sessão.
              </li>
              <li>
                <strong className="text-foreground">Payload fixo:</strong> se o login falhar, usa o payload de sessão salvo como contingência.
              </li>
              <li>
                <strong className="text-foreground">Sem o serviço:</strong> cai para execução direta do executável ou para o launcher customizado.
              </li>
            </ul>
            <p>
              Configure em <strong className="text-foreground">Configurações → Rotinas WinThor → Integração WinThor Start (DataSnap) &amp; WTA</strong>. As portas 9195 e 8889 aparecem nas portas monitoradas.
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'delphi-build-pipeline',
      question: 'Como compilar um projeto Delphi pelo Hub Manager e publicar o executável?',
      category: 'Catálogo de Rotinas',
      tags: ['delphi', 'build', 'msbuild', 'dproj', 'rsvars', 'compilar', 'pipeline', 'publicar', 'bak', 'rad studio'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            No <strong className="text-foreground">Catálogo de Rotinas</strong>, clique em <strong className="text-foreground">Build Delphi</strong>. O app procura as instalações do RAD Studio (cada versão do Delphi aparece pelo nome) e os arquivos <code className="font-mono text-primary">.dproj</code> dentro da <strong className="text-foreground">Pasta de projetos</strong> das Configurações.
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong className="text-foreground">Compilar:</strong> roda o MSBuild com o <code className="font-mono text-primary">rsvars.bat</code> escolhido e lista os erros (clique em um erro para copiar arquivo, linha e mensagem).</li>
            <li><strong className="text-foreground">Pipeline completo:</strong> encerra o <code className="font-mono text-primary">.exe</code> em execução, compila, copia o executável para a pasta de publicação (guardando a versão anterior como <code className="font-mono text-primary">.bak</code>) e o abre. Se a compilação falhar, nada é publicado nem aberto.</li>
          </ul>
          <p>
            Se nenhuma instalação for detectada, informe o caminho do <code className="font-mono text-primary">rsvars.bat</code> (em <code className="font-mono text-primary">...\Embarcadero\Studio\&lt;versão&gt;\bin</code>). O executável só é achado e publicado quando a saída do projeto fica dentro da pasta dele.
          </p>
        </div>
      )
    },
    {
      id: 'routine-launch-eftype',
      question: 'Por que ao abrir uma rotina aparecia erro "spawn EFTYPE" e como funciona o lançamento seguro?',
      category: 'Catálogo de Rotinas',
      tags: ['spawn', 'eftype', 'rotina', 'delphi', 'uac', 'winthor start', 'timeout', 'execução', 'contingência'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            No Windows, o erro <code className="font-mono text-primary font-semibold">spawn EFTYPE</code> (código do sistema <code className="font-mono text-primary">ERROR_BAD_EXE_FORMAT</code>) ocorria quando um processo era invocado via chamada direta da API do sistema sem shell em situações onde o executável exigia elevação UAC (Administrador), continha travas temporárias de antivírus ou quando havia concorrência prematura com o WinThor Start.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Melhorias implementadas:</span>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong className="text-foreground">Lançador Seguro Windows:</strong> Todas as rotinas e aplicativos agora utilizam delegação ao Shell do Windows (<code className="font-mono text-primary">cmd /c start</code>), respeitando o diretório de trabalho (<code className="font-mono text-primary">cwd</code>) indispensável para carregar DLLs e arquivos INI das rotinas Delphi, além de suportar elevação UAC e scripts transparentemente.
              </li>
              <li>
                <strong className="text-foreground">Timeouts Estendidos &amp; Sem Concorrência:</strong> O tempo limite de espera pelo WinThor Start foi ampliado de 3s para 8s. Se a requisição expirar ou o serviço responder com erro, o Hub Manager não dispara um processo concorrente às cegas, prevenindo contenção e travamento de arquivos.
              </li>
              <li>
                <strong className="text-foreground">Contingência com 1 Clique:</strong> Caso o WinThor Start demore ou retorne erro, o botão <strong className="text-foreground">"Tentar abrir direto (sem autenticação)"</strong> surge instantaneamente no banner de feedback para abrir a rotina localmente de forma isolada.
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'secrets-encryption',
      question: 'As senhas e tokens que salvo nas Configurações ficam em texto puro no disco?',
      category: 'Segurança & Configurações',
      tags: ['senha', 'segredo', 'token', 'criptografia', 'aes', 'config.json', 'api key', 'segurança'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Não. Senhas de banco, senha do Karaf, token pessoal do Azure DevOps (PAT), tokens do Confluence/Jira, API keys de provedores de IA, credenciais de webhooks e das camadas da Integração ponta a ponta ficam <strong className="text-foreground">criptografados (AES-256-GCM)</strong> no <code className="font-mono text-primary">config.json</code>.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-1.5 shadow-xs">
            <p>
              A chave é gerada na primeira execução e fica no arquivo <code className="font-mono text-primary">.secrets.key</code>, ao lado do <code className="font-mono text-primary">config.json</code>. <strong className="text-foreground">Copiar o config.json para outra máquina sem essa chave faz os segredos serem perdidos</strong>: será preciso digitá-los de novo.
            </p>
            <p>
              Por segurança contra vazamentos, a interface e a API nunca devolvem as senhas em texto puro: os campos exibem a indicação <strong className="text-success">"Senha salva e protegida"</strong>. Ao editar uma conexão de banco ou o Karaf, <strong className="text-foreground">deixe o campo em branco para manter a senha atual</strong>, ou digite uma nova para alterá-la. Se você trocar o Host ou a Porta de uma conexão, digite a senha novamente por segurança para evitar redirecionamento de credenciais.
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'karaf-offline-deploy',
      question: 'Por que o deploy avisa "Karaf / OSGi offline (porta SSH fechada)" ou falha com "Failed to get the session"?',
      category: 'Deploy & Pipelines',
      tags: ['karaf', 'osgi', 'deploy', 'client.bat', 'failed to get the session', 'ssh', '8101', 'offline', 'pipeline'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Para comandos Karaf (<code className="font-mono text-primary font-semibold">feature:repo-add</code>, <code className="font-mono text-primary font-semibold">feature:install</code>, <code className="font-mono text-primary font-semibold">bundle:*</code>), o Hub Manager valida previamente se o contêiner OSGi está rodando e escutando na porta SSH (padrão <code className="font-mono text-primary font-semibold">8101</code>).
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-1.5 shadow-xs">
            <p>
              O script oficial <code className="font-mono text-primary">client.bat</code> do Windows frequentemente retorna código de saída <code className="font-mono text-primary">0</code> mesmo ao exibir a mensagem de erro <code className="font-mono text-primary">"Failed to get the session."</code> quando o Karaf não está ativo.
            </p>
            <p>
              A verificação prévia do Hub Manager impede que você gaste tempo esperando compilações Maven lentas (<code className="font-mono text-primary">mvn clean install</code>) para depois falhar no deploy, e garante que falhas de conexão SSH não sejam mascaradas como falso sucesso.
            </p>
            <p className="pt-1">
              <strong>Como resolver:</strong> Inicie o Karaf pelo botão <strong className="text-foreground">Iniciar Karaf Embutido</strong> no banner de alerta da tela de Deploy, pela tela de <strong className="text-foreground">Ambiente Dev</strong>, ou adicione uma etapa que inicie o serviço/script Karaf antes dos comandos no seu perfil.
            </p>
          </div>
        </div>
      )
    },
    {
      id: 'whats-new-and-changelog',
      question: 'Como consultar o que mudou na versão atual e navegar pelas versões anteriores (Changelog)?',
      category: 'Sistema & Geral',
      tags: ['versão', 'changelog', 'novidades', 'atualização', 'histórico', 'releases', 'notas'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O Hub Manager traz um modal interativo de <strong className="text-foreground">Novidades da Versão</strong> que é exibido automaticamente após uma atualização e pode ser reaberto a qualquer momento.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Como acessar e navegar:</span>
            <ul className="list-disc pl-4 space-y-1.5">
              <li>
                <strong className="text-foreground">Badge no Header:</strong> Clique diretamente na etiqueta de versão (<code className="font-mono text-primary font-bold">v{appInfo?.appVersion || BUNDLED_APP_VERSION}</code>) no topo esquerdo do Hub para abrir o modal.
              </li>
              <li>
                <strong className="text-foreground">Navegação entre releases:</strong> No cabeçalho do modal, utilize os botões rápidos <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono font-bold">&lt;</kbd> e <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono font-bold">&gt;</kbd> (ou os atalhos <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono font-bold">Alt + ←</kbd> e <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono font-bold">Alt + →</kbd>) para folhear versão a versão.
              </li>
              <li>
                <strong className="text-foreground">Seletor Dropdown:</strong> Clique no seletor com o nome da versão para buscar e pular diretamente para qualquer release anterior com data de lançamento.
              </li>
              <li>
                <strong className="text-foreground">Histórico Completo:</strong> Alterne para a opção <em>"Ver Histórico Completo"</em> para rolar por todas as versões registradas do projeto.
              </li>
              <li>
                <strong className="text-foreground">Aba Sobre:</strong> Na Central de Ajuda → Sobre &amp; Diagnóstico, o botão <em>"Ver Changelog"</em> também abre este mesmo leitor com todas as versões estruturadas.
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'quality-hub-qa-po',
      question: 'O que é o módulo de Qualidade & Homologação (QA Hub) e como ele auxilia QAs e Product Owners?',
      category: 'Qualidade & Homologação',
      tags: ['qa', 'qualidade', 'testes', 'po', 'homologação', 'cenários', 'prontidão', 'checklist', 'bugs'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O módulo <strong className="text-foreground">Qualidade &amp; Homologação (QA Hub)</strong> marca a expansão do Hub Manager além do desenvolvimento puro, fornecendo uma área dedicada para analistas de qualidade (QA) e donos de produto (PO).
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Principais recursos da 1ª etapa:</span>
            <ul className="list-disc pl-4 space-y-1.5">
              <li>
                <strong className="text-foreground">Matriz de Validação &amp; Homologação:</strong> Checklist interativo para registrar status de testes por rotina Delphi, serviço Karaf, APIs ou fluxos E2E com persistência local.
              </li>
              <li>
                <strong className="text-foreground">Prontidão (PO):</strong> Semáforo executivo com pontuação de prontidão da release (Readiness Score) e taxa de sucesso dos testes para embasar decisões de entrega.
              </li>
              <li>
                <strong className="text-foreground">Exportação de Relatório Markdown:</strong> Crie com um clique um relatório executivo formatado para compartilhar em chats (Teams, Slack) ou tarefas (Azure DevOps, Jira).
              </li>
              <li>
                <strong className="text-foreground">Integração com Ferramentas Técnicas:</strong> Atalhos diretos para inspecionar logs em tempo real, executar rotinas locais e consultar massa de dados no banco durante o teste.
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'how-to-configure-quality-sources',
      question: 'Como configurar as origens de dados de qualidade (Zephyr Scale, Zephyr Squad, Jira e Azure DevOps)?',
      category: 'Qualidade & Homologação',
      tags: ['zephyr', 'jira', 'azure test plans', 'configuração', 'token', 'qa', 'testes', 'homologação', 'api'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            As fontes externas de casos de teste, planos de homologação e defeitos são configuradas na aba <strong className="text-foreground">Qualidade &amp; QA</strong> das Configurações do Hub.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Como configurar e conectar:</span>
            <ul className="list-disc pl-4 space-y-1.5">
              <li>
                <strong className="text-foreground">Onde acessar:</strong> Abra as <em>Configurações</em> e clique na aba <em>Qualidade &amp; QA</em> (ou utilize o atalho de busca <kbd className="px-1 py-0.5 rounded bg-muted border border-border font-mono text-2xs">Ctrl+K</kbd> e digite <em>"Zephyr"</em>).
              </li>
              <li>
                <strong className="text-foreground">Templates em 1 Clique:</strong> Utilize os cards pré-configurados para <em>Zephyr Scale (Cloud)</em>, <em>Zephyr Squad / Jira Server</em>, <em>Jira Software</em> ou <em>Azure DevOps Test Plans</em>.
              </li>
              <li>
                <strong className="text-foreground">Chaves e Credenciais:</strong> Informe a URL da instância, a chave do projeto (ex.: <code className="font-mono text-primary font-bold">WIN</code>), o usuário/e-mail e o token de autenticação (Zephyr API Token, Atlassian API Token ou Azure PAT).
              </li>
              <li>
                <strong className="text-foreground">Segurança dos Segredos:</strong> Todos os tokens de QA são gravados no disco criptografados com <strong className="text-foreground">AES-256-GCM</strong> e nunca são expostos em texto plano na interface.
              </li>
              <li>
                <strong className="text-foreground">Teste de Conectividade:</strong> Clique no botão <em>"Testar"</em> no card da fonte para verificar a validade dos parâmetros antes de salvar.
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'docker-container-groups-and-batch',
      question: 'Como criar grupos de containers para subir vários de uma vez e usar ações em lote?',
      category: 'Containers & Docker',
      tags: ['containers', 'docker', 'grupos', 'lote', 'batch', 'subir', 'iniciar', 'parar', 'sequência', 'delay'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O gerenciador de <strong className="text-foreground">Containers (Docker)</strong> permite agrupar múltiplos containers em conjuntos nomeados (ex.: <em>"Stack Backend"</em>, <em>"Bancos de Dados"</em>, <em>"Serviços de Mensageria"</em>) para inicialização ou parada sequencial com apenas um clique:
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Como criar e gerenciar grupos:</span>
            <ul className="list-disc pl-4 space-y-1.5">
              <li>
                <strong className="text-foreground">Painel Superior de Grupos:</strong> No topo da tela de Containers, visualize todos os grupos cadastrados com o status em tempo real (ex.: <code className="font-mono text-success font-bold">3/3 rodando</code> ou <code className="font-mono text-warning font-bold">1/3</code>). Clique em <strong className="text-success">Subir Grupo</strong> para iniciar todos os containers do conjunto ou em <strong className="text-foreground">Parar</strong> para interrompê-los.
              </li>
              <li>
                <strong className="text-foreground">Criação Rápida por Seleção em Lote:</strong> Marque a caixa de seleção (checkbox) nos cards dos containers desejados. Na barra flutuante que surge no rodapé, clique em <strong className="text-foreground">"Criar Grupo (N)"</strong> para abrir o modal com os containers já pré-selecionados.
              </li>
              <li>
                <strong className="text-foreground">Configuração com Delays e Ordem:</strong> No modal do grupo, você pode buscar e selecionar livremente qualquer container do Docker/WSL, reordenar a sequência de subida e definir um tempo de espera (warm-up) opcional em segundos entre eles (útil quando um serviço depende de outro já ativo, como Kafka ou Oracle).
              </li>
              <li>
                <strong className="text-foreground">Ações em Lote Instantâneas:</strong> Com múltiplos containers selecionados, a barra de lote permite também <strong className="text-success">Subir Selecionados</strong>, <strong className="text-danger">Parar Selecionados</strong> ou <strong className="text-warning">Reiniciar Selecionados</strong> sem precisar criar um grupo fixo.
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'docker-container-filters-logs-console',
      question: 'Como achar um container entre muitos, ler o log sem o DEBUG/TRACE e rodar comandos sem sair do Hub?',
      category: 'Containers & Docker',
      tags: ['containers', 'docker', 'filtro', 'ambiente', 'logs', 'trace', 'debug', 'console', 'exec', 'comandos', 'karaf', 'tabela'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Encontrar o container:</span>
            <ul className="list-disc pl-4 space-y-1.5">
              <li>
                A barra de filtros fica fixa no topo da lista: texto, estado (<strong className="text-foreground">Com problema</strong> = reiniciando ou parado com erro), tipo (Oracle, WTA, WSH) e ambiente. Tecle <code className="font-mono text-primary">/</code> para buscar e <code className="font-mono text-primary">Esc</code> para limpar.
              </li>
              <li>
                O ambiente vem do nome: <code className="font-mono text-primary">oracle-develop</code>, <code className="font-mono text-primary">wta-develop</code> e <code className="font-mono text-primary">wsh-develop</code> são o ambiente <strong className="text-foreground">develop</strong>. Com <strong className="text-foreground">Por ambiente</strong>, cada seção tem Subir (banco, WTA, WSH) e Parar (na ordem inversa).
              </li>
              <li>
                A tabela compacta mostra um container por linha; com 8 ou mais ela já é o padrão. "Selecionar todos" age só no que o filtro mostra.
              </li>
            </ul>
          </div>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Logs:</span>
            <ul className="list-disc pl-4 space-y-1.5">
              <li>
                Clique em <strong className="text-foreground">Ocultar DEBUG/TRACE</strong> para achar os ERROR de um WTA em TRACE. Linhas de stack trace seguem o nível da linha de erro.
              </li>
              <li>
                Busque com destaque e navegue com Enter / Shift+Enter, escolha a janela (5 min, 1 h, hoje) e até 5.000 linhas. <strong className="text-foreground">Live</strong> acompanha o log em tempo real no app desktop e reconecta quando o container reinicia.
              </li>
              <li>
                O escudo copia as linhas mostradas com senhas e tokens mascarados, para colar em chamado.
              </li>
            </ul>
          </div>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Console:</span>
            <ul className="list-disc pl-4 space-y-1.5">
              <li>
                Na aba <strong className="text-foreground">Console</strong> os comandos rodam com <code className="font-mono text-primary">docker exec</code>, sem terminal interativo (até 60 s e 2 MB de saída). Para vim ou sqlplus interativo use o Terminal externo.
              </li>
              <li>
                As sugestões mudam com o tipo do container (ex.: <strong className="text-foreground">Falhas no Karaf</strong> no WTA, <strong className="text-foreground">Sessões</strong> no Oracle). Leitura roda com um clique; o que altera o container pede confirmação.
              </li>
              <li>
                Comando livre só no app desktop. Pelo navegador e pelo MCP só rodam as sugestões de leitura.
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'integration-batch-trace-send-step',
      question: 'Como saber se um lote chegou do WinThor ao PDV e onde ele parou?',
      category: 'Integração & MCP',
      tags: ['rastreio', 'lote', 'wsh', 'pdvsync', 'ch', 'pdv', 'winthor', 'envio', 'integracao', 'ponta a ponta', 'pcintegracaocore'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Em <strong className="text-foreground">Integração ponta a ponta</strong>, o rastreio de lote mostra cada etapa, do WinThor até o PDV. A etapa <strong className="text-foreground">Envio ao lote</strong> lê o que o WSH gravou no Oracle do WinThor (tabela <code className="font-mono text-primary">PCINTEGRACAOCORE</code>):
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <ul className="list-disc pl-4 space-y-1.5">
              <li><strong className="text-success">Verde:</strong> os itens foram integrados e o CH respondeu com sucesso.</li>
              <li><strong className="text-warning">Amarelo:</strong> o CH aceitou os itens, mas o WSH ainda não gravou a confirmação final (status 11).</li>
              <li><strong className="text-danger">Vermelho:</strong> algum item foi recusado pelo CH; a resposta do CH aparece no detalhe da etapa.</li>
              <li><strong className="text-foreground">Cinza:</strong> não há item de envio desse lote no período, ou a conexão Oracle do WinThor não está escolhida em Configurações.</li>
            </ul>
          </div>
          <p>
            As consultas de status que o próprio WSH faz para o lote não contam como envio; aparecem como nota na etapa.
          </p>
        </div>
      )
    },
    {
      id: 'qa-regression-suite-runner',
      question: 'Como funciona o Validador Regressivo (QA Studio) para checagem de dados e asserções no Oracle?',
      category: 'Qualidade & Homologação',
      tags: ['qa', 'regressivo', 'oracle', 'asserções', 'json', 'pdv', 'jira', 'validação', 'mississauga', 'winthor', 'tabelas'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O <strong className="text-foreground">Validador Regressivo (QA Studio)</strong> automatiza a conferência de dados gravados nas tabelas do WinThor após transações via PDV ou APIs de integração:
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Fluxo de Trabalho:</span>
            <ul className="list-disc pl-4 space-y-1.5">
              <li>
                <strong className="text-foreground">Seleção do Cenário &amp; Banco:</strong> Selecione a conexão Oracle desejada e o cenário de homologação (ex.: <em>Venda PDV — Integração WSH Mississauga</em>, <em>Cancelamento de Venda</em>, <em>Kits e Cestas</em>).
              </li>
              <li>
                <strong className="text-foreground">Entrada de Dados (JSON / Binds):</strong> Cole o payload JSON da API ou PDV: ele já preenche parâmetros como <code className="font-mono text-primary font-bold">:codFilial</code> e <code className="font-mono text-primary font-bold">:numCupom</code>.
              </li>
              <li>
                <strong className="text-foreground">Execução Automatizada:</strong> O sistema executa cada query SQL na ordem, repassa variáveis extraídas entre passos (ex.: <code className="font-mono text-primary font-bold">NUMTRANSVENDA</code>) e compara os resultados com o esperado.
              </li>
              <li>
                <strong className="text-foreground">Regras de Asserção:</strong> Suporta validações por JSONPath (<code className="font-mono text-primary font-bold">$.vlTotal</code>), valores literais, <code className="font-mono text-primary font-bold">&lt;S&gt;</code> (preenchido), <code className="font-mono text-primary font-bold">&lt;N&gt;</code> (vazio/nulo) e <code className="font-mono text-primary font-bold">&lt;0&gt;</code> (zero).
              </li>
              <li>
                <strong className="text-foreground">Exportação em 1 Clique para Jira:</strong> Informe o código da issue (ex.: <code className="font-mono text-primary font-bold">PROJ-123</code>; campo opcional) e clique em <strong className="text-foreground">"Copiar Markdown (Jira)"</strong> para gerar a tabela de evidências pronta para o ticket.
              </li>
              <li>
                <strong className="text-foreground">Pasta Dedicada de Templates:</strong> Novos templates podem ser criados, editados, duplicados, importados ou exportados em JSON diretamente na pasta dedicada (<code className="font-mono text-foreground font-bold">qa-templates/</code>).
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'qa-regression-templates-guide',
      question: 'Como criar, configurar e exportar templates de teste no Validador Regressivo Oracle?',
      category: 'Qualidade & Homologação',
      tags: ['qa', 'qualidade', 'regressivo', 'templates', 'oracle', 'asserções', 'exportar', 'importar', 'json', 'binds'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Os <strong className="text-foreground">Templates de Regressivo</strong> são especificações declarativas em formato <code className="font-mono text-primary font-bold">.json</code> que automatizam a conferência de dados gravados nas tabelas do WinThor após rotinas, operações de PDV ou integrações via API:
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Estrutura &amp; Uso Prático:</span>
            <ul className="list-disc pl-4 space-y-1.5">
              <li>
                <strong className="text-foreground">Parâmetros de Bind no SQL:</strong> Escreva queries com parâmetros nomeados (ex.: <code className="font-mono text-primary font-bold">SELECT * FROM PCNFSAID WHERE CODFILIAL = :codFilial AND NUMNOTA = :numCupom</code>). Os valores vêm do JSON colado, e você pode digitar por cima; <strong className="text-success">"Mapear Binds"</strong> volta aos valores do JSON.
              </li>
              <li>
                <strong className="text-foreground">Tipos de Asserção Disponíveis:</strong>
                <ul className="list-circle pl-4 mt-1 space-y-1">
                  <li><strong className="text-foreground">JSONPath (jsonPath):</strong> Compara a coluna com um campo do payload JSON (ex.: <code className="font-mono text-primary font-bold">$.vlTotal</code>).</li>
                  <li><strong className="text-foreground">Literal (literal):</strong> Compara contra um valor fixo esperado (ex.: <code className="font-mono text-primary font-bold">"1"</code>, <code className="font-mono text-primary font-bold">"S"</code>).</li>
                  <li><strong className="text-foreground">Preenchido (&lt;S&gt;):</strong> Garante que a coluna não é nula/vazia (chaves, sequences, datas).</li>
                  <li><strong className="text-foreground">Vazio / Nulo (&lt;N&gt;):</strong> Garante que a coluna não foi preenchida indevidamente.</li>
                  <li><strong className="text-foreground">Zero (&lt;0&gt;):</strong> Valida se o campo numérico gravado é exatamente 0.</li>
                  <li><strong className="text-foreground">Regex (regex):</strong> Valida máscaras e formatos (ex.: chave NFe com 44 dígitos).</li>
                </ul>
              </li>
              <li>
                <strong className="text-foreground">Exportação Individual e em Lote:</strong>
                Na tela do Validador clique em <strong className="text-foreground">"Exportar Template"</strong> para baixar o arquivo <code className="font-mono text-primary font-bold">.json</code> pronto para versionar no Git ou compartilhar. No Gerenciador use <strong className="text-foreground">"Exportar Todos"</strong> para backup completo em lote.
              </li>
              <li>
                <strong className="text-foreground">Importação Fácil:</strong> Use o botão <strong className="text-foreground">"Importar JSON"</strong> no Gerenciador de Templates para carregar cenários compartilhados pela equipe: um template ou o arquivo do <strong className="text-foreground">"Exportar Todos"</strong>. Se já existir um com o mesmo identificador, o Hub pergunta antes de substituir.
              </li>
              <li>
                <strong className="text-foreground">Guia Completo na Interface:</strong> Clique no botão <strong className="text-foreground">"Como Usar"</strong> com ícone de ajuda no topo do Validador ou Gerenciador para abrir o modal interativo com fluxo visual e exemplo de JSON pronto para copiar.
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'taut-cypress-automation',
      question: 'Como funciona a integração com o projeto TAUT (Cypress) para testes de API?',
      category: 'Qualidade & Homologação',
      tags: ['taut', 'cypress', 'prefixo', 'chave', 'qa', 'tags', 'esteira', 'critico', 'zephyr', 'coverage', 'intake', 'csv'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O <strong className="text-foreground">Hub Manager</strong> integra com o seu projeto de testes Cypress (pasta definida em <strong className="text-foreground">Configurações &gt; Qualidade &amp; QA</strong> ou detectada automaticamente: <code className="font-mono text-primary font-bold">taut*</code>, <code className="font-mono text-primary font-bold">cypress-tests</code>, <code className="font-mono text-primary font-bold">cypress</code> ou <code className="font-mono text-primary font-bold">e2e-tests</code>) na aba <strong className="text-foreground">Qualidade (Alt+Q) &gt; Automação TAUT (Cypress)</strong>:
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Recursos Integrados:</span>
            <ul className="list-disc pl-4 space-y-1.5">
              <li>
                <strong className="text-foreground">Sincronização de .env:</strong> Botão de 1 clique que atualiza as variáveis <code className="font-mono text-primary">ORACLE_USER</code>, <code className="font-mono text-primary">ORACLE_PASSWORD</code> e <code className="font-mono text-primary">ORACLE_CONNECT_STRING</code> do TAUT com base na conexão Oracle ativa no Hub Manager.
              </li>
              <li>
                <strong className="text-foreground">Disparador por Tags (@cypress/grep):</strong> Seleção visual de meta-tags (<code className="font-mono text-success">esteira</code>, <code className="font-mono text-danger">critico</code>, <code className="font-mono text-info">regressao</code>, <code className="font-mono text-warning">-develop</code>) e serviços WTA (<code className="font-mono text-primary">winthor-pedido-venda</code>, <code className="font-mono text-primary">winthor-tributacao</code>, etc.) com streaming dos logs do Cypress em tempo real.
              </li>
              <li>
                <strong className="text-foreground">Auditoria de Cobertura Zephyr Scale:</strong> Cruza os cenários dos arquivos CSV da pasta <code className="font-mono text-foreground font-bold">Insumo/</code> com os testes implementados em <code className="font-mono text-foreground font-bold">cypress/e2e/api/</code>, calculando o percentual e apontando testes pendentes. Sem nenhum CSV em <code className="font-mono text-foreground font-bold">Insumo/</code> a porcentagem não é calculada (não há universo de cenários para comparar). As chaves reconhecidas seguem o padrão <code className="font-mono text-foreground font-bold">ABC-T123</code>; para restringir a um projeto, preencha o <strong className="text-foreground">Prefixo das chaves de cenário Zephyr</strong> (ex.: <code className="font-mono text-foreground font-bold">PROJ-T</code>) em Configurações &gt; Diretórios &amp; IDE.
              </li>
              <li>
                <strong className="text-foreground">Orquestrador de Intake CSV (IA):</strong> Lê o CSV do Zephyr, valida a chave do cenário, o endpoint, a coluna Serviço e a existência de cenários de contrato e negativo, e gera o bloco estruturado e o plano de implementação pronto para copiar ou passar para a IA.
              </li>
              <li>
                <strong className="text-foreground">Tools MCP:</strong> As ferramentas <code className="font-mono text-primary">taut_*</code> permitem que assistentes de IA disparem os testes, auditem cobertura e criem novos specs sem sair do chat.
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'oracle-tnsnames-integration',
      question: 'Como utilizar o arquivo tnsnames.ora para buscar e preencher conexões Oracle?',
      category: 'Banco de Dados & Backups',
      tags: ['tnsnames', 'tns', 'oracle', 'tnsnames.ora', 'tns_admin', 'conexao', 'sid', 'service name', 'database'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O Hub Manager permite importar aliases e configurações de rede diretamente de um arquivo <strong className="text-foreground font-mono">tnsnames.ora</strong> para acelerar a criação de conexões Oracle:
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Como configurar e usar:</span>
            <ol className="list-decimal pl-4 space-y-1.5">
              <li>
                <strong className="text-foreground">Configurações do App:</strong> Em <strong>Configurações &gt; Backup &amp; Banco de Dados</strong>, preencha o campo <em>"Arquivo de Configuração (tnsnames.ora)"</em> com o caminho do arquivo (ex.: <code className="font-mono text-primary font-semibold">C:\oracle\product\11.2.0\dbhome_1\network\admin\tnsnames.ora</code>).
              </li>
              <li>
                <strong className="text-foreground">Modal Nova Conexão:</strong> No DB Studio (<kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono text-2xs text-foreground font-bold shadow-2xs">Alt+2</kbd>), clique em <strong>+ Nova Conexão</strong> e selecione o tipo <strong>Oracle</strong>.
              </li>
              <li>
                <strong className="text-foreground">Seletor TNS Integrado:</strong> O painel <em>"Buscar no tnsnames.ora"</em> lista todas as entradas encontradas no arquivo com Host, Porta e Service Name/SID. Basta selecionar um alias no dropdown para preencher o formulário na hora.
              </li>
              <li>
                <strong className="text-foreground">TNS_ADMIN Automático:</strong> O Hub Manager também injeta a pasta do arquivo como variável de ambiente <code className="font-mono text-primary font-semibold">TNS_ADMIN</code> e configura o diretório de rede do Oracle Thick Client (<code className="font-mono text-primary">configDir</code>), garantindo compatibilidade total com os drivers da Oracle.
              </li>
            </ol>
          </div>
        </div>
      )
    },
    {
      id: 'db-grid-resize-and-copy',
      question: 'Como redimensionar colunas e visualizar ou copiar valores grandes (JSON, CLOB) na grade de resultados do Database Studio?',
      category: 'Banco de Dados & Backups',
      tags: ['grid', 'database', 'colunas', 'redimensionar', 'copiar', 'json', 'clob', 'visualizador', 'tamanho', 'db studio'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            A grade de resultados do <strong className="text-foreground">Database Studio (Alt+2)</strong> permite inspecionar e extrair dados tabulares com facilidade:
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Recursos da Grade de Resultados:</span>
            <ul className="list-disc pl-4 space-y-1.5">
              <li>
                <strong className="text-foreground">Redimensionamento Livre de Colunas:</strong> Passe o mouse sobre a borda direita do cabeçalho de qualquer coluna e arraste para ajustar a largura desejada. Um duplo-clique no divisor expande a coluna automaticamente.
              </li>
              <li>
                <strong className="text-foreground">Cópia Rápida de Valores:</strong> Clique em qualquer célula para copiar imediatamente seu conteúdo com notificação toast de confirmação. Se preferir selecionar apenas parte do texto com o cursor do mouse, a seleção manual é respeitada sem sobreposição.
              </li>
              <li>
                <strong className="text-foreground">Visualizador de Célula Completa:</strong> Dê um duplo-clique em qualquer célula de consulta ou clique com o botão direito e selecione <strong className="text-foreground">"Ver valor completo..."</strong> para abrir o modal dedicado de inspeção, com formatação JSON automática, quebra de linha opcional e contagem de caracteres.
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'api-studio-postman-and-winthor-auth',
      question: 'Como funciona o API Studio (Postman integrado) e a Autenticação Automática WinThor?',
      category: 'Desenvolvimento & Entrega',
      tags: ['api studio', 'postman', 'http', 'rest', 'winthor', 'login', 'token', 'autenticação', 'coleções', 'variáveis'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O <strong className="text-foreground">API Studio (Alt+9)</strong> é o cliente HTTP completo embutido no Hub para você testar rotinas, microsserviços e APIs do WinThor sem precisar de ferramentas externas pesadas:
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-2 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Recursos do API Studio:</span>
            <ul className="list-disc pl-4 space-y-1.5">
              <li>
                <strong className="text-foreground">Importação do Postman (.json):</strong> Clique em <em>"Postman"</em> na barra lateral para importar coleções completas (v2.1 e v2.0) com pastas, rotas, corpos JSON, query params e exemplos em 1 clique.
              </li>
              <li>
                <strong className="text-foreground">Autenticação WinThor Nativa:</strong> Configure o seu usuário e senha no seletor de Ambiente (<kbd className="px-1 py-0.5 rounded bg-muted font-mono text-2xs">LOGIN</kbd> e <kbd className="px-1 py-0.5 rounded bg-muted font-mono text-2xs">SENHA</kbd>) e clique em <strong>"Autenticar no WinThor"</strong>. O sistema realiza o login contra <code className="font-mono text-primary">/winthor/autenticacao/v1/login</code>, extrai o <code className="font-mono text-primary font-bold">accessToken</code> e injeta automaticamente nas requisições da coleção.
              </li>
              <li>
                <strong className="text-foreground">Variáveis Dinâmicas:</strong> Suporte a interpolação estilo <code className="font-mono text-primary font-bold">{'{{host}}'}</code>, <code className="font-mono text-primary font-bold">{'{{port}}'}</code>, <code className="font-mono text-primary font-bold">{'{{TOKEN}}'}</code> e geradores dinâmicos como <code className="font-mono text-primary font-bold">{'{{$randomInt}}'}</code>, <code className="font-mono text-primary font-bold">{'{{$timestamp}}'}</code> e <code className="font-mono text-primary font-bold">{'{{$uuid}}'}</code>.
              </li>
              <li>
                <strong className="text-foreground">Monaco Editor Integrado:</strong> Edição de payloads com destaque sintático, formatação automática (<em>Beautify JSON</em>) e visualizador de respostas com métricas de tempo (ms) e tamanho.
              </li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'usage-metrics',
      question: 'O que é a contagem de uso ("Meu uso"), o que ela registra e como desligar ou apagar?',
      category: 'Segurança & Configurações',
      tags: ['uso', 'métricas', 'contagem', 'privacidade', 'telemetria', 'meu uso', 'histórico', 'apagar', 'impacto'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            O Hub Manager conta, <strong className="text-foreground">somente nesta máquina</strong>, quantas vezes você executou cada automação, quanto tempo ela levou e se terminou com sucesso. Serve para mostrar o impacto da ferramenta e decidir o que melhorar. <strong className="text-foreground">Nada sai do seu computador.</strong>
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-1.5 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">O que fica de fora:</span>
            <ul className="list-disc pl-4 space-y-1">
              <li>SQL, nomes de banco, schema ou tabela, e caminhos de pastas e arquivos.</li>
              <li>Perguntas e respostas do Assistente IA.</li>
              <li>Senhas, tokens, nome e e-mail. A instalação tem só um identificador aleatório.</li>
            </ul>
          </div>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-1.5 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Onde ver, desligar e apagar:</span>
            <ul className="list-disc pl-4 space-y-1">
              <li>Abra <strong className="text-foreground">Configurações → Uso & privacidade</strong> e desça até o painel <strong className="text-foreground">Meu uso</strong> para ver as execuções por módulo, por semana e as ações mais usadas.</li>
              <li>O interruptor <strong className="text-foreground">Contagem de uso</strong> liga e desliga o registro; como as demais configurações, vale ao clicar em <strong className="text-foreground">Salvar</strong>.</li>
              <li><strong className="text-foreground">Apagar histórico</strong> remove todas as contagens desta máquina (o identificador aleatório é mantido).</li>
              <li>Uso pela interface, pela API REST e pelo MCP é somado no mesmo módulo. Peça a uma IA: <em>"Quantas vezes usei o pipeline nos últimos 30 dias?"</em> (tool <code className="font-mono text-primary">usage_get_summary</code>).</li>
            </ul>
          </div>
        </div>
      )
    },
    {
      id: 'ai-usage-limit',
      question: 'Como ver o consumo de tokens da IA e definir um teto de uso por motor?',
      category: 'Segurança & Configurações',
      tags: ['ia', 'tokens', 'teto', 'limite', 'custo', 'gasto', 'consumo', 'llm', 'byok', 'bloqueio', 'preço'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Cada chamada de IA que passa pelo Hub (tela, API REST e MCP) tem seus tokens somados <strong className="text-foreground">só nesta máquina</strong>: data, motor, modelo, origem e quantidade. <strong className="text-foreground">Prompt, resposta e chave nunca são gravados.</strong>
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-1.5 shadow-xs">
            <ul className="list-disc pl-4 space-y-1">
              <li>Em <strong className="text-foreground">Configurações → Uso & privacidade → Uso de IA (tokens)</strong>: totais de 7 dias, 30 dias ou tudo, por provedor, modelo e origem. O cartão de cada motor em <strong className="text-foreground">Configurações → IA &amp; LLM</strong> mostra o resumo dos últimos 30 dias.</li>
              <li>Em <strong className="text-foreground">Sliders (editar motor) → Teto de uso</strong> defina tokens por dia e por mês. Vazio = sem teto. Aos 80% o Hub avisa; ao atingir, bloqueia as chamadas a esse motor com uma mensagem dizendo qual teto estourou e como ajustar.</li>
              <li>Os campos de preço por milhão de tokens são opcionais e digitados por você (o Hub não traz tabela de preços); só com eles aparece o custo estimado.</li>
              <li>Com a <strong className="text-foreground">Contagem de uso</strong> desligada nada é registrado e o teto não é aplicado.</li>
            </ul>
          </div>
          <p>
            <strong className="text-foreground">Atenção:</strong> o contador só enxerga o que passa pelo Hub. O limite de gastos do painel do provedor continua sendo a proteção real.
          </p>
        </div>
      )
    },
    {
      id: 'usage-impact',
      question: 'Como o "tempo economizado" é calculado e por que parte dele aparece como estimativa?',
      category: 'Segurança & Configurações',
      tags: ['tempo economizado', 'impacto', 'horas', 'economia', 'linha de base', 'tempo manual', 'estimativa', 'csv', 'meu impacto'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Em <strong className="text-foreground">Configurações → Uso & privacidade → Meu impacto</strong> o Hub Manager calcula:{' '}
            <strong className="text-foreground">usos com sucesso × o tempo que você levava à mão − o tempo real no app</strong>. Falhas não contam e o resultado nunca é negativo. O cálculo é feito por dia e por automação; um uso lento no mesmo dia compensa parte da economia dos rápidos, então o número tende a ficar abaixo do real, nunca acima.
          </p>
          <div className="p-3 rounded-xl bg-card/80 border border-border space-y-1.5 shadow-xs">
            <span className="font-semibold text-foreground block text-xs text-primary">Confirmado × estimado:</span>
            <ul className="list-disc pl-4 space-y-1">
              <li>O app não sabe quanto tempo <em>você</em> levava à mão. Enquanto você não informar, usa um <strong className="text-foreground">tempo padrão</strong>, que é só uma estimativa inicial.</li>
              <li>Na tabela, informe os minutos de cada automação. A economia calculada com o que você informou aparece como <strong className="text-foreground">confirmada</strong>; a calculada com o padrão, como <strong className="text-foreground">estimada</strong>.</li>
              <li>
                Na <strong className="text-foreground">tela de início</strong>, o Hub pergunta uma vez por visita quanto tempo você levava à mão na automação mais usada que ainda está no padrão.{' '}
                <strong className="text-foreground">Salvar</strong> grava na hora; <strong className="text-foreground">Agora não</strong> não pergunta mais sobre aquela automação (o valor continua editável na tabela).
              </li>
              <li>Zerar o tempo de uma automação zera a economia dela. O botão de restaurar volta ao padrão.</li>
              <li>A mudança vale ao clicar em <strong className="text-foreground">Salvar</strong>; a tela mostra o efeito na hora.</li>
            </ul>
          </div>
          <p>
            <strong className="text-foreground">Exportar CSV</strong> baixa a tabela com a origem do tempo de cada linha (padrão ou informado, e a data). Para citar números em relatórios ou inscrições, use o que está <em>confirmado</em> e diga que é uma estimativa sua. Pelo MCP, a tool <code className="font-mono text-primary">usage_get_impact</code> responde "quanto tempo economizei neste mês?".
          </p>
        </div>
      )
    },
    ...getModulesFaq(onNavigate),
    ...getRoleFaq(onNavigate),
    ...getTabsFaq(),
    ...getRemoteControlFaq(onNavigate),
    ...getLogsFaq(onNavigate),
    ...getKnowledgeBaseFaq(),
    ...getRoutineDependenciesFaq(),
    ...getIntegrationTraceFaq(onNavigate),
    ...getAuthLockoutFaq(),
    ...getApiScenarioFaq(),
    ...getScenarioEvidenceFaq(),
    ...getZephyrEvidenceFaq(),
    ...getZephyrPublishFaq(),
    ...getIssueRunFaq(),
    ...getTestCompleteFaq(),
    ...getHttpMcpFaq(),
    ...getDeployCancellationFaq(onNavigate),
    ...getInfrVersionFaq(),
    ...getUpdateFaq(handleOpenLink),
    ...getStartScreenFaq(),
    ...getTokensFaq()
  ];
}

export function getKeyboardShortcuts(debugPort: number) {
  return [
    { key: 'Alt + 1', desc: 'Acessar "Ambiente Dev" (serviços e automação)', category: 'Navegação' },
    { key: 'Alt + 2', desc: 'Acessar "Banco de Dados" (SQL Runner Oracle, MySQL, Postgres)', category: 'Navegação' },
    { key: 'Alt + 3', desc: 'Acessar "Containers" (Gerenciador de Containers Docker)', category: 'Navegação' },
    { key: 'Alt + 4', desc: 'Acessar "Deploy" (Perfis Karaf OSGi, Docker & Scripts)', category: 'Navegação' },
    { key: 'Alt + 5', desc: 'Acessar "Git & Azure DevOps" (Branches, Commits e PRs)', category: 'Navegação' },
    { key: 'Alt + 6', desc: 'Acessar "Catálogo de Rotinas" (Executáveis Delphi .exe/.pc)', category: 'Navegação' },
    { key: 'Alt + 7', desc: 'Acessar "Documentação" (Busca Semântica RAG com IA)', category: 'Navegação' },
    { key: 'Alt + 8', desc: 'Acessar "Logs em Tempo Real" (tail -f de logs de aplicações)', category: 'Navegação' },
    { key: 'Alt + 9', desc: 'Acessar "API Studio" (Cliente HTTP REST estilo Postman, coleções e variáveis)', category: 'Navegação' },
    { key: 'Alt + 0', desc: 'Acessar "APM & Traces" (Dashboard e Traces Explorer OpenTelemetry)', category: 'Navegação' },
    { key: 'Alt + Q', desc: 'Acessar "Qualidade & Homologação" (abas agrupadas em Automação, Validação e Entrega)', category: 'Navegação' },
    { key: 'Alt + H', desc: 'Acessar esta Central de Ajuda & Launchpad do Sistema', category: 'Navegação' },
    { key: 'Ctrl + K', desc: 'Abrir o Quick Launcher (busca aproximada de ações, projetos e Configurações)', category: 'Navegação' },
    { key: 'Ctrl + `', desc: 'Abrir ou fechar o painel lateral do Terminal & Console (Karaf OSGi + abas PowerShell/CMD/Git Bash/WSL/Bash/SSH)', category: 'Terminal' },
    { key: 'Alt + ← / →', desc: 'Navegar entre versões anterior e seguinte no modal de Novidades', category: 'Navegação' },
    { key: 'Ctrl + Enter', desc: 'Enviar requisição no API Studio / Executar SQL no Database Studio', category: 'Produtividade' },
    { key: 'Shift + F9', desc: `Depuração Remota JVM no IntelliJ IDEA (Porta :${debugPort})`, category: 'Desenvolvimento' },
    { key: 'Enter', desc: 'Enviar comando na aba ativa do Terminal & Console integrado', category: 'Terminal' },
    { key: 'Ctrl + L', desc: 'Limpar o buffer de saída do terminal ativo (ou digite clear / cls)', category: 'Terminal' },
    { key: 'Ctrl + C / Esc', desc: 'Interromper comando ou diagnóstico em execução no terminal (ou botão Interromper)', category: 'Terminal' }
  ];
}
