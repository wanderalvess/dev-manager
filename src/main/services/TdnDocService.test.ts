import { describe, expect, it, vi } from 'vitest';
import type { AppSettings } from '../../shared/types';
import { TdnDocService } from './TdnDocService';

const settings = { jiraSources: [{ id: 'j', name: 'Jira', baseUrl: 'https://jira.example.com', authToken: 'x', enabled: true }] } as unknown as AppSettings;
const fields = { summary: 'Ajuste (DEV 8H / QA 4H)', description: 'Preço errado na venda' };

function setup(opts: { provider?: unknown; answer?: string; fields?: object } = {}) {
  const chat = vi.fn(async () => ({ text: opts.answer ?? '{"situacao":"S","solucao":"R","rotulos":["Preço"]}', provider: 'p', model: 'm' }));
  const provider = 'provider' in opts ? opts.provider : { id: 'p', enabled: true };
  const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ fields: opts.fields ?? fields }), { status: 200 }));
  const service = new TdnDocService({ getSettings: () => settings, fetchImpl: fetchImpl as unknown as typeof fetch, llm: { getActiveProvider: () => provider as never, chat } });
  return { service, chat };
}

describe('TdnDocService', () => {
  it('monta o título pela issue e os textos pela IA', async () => {
    const { service } = setup();
    expect(await service.draft('wt-1')).toMatchObject({ success: true, doc: { title: 'WT-1 - DT - Ajuste', situation: 'S', solution: 'R', labels: ['preco'] } });
  });

  it('sem IA devolve o título e diz o que falta', async () => {
    const { service, chat } = setup({ provider: null });
    expect(await service.draft('WT-1')).toMatchObject({ success: true, aiMissing: true, doc: { title: 'WT-1 - DT - Ajuste', situation: '' } });
    expect(chat).not.toHaveBeenCalled();
  });

  it('issue sem texto não vai para a IA', async () => {
    const { service, chat } = setup({ fields: { summary: 'Só título' } });
    expect(await service.draft('WT-1')).toMatchObject({ success: true, aiError: expect.stringContaining('não tem descrição') });
    expect(chat).not.toHaveBeenCalled();
  });

  it('resposta fora do formato mantém o título', async () => {
    const { service } = setup({ answer: 'desculpe' });
    expect(await service.draft('WT-1')).toMatchObject({ success: true, aiError: expect.stringContaining('formato'), doc: { title: 'WT-1 - DT - Ajuste' } });
  });

  it('chave inválida é recusada', async () => {
    const { service } = setup();
    expect(await service.draft(undefined)).toMatchObject({ success: false });
  });
});
