import { describe, expect, it, vi } from 'vitest';
import { listenToEditorChanges } from './editorChangeListener';

function makeEditor() {
  let value = '';
  let listener = () => {};
  return {
    getValue: () => value,
    onDidChangeModelContent: (next: () => void) => {
      listener = next;
      return { dispose: () => {} };
    },
    type: (text: string) => {
      value = text;
      listener();
    }
  };
}

describe('listenToEditorChanges', () => {
  it('digitar depois de trocar de requisição altera a nova, não a que estava aberta na montagem', () => {
    const editor = makeEditor();
    const saved: Array<{ id: string; raw: string }> = [];
    const editing = (id: string) => (raw: string) => void saved.push({ id, raw });
    const onChangeRef = { current: editing('A') };
    listenToEditorChanges(editor, onChangeRef, { current: false });

    onChangeRef.current = editing('B');
    editor.type('{"novo":1}');

    expect(saved).toEqual([{ id: 'B', raw: '{"novo":1}' }]);
  });

  it('texto trocado pelo próprio app não conta como digitação', () => {
    const editor = makeEditor();
    const onChange = vi.fn();
    const updating = { current: true };
    listenToEditorChanges(editor, { current: onChange }, updating);
    editor.type('{}');
    expect(onChange).not.toHaveBeenCalled();
  });
});
