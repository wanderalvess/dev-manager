interface EditorLike {
  getValue: () => string;
  onDidChangeModelContent: (listener: () => void) => { dispose: () => void };
}

/**
 * Avisa o que a pessoa digitou sempre pelo `onChange` mais recente. O editor nasce uma vez só: guardar o `onChange` da
 * montagem faria a digitação devolver a requisição daquela hora, e não a que está aberta agora.
 */
export function listenToEditorChanges(
  editor: EditorLike,
  onChangeRef: { current: ((value: string) => void) | undefined },
  isUpdatingFromProp: { current: boolean }
): { dispose: () => void } {
  return editor.onDidChangeModelContent(() => {
    if (!isUpdatingFromProp.current) onChangeRef.current?.(editor.getValue());
  });
}
