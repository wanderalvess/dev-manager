import { describe, expect, it } from 'vitest';
import { EMPTY_TESTCOMPLETE_SETTINGS, readTestCompleteSettings } from './testCompleteSettings';

describe('readTestCompleteSettings', () => {
  it('aceita a ausência do campo e um formato errado', () => {
    for (const value of [undefined, null, 'x', [], 3]) expect(readTestCompleteSettings(value)).toEqual(EMPTY_TESTCOMPLETE_SETTINGS);
  });

  it('descarta só o que veio errado', () => {
    const value = { projects: [{ id: '1', routine: 'R', folder: 'C:\\p' }, { id: '2', routine: 'R', folder: '' }, null], fieldNames: { a: 'A', b: 2 }, values: [] };
    expect(readTestCompleteSettings(value)).toEqual({ projects: [{ id: '1', routine: 'R', folder: 'C:\\p' }], fieldNames: { a: 'A' }, values: {}, links: {}, suiteRoutines: {} });
  });
});
