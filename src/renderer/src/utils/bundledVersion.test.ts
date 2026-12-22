import { expect, it } from 'vitest';
import { version } from '../../../../package.json';
import { BUNDLED_APP_VERSION } from './bundledVersion';

it('a interface usa a versão do package.json', () => {
  expect(BUNDLED_APP_VERSION).toBe(version);
});
