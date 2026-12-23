import React from 'react';
import { Monitor } from 'lucide-react';
import { ModuleBullets, ModuleCardShell, ModuleNavButton, type ModuleCardProps } from './ModuleCardShell';

export const TerminalServersModuleCard: React.FC<ModuleCardProps> = ({ onNavigate }) => (
  <ModuleCardShell
    icon={<Monitor className="w-4 h-4" />}
    iconBoxClass="p-2 rounded-xl bg-info/10 text-info"
    title="15. Servidores (RDP)"
    subtitle="Terminal Server em grupos, com sessões em abas dentro do Hub · menu lateral e Ctrl+K"
    footer={
      <ModuleNavButton
        onNavigate={onNavigate}
        target="terminal-servers"
        colorClass="bg-info/10 hover:bg-info/20 text-info"
        label="Abrir Servidores (RDP)"
      />
    }
  >
    <ModuleBullets intro="Abra os Terminal Servers com um clique, sem digitar o login toda vez:" checkClass="text-info">
      <span>
        <strong>Grupos e busca:</strong> organize os servidores em grupos (por exemplo, Homologação 38) e filtre pelo nome, pelo
        servidor, pelo usuário ou pela observação. Apagar um grupo não apaga os servidores: eles passam para <em>Sem grupo</em>.
      </span>
      <span>
        <strong>Mais espaço para a sessão:</strong> <em>Recolher lista</em> troca a lista por uma faixa estreita, com cada
        servidor pela sigla do nome e o estado da sessão. Para buscar, editar ou mexer em grupos, expanda a lista.
      </span>
      <span>
        <strong>Login salvo:</strong> a senha fica criptografada no Hub e só vai ao cofre de credenciais do Windows por 30
        segundos, na hora de conectar. Ela nunca é gravada no arquivo de conexão. Ao editar, deixar a senha em branco mantém a
        salva; trocar o servidor descarta a senha antiga.
      </span>
      <span>
        <strong>Conectar:</strong> duplo clique na conexão abre a sessão <em>numa aba dentro do Hub</em>; dá para abrir várias,
        cada uma na sua aba, e usar Reconectar, Desconectar e Tela cheia na barra. Se a sessão cair, a aba mostra o motivo e
        oferece Reconectar. Fora do app desktop, ou se a sessão embutida não puder abrir, o Hub abre o Área de Trabalho Remota
        do Windows (mstsc) já logado. Só funciona no Windows.
      </span>
      <span>
        <strong>Conexão rápida:</strong> o botão de raio abre um servidor numa aba sem cadastrar; aceita{' '}
        <em>servidor:porta</em> e <em>DOMÍNIO\usuário</em>. Nada é gravado, a menos que você clique em <em>Salvar conexão</em>{' '}
        na barra de abas. Só existe com a sessão em aba (app desktop, Windows).
      </span>
      <span>
        <strong>Arquivo .rdp:</strong> <em>Importar arquivo .rdp</em> preenche o cadastro com o endereço, o login e as opções
        do arquivo, para você conferir e salvar (a senha do arquivo não é lida). Ao editar um servidor,{' '}
        <em>Exportar .rdp</em> gera o arquivo sem a senha.
      </span>
      <span>
        <strong>Opções avançadas:</strong> no cadastro, escolha por servidor se a sessão usa a área de transferência, as
        impressoras e as unidades de disco deste computador, onde toca o áudio, onde valem Alt+Tab e a tecla Windows e o
        que fazer se a identidade do servidor não for confirmada (o padrão é avisar e perguntar). Unidades de disco vêm
        desligadas: ligadas, o servidor enxerga os seus arquivos.
      </span>
      <span>
        <strong>Gravar a tela:</strong> o botão de câmera na barra de abas grava o <em>monitor inteiro</em> em que o Hub está
        (a sessão é uma janela do Windows sobre a página), com <em>Pausar</em> e <em>Parar</em>. Em <em>Onde salvar</em>
        escolha outro monitor ou uma janela, a qualidade e onde salvar: numa pasta (<em>Escolher pasta…</em>) ou numa evidência.
      </span>
    </ModuleBullets>
  </ModuleCardShell>
);
