import React from 'react';
import { Grid } from 'lucide-react';
import { ModuleBullets, ModuleCardShell, ModuleNavButton, type ModuleCardProps } from './ModuleCardShell';

export const RoutinesModuleCard: React.FC<ModuleCardProps> = ({ onNavigate }) => (
  <ModuleCardShell
    icon={<Grid className="w-4 h-4" />}
    iconBoxClass="p-2 rounded-xl bg-primary/10 text-primary"
    title="6. Catálogo de Rotinas WinThor"
    subtitle="Executáveis Delphi .exe e .pc"
    shortcut="Alt+6"
    footer={
      <ModuleNavButton
        onNavigate={onNavigate}
        target="routines"
        colorClass="bg-primary/10 hover:bg-primary/20 text-primary"
        label="Abrir Catálogo de Rotinas"
      />
    }
  >
    <ModuleBullets
      intro="Acesso instantâneo aos executáveis compilados na sua máquina:"
      checkClass="text-primary"
    >
      <span><strong>Busca Instantânea:</strong> Filtre rotinas por código numérico ou nome do executável.</span>
      <span><strong>Filtro por Módulo:</strong> Agrupamento automático por subpastas do diretório configurado.</span>
      <span><strong>Favoritos Persistidos:</strong> Fixe suas rotinas de trabalho com estrela (★) para acesso no topo.</span>
      <span><strong>WinThor Start &amp; WTA:</strong> Abre rotinas já autenticadas pelo serviço local (<code className="font-mono text-primary">:9195</code>), com monitoramento do WTA, que só precisa estar iniciado e respondendo para gerar o token da sessão (porta <code className="font-mono text-primary">:8889</code>), alerta explícito de autenticação e fallback direto.</span>
      <span><strong>Download e Atualização via CCW:</strong> Baixe rotinas oficiais com dependências diretamente da Central de Controle WinThor (<code className="font-mono text-primary">rotinaVersaoComDependencia</code>) com suporte aos ciclos modernos (37.00 padrão, 38.00, etc.), sincronização com a API de ciclos e descompactação de ZIP automática.</span>
      <span><strong>Download pelo Azure DevOps (versão liberada):</strong> A aba <em>Azure</em> lista as versões liberadas de cada rotina (releases com estágio da CCW concluído e builds do pipeline <code className="font-mono text-primary">PCSIS&lt;código&gt;</code>) e instala a escolhida, ou a que o desenvolvedor informou na issue. Para ver as releases o PAT precisa também do escopo Release (Read). Serve para rotinas do WinThor e para a 2030 (PDV, pipeline PCINF2030MG). Exige o PAT em Configurações → Azure; a organização padrão é totvstfs. Os botões <em>Todas</em>, <em>Master</em>, <em>Suporte</em> e <em>Release</em> filtram a lista por branch: só master, develop e o suporte atual aparecem, e o <em>Release</em> só dentro do período definido em Configurações → Azure (branch de suporte, branch de release e datas). <em>Mostrar todas as branches</em> desfaz o filtro. O campo <em>Buscar pela issue pai (Jira)</em> aceita a chave (WIN-1234) ou o link da issue e lista as versões citadas (como #38.0.0.172) na issue, nas subtarefas e nas vinculadas, usando o Jira de Configurações › Integrações &amp; Tokens; clicar numa versão preenche a rotina e a versão.</span>
      <span><strong>Gerenciador de Rollback (.bak):</strong> Histórico de versões anteriores com data, hora, tamanho e restauração em 1 clique com backup prévio de segurança (<code className="font-mono text-primary">_pre_rollback.bak</code>).</span>
      <span><strong>Leitura de Versão do Executável (PE Header):</strong> Inspeção de metadados binários (<code className="font-mono text-primary">FileVersion</code> / <code className="font-mono text-primary">ProductVersion</code>) exibida na lista para validação instantânea de releases.</span>
      <span><strong>Atualização em Lote (Batch Download):</strong> Atualize todas as rotinas favoritas ou módulos inteiros com um único clique e acompanhamento em tempo real.</span>
      <span><strong>Instalação Local &amp; Árvore Oficial:</strong> Atualize a partir de arquivos <code className="font-mono text-primary">.exe</code> ou <code className="font-mono text-primary">.zip</code> baixados localmente ou explore a árvore de rotinas da CCW.</span>
      <span><strong>Três áreas na mesma tela:</strong> <em>Rotinas</em> grava na pasta das rotinas, <em>Objetos de banco (814)</em> grava no banco do WTA e <em>Serviços (801)</em> grava no Karaf do WTA. Cada uma tem a lista à esquerda, o detalhe à direita e a ação em lote embaixo.</span>
      <span><strong>Objetos de banco (814):</strong> ao abrir uma rotina, o Hub confere no WTA os objetos que ela exige e oferece <em>Atualizar e abrir</em> só com o que falta. Para procurar à mão, a aba lista os objetos com a versão instalada e a disponível: cole os nomes do aviso <em>É necessário atualizar as rotinas abaixo</em>, separados por vírgula, marque e atualize, com confirmação.</span>
      <span><strong>Serviços (801):</strong> uma linha por serviço, com a versão instalada e a de destino. Antes de instalar, o Hub lê o que a versão exige, mostra as dependências que vão junto e bloqueia o que não tem versão que sirva. Depois, relê o WTA para confirmar se a versão mudou.</span>
      <span><strong>Build Delphi:</strong> O botão <em>Build Delphi</em> compila um <code className="font-mono text-primary">.dproj</code> pelo MSBuild (Delphi 10.x, 11 ou 12, detectados automaticamente), mostra erros e avisos do compilador com arquivo, linha e código e permite rodar o <em>Pipeline completo</em>: encerrar o <code className="font-mono text-primary">.exe</code> em execução, compilar, publicar numa pasta (com <code className="font-mono text-primary">.bak</code> da versão anterior) e abrir.</span>
    </ModuleBullets>
  </ModuleCardShell>
);
