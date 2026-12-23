import React, { useEffect, useRef } from 'react';
import { monaco, setupSpecLanguages, SPEC_JSON_LANGUAGE } from './specMonaco';
import type { SpecFormat, SpecIssue } from '../../../utils/swagger/specTypes';

interface SpecCodeEditorProps {
  value: string;
  format: SpecFormat;
  issues: SpecIssue[];
  onChange: (value: string) => void;
  /** Linha a mostrar quando a pessoa clica num problema; `nonce` permite repetir o mesmo pulo. */
  reveal?: { line: number; nonce: number };
}

export const SpecCodeEditor: React.FC<SpecCodeEditorProps> = ({ value, format, issues, onChange, reveal }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const initialValueRef = useRef(value);

  useEffect(() => {
    if (!containerRef.current) return undefined;
    setupSpecLanguages();
    const editor = monaco.editor.create(containerRef.current, {
      value: initialValueRef.current,
      theme: 'vs-dark',
      automaticLayout: true,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      fontSize: 13,
      tabSize: 2,
      fontFamily: "'JetBrains Mono Variable', 'JetBrains Mono', Consolas, monospace",
      folding: true,
      ariaLabel: 'Editor da especificação'
    });
    editorRef.current = editor;
    const subscription = editor.onDidChangeModelContent(() => onChangeRef.current(editor.getValue()));
    return () => {
      subscription.dispose();
      editor.getModel()?.dispose();
      editor.dispose();
      editorRef.current = null;
    };
    // O editor nasce uma vez; texto e linguagem são sincronizados pelos efeitos abaixo.
  }, []);

  // Troca feita fora do editor (abrir arquivo, converter). `executeEdits` mantém o Ctrl+Z.
  useEffect(() => {
    const editor = editorRef.current;
    const model = editor?.getModel();
    if (!editor || !model || model.getValue() === value) return;
    editor.pushUndoStop();
    editor.executeEdits('spec', [{ range: model.getFullModelRange(), text: value }]);
    editor.pushUndoStop();
  }, [value]);

  useEffect(() => {
    const model = editorRef.current?.getModel();
    if (model) monaco.editor.setModelLanguage(model, format === 'json' ? SPEC_JSON_LANGUAGE : 'yaml');
  }, [format]);

  useEffect(() => {
    const model = editorRef.current?.getModel();
    if (!model) return;
    monaco.editor.setModelMarkers(
      model,
      'spec',
      issues
        .filter((issue) => issue.line)
        .map((issue) => ({
          severity: monaco.MarkerSeverity.Error,
          message: issue.message,
          startLineNumber: issue.line!,
          startColumn: issue.column || 1,
          endLineNumber: issue.line!,
          endColumn: model.getLineMaxColumn(Math.min(issue.line!, model.getLineCount()))
        }))
    );
  }, [issues]);

  useEffect(() => {
    if (!reveal) return;
    editorRef.current?.revealLineInCenter(reveal.line);
    editorRef.current?.setPosition({ lineNumber: reveal.line, column: 1 });
    editorRef.current?.focus();
  }, [reveal]);

  return <div ref={containerRef} className="h-full w-full min-h-0" />;
};
