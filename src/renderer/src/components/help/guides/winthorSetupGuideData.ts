// Conteúdo do guia "Montagem do ambiente WinThor" (docs/MANUAL.md). Senhas e segredos dos documentos de origem não entram aqui.

export type SetupBlock =
  | { kind: 'p'; text: string }
  | { kind: 'ol' | 'ul'; items: string[] }
  | { kind: 'code'; text: string }
  | { kind: 'note'; tone?: 'warning' | 'info'; text: string }
  | { kind: 'table'; head: string[]; rows: string[][] };

export interface SetupSection {
  id: string;
  label: string;
  title: string;
  blocks: SetupBlock[];
}

export const SETUP_GUIDE_SOURCES =
  'Baseado em três documentos do time: "Configuração inicial integração", o TDN do Winthor Smart Hub e o "Tutorial WinThor Anywhere v1.11". Senhas, client secret e tokens ficam nos documentos originais.';

export const SETUP_GUIDE_GAPS =
  'Apontar o Karaf para um banco específico não está nesses documentos, então este guia não ensina esse passo. Para o WSH, o banco é definido no dbConfig.properties (seção WSH). A instalação pelo Hub, o login que não sobe e o nível de log do Karaf (TRACE) vêm dos documentos do próprio Hub, não dos três documentos do time.';

