import { useEffect, useMemo, useState } from 'react';
import example from '../../components/http/swagger/exampleSpec.json?raw';
import { detectSpecFormat, parseSpecText } from '../../utils/swagger/specParse';
import { normalizeSpec } from '../../utils/swagger/specNormalize';
import { validateSpec } from '../../utils/swagger/specValidate';
import type { SpecIssue, SpecModel } from '../../utils/swagger/specTypes';

export const SPEC_DRAFT_STORAGE_KEY = 'devManager:swaggerDraft';
export const EXAMPLE_SPEC: string = example;

const PARSE_DELAY_MS = 350;

function readDraft(): string {
  try {
    return localStorage.getItem(SPEC_DRAFT_STORAGE_KEY) ?? EXAMPLE_SPEC;
  } catch {
    return EXAMPLE_SPEC;
  }
}

function analyze(text: string): { issues: SpecIssue[]; model: SpecModel | null } {
  const parsed = parseSpecText(text);
  if (!parsed.document) return { issues: parsed.issue ? [parsed.issue] : [], model: null };
  const issues = validateSpec(parsed.document);
  try {
    return { issues, model: normalizeSpec(parsed.document) };
  } catch {
    // Estrutura tão fora do esperado que nem dá para desenhar (ex.: "parameters" que não é lista).
    return { issues: [...issues, { severity: 'error', message: 'Não foi possível montar a documentação.' }], model: null };
  }
}

export function useSpecDocument() {
  const [text, setText] = useState(readDraft);
  const [settledText, setSettledText] = useState(text);
  // Enquanto a pessoa digita o documento quebra o tempo todo: o último que deu certo continua na tela.
  const [lastModel, setLastModel] = useState<SpecModel | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSettledText(text);
      try {
        localStorage.setItem(SPEC_DRAFT_STORAGE_KEY, text);
      } catch {
        /* sem espaço: o rascunho só vale para esta sessão */
      }
    }, PARSE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const { issues, model } = useMemo(() => analyze(settledText), [settledText]);

  useEffect(() => {
    if (model) setLastModel(model);
  }, [model]);

  const isEmpty = !settledText.trim();
  return {
    text,
    setText,
    format: detectSpecFormat(settledText),
    issues,
    model: isEmpty ? null : (model ?? lastModel),
    isStale: !isEmpty && !model && Boolean(lastModel)
  };
}
