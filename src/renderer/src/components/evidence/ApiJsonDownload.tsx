import React from 'react';
import { Download } from 'lucide-react';
import type { EvidenceBlock } from '../../../../shared/evidenceTypes';

const BTN = 'inline-flex items-center gap-1 h-8 px-2 rounded-[8px] border border-border text-xs text-muted-foreground hover:bg-muted cursor-pointer';

/** Converte o texto da prova em valor JSON; se não for JSON válido, mantém como texto. */
function toJsonValue(text: string | undefined): unknown {
  const value = (text ?? '').trim();
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function download(name: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function baseName(block: EvidenceBlock): string {
  const slug = (block.title ?? 'api').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  return slug || 'api';
}

/** Baixa a entrada (requisição) e/ou a saída (resposta) de uma prova de API em .json, para anexar onde for preciso. */
export const ApiJsonDownload: React.FC<{ block: EvidenceBlock }> = ({ block }) => {
  const name = baseName(block);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={BTN} title="Baixa a requisição em .json" onClick={() => download(`${name}-entrada.json`, toJsonValue(block.request))}>
        <Download className="w-3.5 h-3.5" /> Entrada .json
      </button>
      <button type="button" className={BTN} title="Baixa a resposta em .json" onClick={() => download(`${name}-saida.json`, toJsonValue(block.response))}>
        <Download className="w-3.5 h-3.5" /> Saída .json
      </button>
      <button
        type="button"
        className={BTN}
        title="Baixa entrada e saída juntas em um .json"
        onClick={() => download(`${name}.json`, { entrada: toJsonValue(block.request), saida: toJsonValue(block.response), resumo: block.meta ?? null })}
      >
        <Download className="w-3.5 h-3.5" /> Entrada + saída .json
      </button>
    </div>
  );
};
