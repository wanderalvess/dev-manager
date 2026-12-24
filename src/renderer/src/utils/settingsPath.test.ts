import { describe, expect, it } from 'vitest';
import { SETTINGS_SECTIONS } from '../components/settings/settingsSections';
import { settingsPath } from './settingsPath';

describe('settingsPath', () => {
  it('monta o caminho com o nome da seção no menu', () => {
    expect(settingsPath('dirs')).toBe(`Configurações › ${SETTINGS_SECTIONS.dirs.label}`);
    expect(settingsPath('debug')).toBe('Configurações › Ambiente de debug');
  });

  it('acrescenta o detalhe quando informado', () => {
    expect(settingsPath('karaf', 'Credenciais')).toBe('Configurações › Karaf › Credenciais');
  });
});
