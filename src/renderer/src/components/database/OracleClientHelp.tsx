import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, RefreshCw, ExternalLink } from 'lucide-react';
import type { OracleClientDetection } from '../../../../shared/types';

const INSTANT_CLIENT_URL = 'https://www.oracle.com/database/technologies/instant-client/winx64-64-downloads.html';
const VC_REDIST_URL = 'https://aka.ms/vs/17/release/vc_redist.x64.exe';

interface OracleClientHelpProps {
  /** Preenche o campo do diretório com a pasta escolhida. */
  onPickDir: (dir: string) => void;
  currentDir?: string;
}

const openLink = (url: string) => {
  if (window.electronAPI?.openExternal) void window.electronAPI.openExternal(url);
  else window.open(url, '_blank', 'noopener,noreferrer');
};

const LinkButton: React.FC<{ url: string; children: React.ReactNode }> = ({ url, children }) => (
  <button type="button" onClick={() => openLink(url)} className="inline-flex items-center gap-1 text-info hover:underline cursor-pointer font-semibold">
    {children} <ExternalLink className="w-3 h-3" />
  </button>
);

/** Ajuda do Modo Thick: acha o Instant Client e o Visual C++ no PC, diz o que falta e onde baixar. */
export const OracleClientHelp: React.FC<OracleClientHelpProps> = ({ onPickDir, currentDir }) => {
  const [detection, setDetection] = useState<OracleClientDetection | null>(null);
  const [loading, setLoading] = useState(false);

  const detect = useCallback(async () => {
    if (!window.electronAPI?.detectOracleClient) return;
    setLoading(true);
    try {
      setDetection(await window.electronAPI.detectOracleClient());
    } catch {
      setDetection(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void detect();
  }, [detect]);

  const clients = detection?.clients ?? [];
  return (
    <div className="mt-2 rounded-md border border-border/60 bg-background/60 p-2.5 space-y-2 text-2xs text-muted-foreground leading-relaxed">
      <div className="flex items-center justify-between">
        <span className="font-bold text-foreground">O que precisa estar instalado</span>
        <button type="button" onClick={detect} disabled={loading} className="inline-flex items-center gap-1 text-info hover:underline cursor-pointer disabled:opacity-50">
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} /> Procurar no PC
        </button>
      </div>

      <div className="flex items-start gap-1.5">
        {detection?.vcRuntime ? <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" /> : <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0" />}
        <span>
          <strong className="text-foreground">Visual C++ Redistributable (x64):</strong>{' '}
          {detection?.vcRuntime ? 'instalado.' : detection?.vcRuntime === false ? <>não encontrado. <LinkButton url={VC_REDIST_URL}>Baixar e instalar</LinkButton></> : 'não deu para verificar.'}
        </span>
      </div>

      <div className="flex items-start gap-1.5">
        {clients.length > 0 ? <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" /> : <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0" />}
        <div className="space-y-1">
          <span>
            <strong className="text-foreground">Oracle Instant Client (64 bits):</strong>{' '}
            {clients.length > 0 ? 'achei estas pastas (clique para usar):' : <>não encontrei. <LinkButton url={INSTANT_CLIENT_URL}>Baixar (Basic ou Basic Light)</LinkButton></>}
          </span>
          {clients.map((c) => (
            <button
              key={c.dir}
              type="button"
              onClick={() => onPickDir(c.dir)}
              className={`block font-mono text-xs px-2 py-1 rounded-md border cursor-pointer ${
                currentDir?.toLowerCase() === c.dir.toLowerCase() ? 'border-primary bg-primary/10 text-foreground' : 'border-border/70 hover:bg-muted text-foreground'
              }`}
            >
              {c.dir}
            </button>
          ))}
        </div>
      </div>

      <p>
        O Instant Client não tem instalador: é um .zip. Descompacte numa pasta (ex.: <span className="font-mono">C:\oracle\instantclient_19_25</span>) e informe
        <strong className="text-foreground"> a pasta que contém o oci.dll</strong>, não a pasta de cima. Para Oracle 11g use o Instant Client 19c; o 21 e o 23 não conectam em 11g.
      </p>
    </div>
  );
};
