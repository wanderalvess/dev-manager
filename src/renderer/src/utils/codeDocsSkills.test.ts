import { describe, expect, it } from 'vitest';
import { buildSkillPrompt, CODE_DOCS_SKILLS } from './codeDocsSkills';

describe('codeDocsSkills', () => {
  it('oferece as skills de Java e de Delphi', () => {
    expect(CODE_DOCS_SKILLS.map((s) => s.id)).toEqual(['map-java-project', 'map-delphi-project']);
  });

  it('monta o pedido com o caminho do projeto ou com um marcador', () => {
    const [java] = CODE_DOCS_SKILLS;
    expect(buildSkillPrompt(java, ' C:\\projetos\\api-preco ')).toBe(
      'Use a skill map-java-project para mapear o projeto em C:\\projetos\\api-preco e gerar a documentação em Markdown na pasta docs/ dele.'
    );
    expect(buildSkillPrompt(java, '')).toContain('<caminho do projeto>');
  });
});
