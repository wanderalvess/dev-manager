import React from 'react';
import { AlertTriangle, ExternalLink, Loader2, Monitor, Plus, RefreshCw, Save } from 'lucide-react';
import type { RdpSession } from '../../../../shared/types';
import { HexIcon } from '../ui/HexIcon';

interface RdpStagePlaceholderProps {
  session?: RdpSession;
  /** null = descobrindo; false = sem sessão em aba (navegador ou fora do Windows). */
  supported: boolean | null;
  /** Nenhum servidor cadastrado: não há lista onde dar dois cliques. */
  noServers: boolean;
  onNewServer: () => void;
  onReconnect: (id: string) => void;
  onClose: (id: string) => void;
  onOpenExternal: (id: string) => void;
  onSaveQuick: (id: string) => void;
}

const primary = 'px-3.5 py-2 bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer';
const secondary = 'px-3.5 py-2 border border-border hover:bg-muted rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer';

/**
 * O que aparece na área da aba quando não há uma sessão conectada por cima: tela vazia, conectando ou o motivo de a
 * sessão ter caído. Com a sessão conectada, a janela do Windows cobre esta área.
 */
export const RdpStagePlaceholder: React.FC<RdpStagePlaceholderProps> = ({ session, supported, noServers, onNewServer, onReconnect, onClose, onOpenExternal, onSaveQuick }) => {
  if (!session && noServers) {
    return (
      <Centered icon={<HexIcon icon={Monitor} className="w-12 h-14" />} title="Nenhuma conexão ainda">
        <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">Cadastre um servidor com o login. Depois é só dar dois cliques nele para abrir.</p>
        <button type="button" onClick={onNewServer} className={`${primary} mt-4`}>
          <Plus className="w-4 h-4" /> Nova conexão
        </button>
      </Centered>
    );
  }

  if (!session) {
    return (
      <Centered icon={<HexIcon icon={Monitor} className="w-12 h-14" />} title="Nenhuma sessão aberta">
        <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">
          {supported === false
            ? 'Dê dois cliques numa conexão da lista para abrir no Área de Trabalho Remota do Windows.'
            : 'Dê dois cliques numa conexão da lista para abrir aqui. Você pode abrir várias, cada uma em sua aba.'}
        </p>
        <button type="button" onClick={onNewServer} className={`${primary} mt-4`}>
          <Plus className="w-4 h-4" /> Nova conexão
        </button>
      </Centered>
    );
  }

  if (session.status === 'starting' || session.status === 'connecting') {
    return (
      <Centered icon={<Loader2 className="w-9 h-9 text-primary animate-spin" />} title={`Conectando em ${session.name}`}>
        <p className="text-xs text-muted-foreground">Se o servidor pedir login ou confirmar o certificado, a janela aparece aqui.</p>
      </Centered>
    );
  }

  if (session.status === 'disconnected') {
    const failed = session.endedNormally === false;
    return (
      <Centered
        icon={failed ? <AlertTriangle className="w-10 h-10 text-warning" /> : <Monitor className="w-10 h-10 text-muted-foreground/60" />}
        title={failed ? `Não foi possível manter ${session.name}` : `Sessão de ${session.name} encerrada`}
      >
        {session.reason && <p className="text-xs text-muted-foreground max-w-lg leading-relaxed whitespace-pre-line text-left bg-muted/50 border border-border rounded-lg p-3">{session.reason}</p>}
        <div className="flex flex-wrap justify-center gap-2 mt-4">
          <button type="button" onClick={() => onReconnect(session.id)} className={primary}>
            <RefreshCw className="w-4 h-4" /> Reconectar
          </button>
          {/* Conexão rápida não está na lista: só depois de salva o Windows consegue abri-la pelo cadastro */}
          {failed && session.quick && (
            <button type="button" onClick={() => onSaveQuick(session.id)} className={secondary}>
              <Save className="w-4 h-4" /> Salvar conexão
            </button>
          )}
          {failed && !session.quick && (
            <button type="button" onClick={() => onOpenExternal(session.id)} className={secondary} title="Abre no aplicativo Conexão de Área de Trabalho Remota do Windows">
              <ExternalLink className="w-4 h-4" /> Abrir no Windows
            </button>
          )}
          <button type="button" onClick={() => onClose(session.id)} className={secondary}>
            Fechar aba
          </button>
        </div>
      </Centered>
    );
  }

  // Conectada: a janela do Windows cobre a área; isto só aparece por trás de um diálogo aberto
  return <Centered icon={<Monitor className="w-9 h-9 text-success" />} title={`${session.name} conectado`} />;
};

const Centered: React.FC<{ icon: React.ReactNode; title: string; children?: React.ReactNode }> = ({ icon, title, children }) => (
  <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 overflow-auto">
    <div className="mb-3">{icon}</div>
    <h3 className="text-sm font-bold text-foreground mb-1.5">{title}</h3>
    {children}
  </div>
);
