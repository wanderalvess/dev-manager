import { describe, expect, it, vi } from 'vitest';
import type { SimpleHttpResponse } from '../utils/httpRequest';
import { SupportTicketService } from './SupportTicketService';

const URL_OK = 'https://chat.googleapis.com/v1/spaces/AAA/messages?key=segredo&token=t';
const ticket = { type: 'bug', module: 'git', title: 'Título', description: 'Detalhe', name: 'Ana', includeEnvironment: true };

const response = (status: number): SimpleHttpResponse => ({
  ok: status < 300,
  status,
  statusText: '',
  text: async () => '',
  buffer: async () => Buffer.alloc(0)
});

function make(request = vi.fn().mockResolvedValue(response(200)), webhookUrl = URL_OK) {
  return { request, service: new SupportTicketService({ appVersion: '1.0.0', system: 'Windows', webhookUrl, request }) };
}

describe('SupportTicketService', () => {
  it('envia a mensagem e devolve o mesmo protocolo que foi ao chat', async () => {
    const { service, request } = make();
    const { protocol } = await service.submit(ticket, 'Git & PRs');
    const [url, options] = request.mock.calls[0];
    expect(url).toBe(URL_OK);
    expect(options.verifyTls).toBe(true);
    const { text } = JSON.parse(options.body);
    expect(text).toContain(protocol);
    expect(text).toContain('Tela: Git & PRs');
  });

  it('sem webhook válido fica indisponível e não envia', async () => {
    const { service, request } = make(undefined, 'https://example.invalid/hook');
    expect(service.getState().available).toBe(false);
    await expect(service.submit(ticket)).rejects.toThrow('canal de chamados');
    expect(request).not.toHaveBeenCalled();
  });

  it('recusa chamado incompleto sem enviar', async () => {
    const { service, request } = make();
    await expect(service.submit({ ...ticket, title: '' })).rejects.toThrow('Preencha');
    expect(request).not.toHaveBeenCalled();
  });

  it.each([404, 429, 500])('HTTP %i vira erro', async (status) => {
    const { service } = make(vi.fn().mockResolvedValue(response(status)));
    await expect(service.submit(ticket)).rejects.toThrow();
  });

  it('certificado não reconhecido tem aviso próprio', async () => {
    const error = Object.assign(new Error('self-signed certificate in certificate chain'), { code: 'SELF_SIGNED_CERT_IN_CHAIN' });
    const { service } = make(vi.fn().mockRejectedValue(error));
    await expect(service.submit(ticket)).rejects.toThrow('certificado não reconhecido');
  });

  it('não expõe a URL do webhook no estado nem no erro de rede', async () => {
    const { service } = make(vi.fn().mockRejectedValue(new Error(`falha em ${URL_OK}`)));
    expect(JSON.stringify(service.getState())).not.toContain('segredo');
    const error = await service.submit(ticket).catch((e: Error) => e.message);
    expect(error).toContain('Google Chat');
    expect(error).not.toContain('segredo');
  });
});
