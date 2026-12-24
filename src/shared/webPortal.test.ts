import { describe, expect, it } from 'vitest';
import { getWebPort, getWebUrl, resolveWebPortal, webPortForNewWtaUrl } from './webPortal';

describe('resolveWebPortal', () => {
  it('sem porta gravada (ou com a padrão) segue o endereço do WTA, inclusive outro servidor', () => {
    expect(resolveWebPortal({ wtaUrl: 'http://localhost:8080' })).toEqual({ origin: 'http://localhost:8080', port: 8080, conflict: false });
    expect(resolveWebPortal({ webPort: 8889, wtaUrl: 'https://wta.exemplo.com' })).toEqual({
      origin: 'https://wta.exemplo.com',
      port: 443,
      conflict: false
    });
  });

  it('aceita o endereço sem http:// e com barra ou caminho no fim', () => {
    expect(resolveWebPortal({ wtaUrl: 'localhost:9000/' }).origin).toBe('http://localhost:9000');
    expect(resolveWebPortal({ wtaUrl: ' http://10.0.0.5:8889/web ' }).origin).toBe('http://10.0.0.5:8889');
  });

  it('porta personalizada igual à do endereço usa o servidor do endereço', () => {
    expect(resolveWebPortal({ webPort: 8080, wtaUrl: 'http://10.0.0.5:8080' })).toEqual({
      origin: 'http://10.0.0.5:8080',
      port: 8080,
      conflict: false
    });
  });

  it('porta personalizada diferente continua valendo e avisa da divergência', () => {
    expect(resolveWebPortal({ webPort: 9090, wtaUrl: 'http://localhost:8889' })).toEqual({
      origin: 'http://localhost:9090',
      port: 9090,
      conflict: true
    });
  });

  it('endereço inválido, vazio ou de outro protocolo cai no localhost', () => {
    for (const wtaUrl of [undefined, '', 'http://', 'ftp://servidor']) {
      expect(resolveWebPortal({ wtaUrl })).toEqual({ origin: 'http://localhost:8889', port: 8889, conflict: false });
    }
    expect(resolveWebPortal({ webPort: 9090, wtaUrl: 'http://' }).port).toBe(9090);
  });

  it('sem endereço do WTA usa a porta monitorada do portal, como antes', () => {
    expect(getWebPort(undefined, [{ port: 7000, label: 'Portal Web Local', enabled: true }])).toBe(7000);
    expect(getWebPort({ monitoredPorts: [{ port: 7000, label: 'Portal', enabled: false }] })).toBe(8889);
  });
});

describe('getWebUrl', () => {
  it('junta o caminho do portal ou o pedido por quem chama', () => {
    const settings = { wtaUrl: 'http://localhost:8889', webPath: '/web' };
    expect(getWebUrl(settings)).toBe('http://localhost:8889/web');
    expect(getWebUrl(settings, 'system/console')).toBe('http://localhost:8889/system/console');
  });
});

describe('webPortForNewWtaUrl', () => {
  it('quem seguia o endereço continua seguindo depois da troca', () => {
    expect(webPortForNewWtaUrl({ webPort: 8080, wtaUrl: 'http://localhost:8080' })).toBe(8889);
    expect(webPortForNewWtaUrl({ webPort: 8889, wtaUrl: 'http://localhost:8080' })).toBe(8889);
    expect(webPortForNewWtaUrl({ wtaUrl: 'http://localhost:8080' })).toBeUndefined();
  });

  it('porta personalizada não muda sozinha', () => {
    expect(webPortForNewWtaUrl({ webPort: 9090, wtaUrl: 'http://localhost:8889' })).toBe(9090);
    expect(webPortForNewWtaUrl({ webPort: 9090, wtaUrl: '' })).toBe(9090);
  });
});
