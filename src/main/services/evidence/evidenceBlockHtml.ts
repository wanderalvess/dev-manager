import { EXPECTED_RULE_LABEL } from '../../../shared/evidenceTable';
import { BLOCK_KIND_LABEL, PHASE_LABEL, groupBlocks, maskSecretHeaders, type EvidenceBlock, type EvidenceSession } from '../../../shared/evidenceTypes';
import { esc } from './evidenceHtmlUtils';
import { renderSqlResult } from './evidenceSqlHtml';

/** Deixa legível o JSON da prova de API: formata e desaninha o `body` que veio como texto JSON escapado. */
export const prettyApiText = (text: string | undefined): string | undefined => {
  if (!text) return text;
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const obj = parsed as Record<string, unknown>;
      if (typeof obj.body === 'string') {
        try {
          obj.body = JSON.parse(obj.body);
        } catch {
          // body não é JSON: fica como texto.
        }
      }
      delete obj.isJson;
    }
    return JSON.stringify(parsed, null, 2);
  } catch {
    return text;
  }
};

const codeHtml = (label: string, content: string): string =>
  `<div class="lbl">${label}</div><div class="code"><button type="button" class="copy">copiar</button><pre>${esc(content)}</pre></div>`;

const renderBlock = (block: EvidenceBlock, phase: keyof typeof PHASE_LABEL): string => {
  // Requisição digitada ou colada à mão pode ter credencial em claro: mascara antes de ir para o relatório.
  if (block.kind === 'api') block = { ...block, request: maskSecretHeaders(prettyApiText(block.request)), response: prettyApiText(block.response) };
  const request = block.request ? codeHtml(block.kind === 'sql' ? 'Consulta' : 'Requisição', block.request) : '';
  const response = block.kind === 'sql' ? renderSqlResult(block) : block.response ? `<div class="lbl">Resposta</div><pre>${esc(block.response)}</pre>` : '';
  const body = block.kind === 'text' ? `<pre>${esc(block.response)}</pre>` : `${request}${response}`;
  const meta = [block.meta, block.environment ? `ambiente ${block.environment}` : ''].filter(Boolean).join(' · ');
  // O esperado x obtido já aparece na tabela do resultado.
  const rules = (block.verdict?.results ?? []).filter((r) => r.rule !== EXPECTED_RULE_LABEL);
  const checks = rules.length
    ? `<div class="lbl">Regras: ${rules.every((r) => r.ok) ? 'aprovado' : 'reprovado'}</div><pre>${esc(rules.map((r) => `${r.ok ? '[OK]' : '[FALHOU]'} ${r.rule} (${r.detail})`).join('\n'))}</pre>`
    : '';
  return `<div class="block ${block.kind}"><div class="block-head"><span class="tag ${phase}">${esc(PHASE_LABEL[phase])}</span><span class="tag">${BLOCK_KIND_LABEL[block.kind]}</span>${esc(block.title)}</div>${meta ? `<div class="block-meta">${esc(meta)}</div>` : ''}${body}${checks}</div>`;
};

export const renderBlocks = (blocks: EvidenceSession['steps'][number]['blocks']): string => {
  const rows = groupBlocks(blocks);
  if (rows.length === 0) return '';
  const html = rows
    .map((row) => {
      const cells = [row.before && renderBlock(row.before, 'before'), row.after && renderBlock(row.after, 'after'), row.single && renderBlock(row.single, 'single')].filter(Boolean);
      return `<div class="pair${cells.length === 1 ? ' one' : ''}">${cells.join('')}</div>`;
    })
    .join('');
  return `<div class="blocks">${html}</div>`;
};
