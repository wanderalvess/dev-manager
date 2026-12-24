import { describe, expect, it } from 'vitest';
import type { KarafBundleInfo } from '../../../shared/types';
import { describeSelection, finishedBatchIds, listBatchTargets } from './karafBundleBatch';

const bundle = (id: string, state: KarafBundleInfo['state'] = 'Active'): KarafBundleInfo => ({
  id,
  state,
  name: `bundle-${id}`,
  version: '1.0.0'
});

describe('finishedBatchIds', () => {
  it('com sucesso, tira o lote inteiro da seleção', () => {
    expect(finishedBatchIds('restart', ['1', '2'], true, null)).toEqual(['1', '2']);
  });

  it('na falha, só sai quem ficou como pedido', () => {
    const after = [bundle('1', 'Active'), bundle('2', 'Resolved')];
    expect(finishedBatchIds('start', ['1', '2'], false, after)).toEqual(['1']);
    expect(finishedBatchIds('stop', ['1', '2'], false, after)).toEqual(['2']);
    expect(finishedBatchIds('uninstall', ['1', '3'], false, after)).toEqual(['3']);
  });

  it('na falha sem como saber, mantém todos marcados', () => {
    expect(finishedBatchIds('stop', ['1'], false, null)).toEqual([]);
    expect(finishedBatchIds('restart', ['1'], false, [bundle('1')])).toEqual([]);
  });
});

describe('describeSelection', () => {
  it('só cita os ocultos quando existem', () => {
    expect(describeSelection(1, 0)).toBe('1 selecionado');
    expect(describeSelection(5, 2)).toBe('5 selecionados, 2 ocultos pelo filtro');
  });
});

describe('listBatchTargets', () => {
  it('mostra os ocultos primeiro e corta a lista', () => {
    const text = listBatchTargets([bundle('1'), bundle('2'), bundle('3')], [{ id: '1' }, { id: '3' }], 2);
    expect(text.split('\n')).toEqual(['2  bundle-2  (oculto pelo filtro)', '1  bundle-1', 'e mais 1']);
  });
});
