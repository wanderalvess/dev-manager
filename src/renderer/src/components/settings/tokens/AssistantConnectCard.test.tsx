import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { AssistantTarget } from '../../../../../shared/assistantConnect';
import { AssistantRow } from './AssistantConnectCard';

const target: AssistantTarget = { id: 'vscode', label: 'VS Code', file: 'C:\\x\\mcp.json', status: 'absent', readOnly: false, duplicates: [] };
const html = (over: Partial<AssistantTarget>) => renderToStaticMarkup(<AssistantRow target={{ ...target, ...over }} busy={false} disabled={false} onConnect={() => undefined} />);

describe('AssistantRow', () => {
  it('mostra o estado e avisa do registro repetido', () => {
    expect(html({})).toContain('não conectado');
    expect(html({ status: 'connected', readOnly: true })).toContain('somente leitura');
    expect(html({ duplicates: ['dev-manager'] })).toContain('dev-manager');
  });
  it('não oferece conectar num arquivo quebrado', () => {
    expect(html({ status: 'unreadable' })).toMatch(/<button[^>]* disabled=""/);
  });
});
