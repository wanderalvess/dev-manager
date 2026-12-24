import React from 'react';
import { BookOpen } from 'lucide-react';

const BTN = 'h-8 px-3 border border-border rounded-[10px] bg-card hover:bg-muted text-xs font-medium text-foreground inline-flex items-center gap-1.5 cursor-pointer';

/** Resumo do uso dentro da própria tela, com atalho para a ajuda. O cadastro do servidor fica no aviso de quem ainda não tem um. */
export const ZephyrHowTo: React.FC<{ open?: boolean; onOpenHelp?: () => void }> = ({ open, onOpenHelp }) => (
  <details open={open} className="rounded-[14px] border border-border bg-card px-4 py-3">
    <summary className="text-sm font-medium text-foreground cursor-pointer">Como funciona</summary>
    <ol className="list-decimal pl-5 pt-2 space-y-1 text-sm text-muted-foreground">
      <li>Informe a issue e clique em Carregar projeto: vêm as pastas, as prioridades e os campos obrigatórios.</li>
      <li>Escreva os casos. A sugestão com IA é opcional e só preenche o rascunho.</li>
      <li>Publique, leia o que será criado e autorize. Sem a sua autorização, nada é gravado.</li>
      <li>Crie o ciclo: os casos publicados já entram na lista.</li>
    </ol>
    {onOpenHelp && (
      <button type="button" className={`${BTN} mt-3`} onClick={onOpenHelp}>
        <BookOpen className="w-3.5 h-3.5" aria-hidden /> Ajuda e problemas comuns
      </button>
    )}
  </details>
);