export const SETUP_SECTIONS: SetupSection[] = [
  {
    id: 'ordem',
    label: 'Ordem',
    title: 'O que instalar e em que ordem',
    blocks: [
      {
        kind: 'ul',
        items: [
          'Windows 11 acima da versão 22 (em versão anterior, use o documento "Error PDVOMNI" do time).',
          'Oracle 11g 32 bits, WinThor versão mínima 34 e WTA versão 35.',
          'Servidor de faturamento (rotina 2099), PDV Omni, serviços do PDVSync e SiTef Demo.'
        ]
      },
      { kind: 'p', text: 'Ordem sugerida: Oracle, WinThor, WTA, SiTef, WSH com a rotina 2650, PDV Omni, 2099, PDVSync e a primeira venda.' }
    ]
  },
  {
    id: 'oracle',
    label: 'Oracle e WinThor',
    title: 'Oracle 11g por chamado e ativação do WinThor',
    blocks: [
      {
        kind: 'ol',
        items: [
          'Abra chamado em atendimento-totvs.atlassian.net e informe Oracle 11g 32 bits. O SLA é de 1 a 2 dias. A ativação do WinThor segue o mesmo caminho; a pasta dele o Hub copia (seção "WinThor pelo Hub").',
          'A instalação precisa de um backup modelo para importar. O exemplo é o ambiente MATCON: conecte por Área Remota (MSTSC) no host goisrvaplhom019 e gere o backup com DBeaver ou PL/SQL.',
          'Sem acesso ao servidor: peça no mesmo portal, para a área de segurança e acessos.'
        ]
      }
    ]
  },
  {
    id: 'wta',
    label: 'WTA',
    title: 'WTA (WinThor Anywhere)',
    blocks: [
      {
        kind: 'p',
        text: 'Requisitos: Windows 7+ ou Linux 64 bits (CentOS e Debian), 2 ou mais núcleos a 2 GHz, 8 GB de RAM disponíveis, 20 GB de disco e liberação de repo.pcinformatica.com.br, hub.pcinformatica.com.br e servicos.pcinformatica.com.br no firewall e proxy. Use máquina dedicada, nunca junto do servidor NF-e.'
      },
      {
        kind: 'ol',
        items: [
          'Baixe o instalador em servicos.pcinformatica.com.br/instaladorwta. O zip traz o PDF do tutorial.',
          'Execute como Administrador. Na tela do banco, marque "Usar TNS" (comum em Oracle RAC; informe o tnsnames.ora e o alias) ou informe endereço, porta (padrão 1521) e alias (SID ou nome do serviço). Informe também usuário, senha, Loja e Empresa, como na tela de login do WinThor.',
          'Informe a conta de serviço no formato DOMINIO\\conta (administrador é o recomendado). No Linux esse passo não aparece.',
          'Defina as portas HTTP (libere no firewall), SSH, RMI e Mensageiro. Se houver proxy, marque "Utilizar Proxy".',
          'Conclua o instalador. Ele cria artemis, winthor-jdk e winthor em C:\\pcsist\\produtos (Linux: /opt/pcsist/produtos). Não mude essa estrutura.',
          'No navegador, abra http://<host>:<porta>/instalador, confira as rotinas, atualize as dependências de banco que forem listadas e clique em Instalar. No ambiente local, o Assistente do ambiente mostra o botão "Abrir a configuração" enquanto o login não responde. Depois entre em http://<host>:<porta>/ com usuário e senha do WinThor.'
        ]
      },
      { kind: 'code', text: 'chmod +x winthor-setup-<versão>.run\nsudo ./winthor-setup-<versão>.run' },
      {
        kind: 'note',
        text: 'Linux por console: rode os dois comandos acima, digite 1 na boas-vindas e responda às perguntas, que seguem os mesmos passos. Rotinas do WinThor (não web) pelo menu do WTA só abrem em Windows com WinThor Start instalado.'
      }
    ]
  },
  {
    id: 'wta-hub',
    label: 'WTA pelo Hub',
    title: 'Instalar o WTA e o WSH pelo Hub (Windows)',
    blocks: [
      {
        kind: 'ol',
        items: [
          'Abra o Hub com "Executar como administrador". Sem isso, só funciona "Baixar e abrir o instalador".',
          'Em Ambiente WinThor, escolha "Ambiente local (Windows)" e abra o Assistente do ambiente. À esquerda ficam as etapas, com o que já existe e o que falta; à direita, o que o Hub instala.',
          'Em "Instalar o WTA" (o bloco some depois que o WTA está instalado), informe o banco (pelo tnsnames.ora ou por endereço, porta e SID), Loja, Empresa e portas. "IP ou nome do servidor" vazio usa localhost; informe o IP se outros computadores vão acessar.',
          'Clique em "Instalar automaticamente". Antes de baixar os 420 MB, o Hub confere se o banco responde e se o JDK já existente é o Java 8. Se algum falhar, ele avisa e não instala.',
          'No fim, o Hub espera o login do WTA responder e, se preciso, reinicia o serviço WinThor até 2 vezes.',
          'Para o WSH, no mesmo assistente: "Instalar o WSH" faz a primeira instalação; "Atualizar o WSH pelo Hub" troca só o .jar, guarda o atual e não altera o dbConfig.properties.'
        ]
      },
      {
        kind: 'note',
        text: 'O serviço do WSH pode aparecer em execução e estar parado em "Banco de dados indisponível" no log. Nesse caso, resolva o banco primeiro.'
      }
    ]
  },
  {
    id: 'winthor-hub',
    label: 'WinThor pelo Hub',
    title: 'Instalar o WinThor pelo Hub (Windows)',
    blocks: [
      { kind: 'p', text: 'O time compartilha a pasta do WinThor pronta, e a infraestrutura só ativa. O Hub copia a pasta e confere o que falta. O destino é sempre C:\\Winthor, porque o menu tem esse caminho fixo.' },
      {
        kind: 'ol',
        items: [
          'Em Ambiente WinThor, abra o Assistente do ambiente local e vá até "Instalar o WinThor".',
          'Escolha a pasta compartilhada (pode ser da rede) ou um zip dela. Ela precisa ter Prod\\PCINF000.EXE e Prod\\Lib.',
          'Escolha o que copiar: só o menu e as bibliotecas, ou também as rotinas do pacote. Sem as rotinas, baixe depois as que usar na tela Rotinas.',
          'Confira o Winthor.ini, que diz em qual banco o menu entra. O Hub não consegue criar esse arquivo: use o do pacote ou o de um colega.',
          'Clique em "Copiar para C:\\Winthor". Nada é apagado, e o que for trocado ganha uma cópia .bak.',
          'Resolva o que ainda aparecer pendente: Oracle Client de 32 bits e WinThor Start.',
          'Copie o texto do chamado e peça a ativação à infraestrutura. Quando avisarem, marque "Já foi ativado".'
        ]
      }
    ]
  },
  {
    id: 'wta-login',
    label: 'Login do WTA dá 404',
    title: 'WTA no ar, mas o login não sobe (erro 404)',
    blocks: [
      { kind: 'p', text: 'A página inicial do WTA abre, mas o login dá 404 e continua assim. No log aparece "has timed out waiting for". Confira nesta ordem:' },
      {
        kind: 'ol',
        items: [
          'O banco está respondendo? O WTA que liga antes do banco não se recupera sozinho: ligue o banco e depois reinicie o WTA.',
          'Já deu tempo? O WTA costuma levar de 5 a 10 minutos, e mais com a máquina ocupada.',
          'O WTA travou na subida? Às vezes dois módulos internos esperam um pelo outro para sempre. A mesma instalação sobe numa vez e trava na outra. Reinicie o WTA; pode ser preciso mais de uma vez.'
        ]
      },
      {
        kind: 'ul',
        items: [
          'Docker: use "Iniciar" (Assistente do ambiente → Ambientes) ou "Subir ambiente" (Containers). O Hub reconhece o travamento e reinicia sozinho, até 2 vezes. "Verificar ambiente" mostra a causa e o botão "Reiniciar o WTA", mas não reinicia por conta própria.',
          'Windows: reinicie o serviço WinThor em services.msc.'
        ]
      },
      { kind: 'p', text: 'Para confirmar, abra o console do Karaf e rode threads --locks. Em Docker, o console precisa do Java do próprio WTA (troque wta-local pelo seu container):' },
      { kind: 'code', text: 'docker exec -it -e JAVA_HOME=/opt/pcsist/produtos/winthor-jdk \\\n  wta-local /opt/pcsist/produtos/winthor/bin/client' }
    ]
  },
  {
    id: 'trace',
    label: 'Log TRACE do Karaf',
    title: 'Nível de log do Karaf (TRACE)',
    blocks: [
      {
        kind: 'note',
        text: 'Esta parte vem da investigação do Hub com um WTA em Docker (2026-12-08), não dos documentos do time. Os caminhos são os do WTA do INFR-Docker (/opt/pcsist/produtos/winthor); confira no seu ambiente.'
      },
      {
        kind: 'ul',
        items: [
          'O nível fica em etc/org.ops4j.pax.logging.cfg, na chave log4j2.rootLogger.level.',
          'Em TRACE o Karaf gira o arquivo de log de 32 MB várias vezes por segundo (~800 mil linhas em ~30 s) e pode derrubar o container. Use INFO no dia a dia e TRACE só por poucos minutos.',
          'Para fixar o nível, troque a chave no arquivo (com o container parado, se for Docker) e reinicie.'
        ]
      },
      {
        kind: 'code',
        text: '# ver o nível atual\ngrep rootLogger <WTA_HOME>/etc/org.ops4j.pax.logging.cfg\n<WTA_HOME>/bin/client "log:get"\n\n# mudar sem editar o arquivo (vale até reiniciar)\n<WTA_HOME>/bin/client "log:set TRACE"\n<WTA_HOME>/bin/client "log:set INFO"'
      },
      { kind: 'p', text: 'Na tela de containers do Hub, os chips ERROR, WARN, INFO, DEBUG e TRACE e o "ocultar DEBUG/TRACE" ajudam a achar o ERROR em um log em TRACE.' }
    ]
  },
  {
    id: 'wsh',
    label: 'WSH',
    title: 'WSH (Winthor Smart Hub)',
    blocks: [
      {
        kind: 'p',
        text: 'Requisitos: servidor dedicado Windows 10+ ou Server 2012+ de 64 bits, 4+ núcleos, 8 GB de RAM (16 GB recomendado), 50 GB de disco, Java 1.8, Oracle 11.2.0.4+ e WTA acessível. Crie na rotina 528 um usuário só para a integração, com senha forte.'
      },
      {
        kind: 'ol',
        items: [
          'Certificado no Java: abra o Portecle (portecle.jar), "Open keystore file" no cacerts do Java (senha padrão changeit) e importe o certificado sp01-ZEUS-CA. No ambiente local, o Assistente do ambiente confere se ele já está no Java do WSH e, se faltar, mostra o comando pronto para importar.',
          'WTA, rotina 801 (Atualização de Serviços Web), botão Instalações: instale winthor-integracao-2650 na última versão de produção. Ele pede winthor-integracao-config; isso cria as tabelas do WSH no banco. No ambiente local, o Assistente do ambiente mostra "Instalar pela 801" quando falta algum; precisa do usuário e da senha do WTA em Configurações.',
          'Para a rotina 2660, instale também winthor-integracao-2660 na 801 e, na rotina 530 do WinThor, habilite "Permite controlar opção Atualização de dados para Integração".',
          'Baixe o instalador do WSH (servicos.pcinformatica.com.br/autoservico/instaladores/WSH/ ou com o dev/QA do WSH). No passo 3 escolha: instalação completa, alterar arquivo de configuração ou atualizar a versão (troca só o .jar).',
          'Cadastre a rotina 2650: rotina 529, módulo 26, sub-módulo 3, nova linha com sequência 0, código 2650, nome "Winthor Smart Hub", Exibir menu S e Rotina Web S. Depois pesquise 2650 no WTA.'
        ]
      },
      { kind: 'p', text: 'Banco do WSH: arquivo C:\\pcsist\\produtos\\winthor-integracao-core\\dbConfig.properties. O padrão usa SID; se o banco usa service name, troque a URL.' },
      {
        kind: 'code',
        text: '# SID (padrão)\ndb.datasource.url=jdbc\\:oracle\\:thin\\:@SERVIDOR\\:1521\\:SID\n# service name\ndb.datasource.url=jdbc:oracle:thin:@SERVIDOR:1521/NOME_DO_SERVICO'
      },
      {
        kind: 'note',
        text: 'Para saber qual vale, consulte tnsnames.ora em C:\\oracle\\product\\<versão>\\network\\admin. O log fica em C:\\pcsist\\produtos\\winthor-integracao-core\\logs\\winthor-integracao-core.out.log e o serviço do Windows se chama "WSH - Winthor Smart Hub".'
      }
    ]
  },
  {
    id: '2650',
    label: 'Rotina 2650',
    title: 'Rotina 2650: layouts, integrações, fluxos e parâmetros',
    blocks: [
      {
        kind: 'ol',
        items: [
          'Assistente de Configuração (opção 2): escolha a integração, o tipo e a versão do layout e o ambiente; clique em Atualizar. O serviço do WSH precisa estar parado. Não há rollback nem downgrade de layout. O wizard segue por empresas, parâmetros, agendamentos e fluxos.',
          'Integrações: edite o ID 2 WINTHOR-WTA e coloque a URL da sua máquina em "URL Sistema Externo". Em integrações novas informe nome, URL, "Utiliza WTA", filial e tempo de expiração do token. Para várias filiais, marque "Utiliza Multifilial" e cadastre cada filial.',
          'Parâmetros: preencha INQUILINO (seu id_inquilino, em todas as rotas, com "Replicar para"; não use o inquilino do exemplo), PROPRIETARIO ({{MASTER_ID_PROPRIETARIO}} fica 9999 e a filial vai nos demais) e FILIAL.',
          'Login do PDVSync (rota RAC LoginPDVSync): CLIENT_ID winthor_pdv_sync, URL pdvsyncwinthor.rac.dev.totvs.app/totvs.rac/connect/token e o seu usuário e senha do RAC. O cadastro no RAC é pedido ao PO e a senha deve ser criada em até 24 horas. O client secret está no documento original.',
          'Fluxos: todos vêm desabilitados. Parametrize todas as rotas do fluxo antes de ativar. Depois de ativar, procure lotes pendentes e, se houver, encerre manualmente e rastreie no PDVSync.'
        ]
      },
      { kind: 'code', text: "SELECT * FROM PCINTEGRACAOVARIAVEISTEMP WHERE ENCERRADO = 'N';" },
      {
        kind: 'table',
        head: ['Tela', 'Para que serve'],
        rows: [
          ['Detalhes técnicos (1)', 'Consulta por período, rota e status: Recebido, Processando, Falha e Sucesso.'],
          ['DE/PARA (6)', 'Cadastro de códigos alternativos, por exemplo de PCPRODUT. Excluir é irreversível.'],
          ['Fluxos (7)', 'Editar, ativar, desativar, excluir e Gestão de Fluxo (carga online, limpeza de carga, agendamento e evento).'],
          ['Transformação de layouts (8)', 'Testa o JSON de entrada contra um layout JOLT e mostra o resultado.'],
          ['Carga Inicial', 'Roda a carga dos fluxos na ordem escolhida (WSH 39+). Desabilite o restart automático antes.'],
          ['Acompanhamento de Cargas', 'Execução em tempo real. Exige habilitar o acompanhamento na 2660 (WSH 37+).']
        ]
      }
    ]
  },
  {
    id: '2660',
    label: 'Rotina 2660',
    title: 'Rotina 2660 e operação do WSH',
    blocks: [
      {
        kind: 'ul',
        items: [
          'Contrato digital (WSH 1.37+): enquanto não for aceito, menus e endpoints da 2650 e 2660 ficam bloqueados. O usuário precisa da permissão na rotina 530. O aceite fica no log do WTA (rotina 810).',
          'Configurações centralizadas: substituem o app.properties. Na primeira subida de uma versão nova, o WSH importa o arquivo para PCINTEGRACAOPARAMWSH e faz backup.',
          'Restart automático: app.restart-automatico.habilitar (padrão true), .minuto e .hora. Em carga inicial, desabilite.',
          'Expurgo: app.integracao-core.excluir (padrão true), .minimo-dias (120), .tipo-dado (1 enviados, 2 recebidos, 3 ambos), .agendador (0 0 2 * * *) e .tipo-status. Por fluxo: .agendador.pfluxo e o campo EXPURGODIAS no layout.',
          'Reprocessamento automático (WSH 1.37+): app.reprocessar.dados.rejeitados=true, tentativas na primeira hora (6) e máximo nos demais horários (100). Só vale para rotas BUSCAR com IDINTERNO.',
          'Alertas (WSH 38+): crie uma notificação (e-mail ou WhatsApp) e depois os alertas de serviço inativo, erro de processamento ou manual.',
          'API de eventos: POST winthor/integracao/fulfillment/v1/evento (campos obrigatórios origem, codigoOrigem e codigoProcesso). Saúde do WSH: localhost:8090/swagger-ui/index.html.'
        ]
      }
    ]
  },
  {
    id: 'sitef',
    label: 'SiTef',
    title: 'SiTef Demo',
    blocks: [
      {
        kind: 'ol',
        items: [
          'Baixe o instalador e siga o artigo "TT SITDEMO: Baixar, Instalar e Configurar" da Central de Atendimento. Para homologação com o PDV Omni, use o SiTef_S.v8.0.0.8.x86.msi.',
          'Peça o token a renato.rodrigues@totvs.com.br. A licença é por máquina.',
          'Abra o Configurador como administrador, adicione o token e inicie o SiTef pelo menu Iniciar. As várias telas que abrem não devem ser fechadas.',
          'No PostgreSQL do PDV, ajuste os parâmetros 31 e 39 (empresa TEF) para 00000000, os 30 e 38 (servidor TEF) para 127.0.0.1 e, sem pinpad, o 116 (cartão digitado) para 1.'
        ]
      },
      { kind: 'code', text: "UPDATE parametro_valor SET valor = '127.0.0.1'\nWHERE id_parametro = (SELECT id FROM parametro WHERE chave = '30');" }
    ]
  },
  {
    id: 'pdv',
    label: 'PDV Omni',
    title: 'PDV Omni',
    blocks: [
      {
        kind: 'ol',
        items: [
          'Copie buscorp.bat, Bus.Installer.Corporativo.Client.msi e a pasta AtivacaoTecnologica para C:\\temp e execute o BUSCORP.bat como administrador.',
          'Passe o hostname da máquina ao time do PDV Omni (ianara.rocha@totvs.com.br) para ativar no BUS.',
          'Instale três pacotes nesta ordem, sempre pedindo a ativação, reiniciando o serviço BUSagent e aguardando: pré-requisitos (TOTVSPREREQUISITOSPDVOMNI_1.0.51.0.bpkg), PDV Agent (TOTVSPDVAgent_19.08.19.0.bpkg) e PDV Omni (TOTVSVAREJOPDVOMNI_3.7.189.0.bpkg).',
          'No pgAdmin4 (PostgreSQL 12, banco TotvsPDV), troque o ambiente para homologação com o UPDATE abaixo.',
          'Preencha a tabela loja com os dados da PCFILIAL da sua filial, mantendo codigo_ibge=43 e codigo_municipio_ibge=4314902, e informe o seu id_inquilino.',
          'Para NFC-e, coloque o certificado .pfx em C:\\TotvsPDV\\Resources e o arquivo NFCEHomolog em C:\\TotvsPDV, ambos do Drive do time, e ajuste Modelo Fiscal e Emissor Fiscal em Configurações do sistema. CSC e senhas estão no documento original.'
        ]
      },
      { kind: 'code', text: "UPDATE parametro_valor SET valor = '1'\nWHERE id_parametro = (SELECT id FROM parametro WHERE chave = '2');" },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Se der duplicidade na venda, troque a série e o número da NFC-e por um número aleatório: alguém pode estar usando o mesmo. Se a NFC-e falhar, rode o script "Gravar pagamento_forma_modelo_fiscal", confira NFCEHomolog e alterne o Emissor Fiscal para Fiscal Manager e de volta para PDVOmni.'
      }
    ]
  },
  {
    id: '2099',
    label: '2099 e PDVSync',
    title: 'Servidor de faturamento (2099) e PDVSync',
    blocks: [
      {
        kind: 'ol',
        items: [
          '2099: com WinThor e WTA instalados, baixe o SERVIDORFATURAMENTO pelo Bamboo (alm.pcinformatica.com.br, rotina-viewer). Em Gerenciamento de Carga, selecione o caixa e clique em "Atualizar Estruturas do Banco". Ele precisa estar ativo para as vendas integrarem.',
          'PDVSync: peça o pacote ao dev/QA do SYNC. O PDV Omni precisa estar instalado. Instale Node.js 16+ e .NET 6.0.',
          'Extraia PDVSync-Client-3.8.22.90.zip em C:\\ (fica C:\\PdvSync) e rode instala_servicos.bat como administrador. Em services.msc os serviços PDVSync devem estar iniciados.',
          'Confira as variáveis de ambiente DOTNET_ENVIRONMENT, ASPNETCORE_ENVIRONMENT, LOGCENTRAL_LOGIN, LOGCENTRAL_SENHA e LOGCENTRAL_URL.',
          'Em C:\\PdvSync\\PDVSync.Client.Servico.Down\\appSettings.Quality.json, mude RecebeDadosJson para SIM.',
          'No banco do PDV, se data_processamento de controle_realtime_db estiver nula, copie de data_disponibilizacao. Peça o inquilino à equipe SYNC e confira com select id_inquilino, * from loja.'
        ]
      }
    ]
  },
  {
    id: 'venda',
    label: 'Primeira venda',
    title: 'Primeira venda e conferência',
    blocks: [
      {
        kind: 'ol',
        items: [
          'No PDV Omni: Nova venda, informe o produto, aplique o vendedor, Pagar, forma Dinheiro e Enter. O roteiro do time pede 15 vendas.',
          'No banco do PDV, confira o campo sincronizado_venda: 0 é pendente de envio e 1 é "o SYNC já pegou". Outro valor pode ser erro do SYNC.',
          'Confira a integração nos detalhes técnicos do WSH e na rotina 1008. O servidor de faturamento 2099 precisa estar ativo.'
        ]
      },
      { kind: 'code', text: 'select sincronizado_venda, v.* from venda v;' }
    ]
  },
  {
    id: 'v3',
    label: 'Ambiente V3',
    title: 'Atualização para o ambiente V3',
    blocks: [
      {
        kind: 'ul',
        items: [
          'PDVSync: baixe e atualize os arquivos como na instalação. PDV: atualização pelo BUS; informe o host e a versão a quem cuida do BUS e ative o BUS Agent.',
          'Rotina 2650: para usar o ambiente Develop, atualize as URLs dos parâmetros pelo script SQL do Drive e confirme o inquilino de Dev.',
          'Limpeza de carga dos fluxos, nesta ordem: Compartilhamento Master, Compartilhamento Lojas, Filiais Lojas.',
          'Problemas vistos na V3: validações novas de campos obrigatórios (NCM, senha do operador, parcelas zero, forma de troco) exigiram ajustes de JOLT; o parâmetro URL_CONSULTA_VENDAS apontava para preVendaMensagens e deveria ser vendaMensagens.'
        ]
      }
    ]
  },
  {
    id: 'downloads',
    label: 'Onde baixo',
    title: 'Onde baixo…?',
    blocks: [
      {
        kind: 'table',
        head: ['O quê', 'Onde'],
        rows: [
          ['Instalador do WTA', 'servicos.pcinformatica.com.br/instaladorwta'],
          ['Instalador do WSH', 'servicos.pcinformatica.com.br/autoservico/instaladores/WSH/ ou com o dev/QA do WSH'],
          ['Serviços winthor-integracao-*', 'Rotina 801 do WTA'],
          ['Oracle 11g', 'Não se baixa: chamado em atendimento-totvs.atlassian.net'],
          ['SiTef Demo', 'Drive do time e artigo da Central de Atendimento; token com renato.rodrigues@totvs.com.br'],
          ['Portecle (certificados Java)', 'Drive do time, com o certificado na pasta'],
          ['PDV Omni (pacotes .bpkg)', 'Drive do time; ativação no BUS com ianara.rocha@totvs.com.br'],
          ['Servidor de faturamento 2099', 'Bamboo, rotina SERVIDORFATURAMENTO'],
          ['PDVSync', 'Drive Compartilhado, Linha Winthor Integração, UTIL, Instalação PDVSYNC'],
          ['Node.js e .NET', 'nodejs.org (16+) e dotnet.microsoft.com (6.0)']
        ]
      }
    ]
  }
];
