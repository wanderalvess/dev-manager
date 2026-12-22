/** Skills do Claude que mapeiam um projeto e geram documentação em Markdown; sugeridas quando o Hub não tem IA conectada. */
export interface CodeDocsSkill {
  id: 'map-java-project' | 'map-delphi-project';
  title: string;
  covers: string;
}

export const CODE_DOCS_SKILLS: CodeDocsSkill[] = [
  {
    id: 'map-java-project',
    title: 'Projetos Java',
    covers: 'Spring Boot, Jakarta EE, Quarkus e Micronaut: endpoints, DTOs, validações, regras nos serviços e tabelas usadas.'
  },
  {
    id: 'map-delphi-project',
    title: 'Projetos Delphi',
    covers: 'VCL, FMX, serviços Windows, DataSnap, Horse e DMVC: fluxo de controle e regras de negócio em forms, datamodules e SQL.'
  }
];

/** Pedido pronto para colar no Claude; sem caminho, deixa um marcador para a pessoa preencher. */
export function buildSkillPrompt(skill: CodeDocsSkill, projectPath: string): string {
  const where = projectPath.trim() || '<caminho do projeto>';
  return `Use a skill ${skill.id} para mapear o projeto em ${where} e gerar a documentação em Markdown na pasta docs/ dele.`;
}

/** Texto do passo seguinte: levar os arquivos gerados para o prompt-hub e importar. */
export const SKILLS_NEXT_STEP =
  'Depois, use "Importar pasta de documentos…" nesta tela com a pasta gerada: você revisa, publica em docs/Documentação do Código/<módulo>/, importa para o servidor e liga ao TDN em Ligar páginas.';
