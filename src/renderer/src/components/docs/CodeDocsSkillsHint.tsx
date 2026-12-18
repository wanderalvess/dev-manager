import React, { useState } from 'react';
import { buildSkillPrompt, CODE_DOCS_SKILLS, SKILLS_NEXT_STEP } from '../../utils/codeDocsSkills';

interface CodeDocsSkillsHintProps {
  projectPath: string;
  reason: 'no-ai' | 'no-endpoints';
  onNavigateToSettings?: () => void;
}

/** Sugestão das skills que geram a documentação do código fora do Hub (sem IA conectada, ou quando o mapeamento achou nada). */
export const CodeDocsSkillsHint: React.FC<CodeDocsSkillsHintProps> = ({ projectPath, reason, onNavigateToSettings }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copy = (id: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };
  return (
    <aside aria-label="Skills para gerar a documentação do código" className="shrink-0 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 space-y-2.5">
      <div className="text-xs text-foreground">
        {reason === 'no-ai' ? (
          <>
            <strong>Nenhuma IA conectada.</strong> O mapeamento abaixo funciona sem IA, mas para uma documentação mais completa (fluxo de negócio, regras nos serviços e tabelas) peça ao Claude com uma destas skills:
          </>
        ) : (
          <>
            <strong>Nenhum endpoint Spring encontrado.</strong> Se o projeto usa outra tecnologia ou outro estilo, uma destas skills do Claude gera a documentação:
          </>
        )}
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        {CODE_DOCS_SKILLS.map((skill) => {
          const prompt = buildSkillPrompt(skill, projectPath);
          return (
            <div key={skill.id} className="rounded-lg border border-border bg-card px-3 py-2.5 space-y-1.5">
              <div className="text-xs font-bold text-foreground">{skill.title} · <span className="font-mono text-primary">{skill.id}</span></div>
              <div className="text-2xs text-muted-foreground">{skill.covers}</div>
              <div className="rounded-md bg-muted/50 px-2 py-1.5 text-2xs font-mono text-foreground break-words">{prompt}</div>
              <button type="button" onClick={() => copy(skill.id, prompt)} className="text-2xs font-semibold text-primary hover:underline cursor-pointer">
                {copiedId === skill.id ? 'Copiado!' : 'Copiar pedido'}
              </button>
            </div>
          );
        })}
      </div>
      <p className="text-2xs text-muted-foreground">
        {SKILLS_NEXT_STEP}
        {reason === 'no-ai' && onNavigateToSettings && (
          <>
            {' '}Ou conecte um provedor em{' '}
            <button type="button" onClick={onNavigateToSettings} className="font-semibold text-primary hover:underline cursor-pointer">Configurações → IA &amp; LLM</button>.
          </>
        )}
      </p>
    </aside>
  );
};
