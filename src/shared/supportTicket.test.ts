import { describe, expect, it } from 'vitest';
import {
  SUPPORT_GENERAL_MODULE,
  SUPPORT_MAX_DESCRIPTION,
  buildSupportProtocol,
  buildSupportTicketMessage,
  isGoogleChatWebhookUrl,
  sanitizeSupportTicketInput
} from './supportTicket';

const raw = (extra: Record<string, unknown> = {}) => ({
  type: 'bug',
  module: 'git',
  title: 'Não abre',
  description: 'Clico e nada acontece',
  name: 'Ana',
  includeEnvironment: true,
  ...extra
});
const env = { appVersion: '1.2.3', system: 'Windows 10' };

describe('sanitizeSupportTicketInput', () => {
  it.each(['title', 'description', 'name', 'type'])('recusa sem %s', (field) => {
    expect(sanitizeSupportTicketInput(raw({ [field]: '  ' }))).toBeNull();
  });

  it('feedback pede nota, dispensa título e pode ser anônimo', () => {
    const feedback = { type: 'feedback', description: 'Bom', rating: 4 };
    expect(sanitizeSupportTicketInput(feedback)).toMatchObject({ rating: 4 });
    expect(sanitizeSupportTicketInput({ ...feedback, rating: 6 })).toBeNull();
    expect(sanitizeSupportTicketInput({ ...feedback, contact: 'ana@example.invalid' })).not.toHaveProperty('contact');
  });

  it('limita o texto, junta o título numa linha e troca módulo desconhecido pelo geral', () => {
    const t = sanitizeSupportTicketInput(raw({ title: 'a\n b', description: 'x'.repeat(9000), module: 'nao-existe' }));
    expect(t).toMatchObject({ title: 'a b', module: SUPPORT_GENERAL_MODULE });
    expect(t?.description).toHaveLength(SUPPORT_MAX_DESCRIPTION);
  });

  it('só leva o ambiente com marcação explícita', () => {
    expect(sanitizeSupportTicketInput(raw({ includeEnvironment: 'sim' }))?.includeEnvironment).toBe(false);
  });
});

describe('isGoogleChatWebhookUrl', () => {
  it('aceita o webhook de um espaço', () => {
    expect(isGoogleChatWebhookUrl('https://chat.googleapis.com/v1/spaces/AAA/messages?key=k&token=t')).toBe(true);
  });

  it.each([
    '',
    'http://chat.googleapis.com/v1/spaces/AAA/messages?key=k&token=t',
    'https://chat.googleapis.com.example.invalid/v1/spaces/AAA/messages?key=k&token=t',
    'https://chat.googleapis.com/v1/spaces/AAA/messages',
    'https://chat.googleapis.com/v1/outra?key=k&token=t'
  ])('recusa %s', (url) => expect(isGoogleChatWebhookUrl(url)).toBe(false));
});

describe('mensagem', () => {
  it('protocolo usa a data e quatro caracteres', () => {
    expect(buildSupportProtocol(new Date(2026, 11, 2), '9f-3abc')).toBe('HUB-20261202-9F3A');
  });

  it('leva os dados do chamado e o ambiente só quando marcado', () => {
    const t = sanitizeSupportTicketInput(raw({ contact: 'ana@example.invalid' }))!;
    const text = buildSupportTicketMessage(t, 'HUB-1', 'Git', env);
    expect(text).toContain('*Erro* · HUB-1');
    expect(text).toContain('De: Ana (ana@example.invalid)');
    expect(text).toContain('Hub 1.2.3 · Windows 10');
    expect(buildSupportTicketMessage({ ...t, includeEnvironment: false }, 'HUB-1', 'Git', env)).not.toContain('1.2.3');
  });

  it('feedback mostra as estrelas e avisa quando é anônimo', () => {
    const t = sanitizeSupportTicketInput({ type: 'feedback', description: 'Bom', rating: 4 })!;
    const text = buildSupportTicketMessage(t, 'P', 'Git', env);
    expect(text).toContain('★★★★☆');
    expect(text).toContain('De: não se identificou');
  });

  it('não deixa o texto mencionar o espaço nem disfarçar link, mas preserva XML', () => {
    const t = sanitizeSupportTicketInput(raw({ title: '<users/all>', description: '<https://x.invalid|ok> <bean id="a"/>' }))!;
    const text = buildSupportTicketMessage(t, 'P', 'Git', env);
    expect(text).not.toMatch(/<users\/|<https/);
    expect(text).toContain('<bean id="a"/>');
  });
});
