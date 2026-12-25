import { describe, expect, it } from 'vitest';
import { readWStartLog } from './winthorStartLog';

const at = '05/02/2026 13:55:33| ';
const request = (code: string) => `${at}Solicitação de abertura da rotina [ ${code} ]\r\n${at}Server: LOCAL\r\n${at}Carregando a rotina...\r\n`;
const kind = (line: string) => readWStartLog(`${request('316')}${at}${line}\r\n`, '316').outcome?.kind;

describe('readWStartLog', () => {
  it.each([
    ['Rotina foi carregada', 'loaded'],
    ['O diretório de rede é inválido! []', 'network-dir'],
    ['Parâmetros necessários faltando. Obrigatórios: [token]', 'session'],
    ['Erro ao carregar a rotina: Não é possível utilizar o arquivo "PCSIS316.PC".', 'file-in-use'],
    ['Erro ao carregar a rotina: Invalid Oracle Home: ', 'oracle-client'],
    ['Erro ao carregar a rotina: ORA-03135: connection lost contact', 'oracle'],
    ["Erro ao carregar a rotina: Access violation at address 00 in module 'WinthorStart.exe'", 'crash'],
    ['Erro ao carregar a rotina: motivo novo', 'failed']
  ])('%s', (line, expected) => expect(kind(line)).toBe(expected));

  it('lista os objetos desatualizados sem repetir', () => {
    const line = 'A rotina possui dependências desatualizadas: [{"rotina":"PCPEDIFV","versao":"1"},{"rotina":"PARAMETRO"},{"rotina":"PCPEDIFV"}]';
    expect(readWStartLog(`${request('316')}${at}${line}\n`, '316').outcome).toMatchObject({ kind: 'dependencies', objects: ['PCPEDIFV', 'PARAMETRO'] });
  });

  it('acentos perdidos (texto lido em outra codificação) não atrapalham', () => {
    expect(readWStartLog(`${at}Solicita\uFFFD\uFFFDo de abertura da rotina [ 316 ]\n${at}O diret\uFFFDrio de rede \uFFFD inv\uFFFDlido! []\n`, '316').outcome?.kind).toBe('network-dir');
  });

  it('não usa o desfecho de outra rotina', () => {
    expect(readWStartLog(`${request('203')}${at}Rotina foi carregada\n`, '316')).toEqual({ requested: false });
    expect(readWStartLog(`${request('316')}${request('203')}${at}Rotina foi carregada\n`, '316')).toEqual({ requested: true });
  });

  it('vale o último pedido da rotina', () => {
    expect(readWStartLog(`${request('316')}${at}Rotina foi carregada\n${request('316')}`, '316')).toEqual({ requested: true });
  });

  it('linha pela metade ainda não conta', () => {
    expect(readWStartLog(`${request('316')}${at}Rotina foi carregada`, '316')).toEqual({ requested: true });
  });
});
