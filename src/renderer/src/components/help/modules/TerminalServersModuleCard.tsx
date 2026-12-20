import React from 'react';
import { Monitor } from 'lucide-react';
import { ModuleBullets, ModuleCardShell, ModuleNavButton, type ModuleCardProps } from './ModuleCardShell';

export const TerminalServersModuleCard: React.FC<ModuleCardProps> = ({ onNavigate }) => (
  <ModuleCardShell
    icon={<Monitor className="w-4 h-4" />}
    iconBoxClass="p-2 rounded-xl bg-info/10 text-info"
    title="15. Servidores (RDP)"
    subtitle="Terminal Server em grupos, com login salvo · menu lateral e Ctrl+K"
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
        <strong>Login salvo:</strong> a senha fica criptografada no Hub e só vai ao cofre de credenciais do Windows por 30
        segundos, na hora de conectar. Ela nunca é gravada no arquivo de conexão. Ao editar, deixar a senha em branco mantém a
        salva; trocar o servidor descarta a senha antiga.
      </span>
      <span>
        <strong>Conectar:</strong> duplo clique na linha ou o botão <em>Conectar</em> abre o Área de Trabalho Remota do Windows
        (mstsc) com a <em>reconexão automática</em> ligada, que reabre a sessão sozinha quando o PC volta da suspensão. Só
        funciona no Windows.
      </span>
    </ModuleBullets>
  </ModuleCardShell>
);
