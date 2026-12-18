import React from 'react';
import { BookOpen, Loader2 } from 'lucide-react';
import type { KbOpenWikiInfo } from '../../../../shared/knowledgeBaseTypes';
import { describeOpenWiki } from '../../utils/openWikiView';

interface OpenWikiBannerProps {
  info: KbOpenWikiInfo;
  busy: boolean;
  disabled: boolean;
  onUse: () => void;
}

/** Aviso de que o projeto já tem a documentação gerada pela esteira (OpenWiki), com o atalho para usá-la. */
export const OpenWikiBanner: React.FC<OpenWikiBannerProps> = ({ info, busy, disabled, onUse }) => (
  <aside aria-label="Documentação do OpenWiki" className="shrink-0 rounded-xl border border-success/40 bg-success/5 px-4 py-3 flex flex-wrap items-center gap-3">
    <BookOpen className="w-4 h-4 text-success shrink-0" />
    <div className="min-w-[220px] flex-1 text-xs text-foreground">
      <strong>Este projeto já tem documentação gerada pela esteira (OpenWiki).</strong>{' '}
      <span className="text-muted-foreground">
        <span title={info.path}>{describeOpenWiki(info)} na pasta <code className="font-mono">openwiki/</code></span>. Use-a em vez de mapear o código: você revisa e publica do mesmo jeito.
      </span>
    </div>
    <button type="button" onClick={onUse} disabled={disabled} className="h-9 inline-flex items-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-4 text-xs font-semibold disabled:opacity-50 cursor-pointer">
      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BookOpen className="w-3.5 h-3.5" />} Usar documentação do OpenWiki
    </button>
  </aside>
);
