import { describe, it, expect } from 'vitest';
import { buildProfileFromDependencyChain, resolveKarafCommands, validateDependencyChain } from './dependencyChainUtils';
import type { DependencyChainNode } from '../../../shared/types';

describe('dependencyChainUtils', () => {
  const sampleNodes: DependencyChainNode[] = [
    {
      id: 'node-1',
      projectName: 'winthor-venda',
      projectPath: 'C:\\projetos\\winthor-venda',
      skipTests: true
    },
    {
      id: 'node-2',
      projectName: 'winthor-pedido-venda',
      projectPath: 'C:\\projetos\\winthor-pedido-venda',
      skipTests: true
    },
    {
      id: 'node-3',
      projectName: 'winthor-integracao-varejo',
      projectPath: 'C:\\projetos\\winthor-integracao-varejo',
      skipTests: true
    }
  ];
  const karafCommands = {
    repoCommand: 'feature:repo-add mvn:br.com.x/varejo-features/3.2.1/xml/features',
    installCommand: 'feature:install -r -u varejo/3.2.1'
  };

  it('deve validar corretamente que nós repetidos ou menos de 2 nós são rejeitados', () => {
    expect(validateDependencyChain([]).valid).toBe(false);
    expect(validateDependencyChain([sampleNodes[0]]).valid).toBe(false);

    const duplicated = [sampleNodes[0], sampleNodes[1], sampleNodes[0]];
    expect(validateDependencyChain(duplicated).valid).toBe(false);

    expect(validateDependencyChain(sampleNodes).valid).toBe(true);
  });

  it('deve construir uma esteira completa de etapas com compilação e sincronização de pom.xml', () => {
    const profile = buildProfileFromDependencyChain('Esteira Varejo Completa', sampleNodes, true, karafCommands);

    expect(profile.name).toBe('Esteira Varejo Completa');
    // Para 3 nós com deploy final:
    // 1. build node-1
    // 2. sync node-1 -> node-2
    // 3. build node-2
    // 4. sync node-2 -> node-3
    // 5. build node-3
    // 6. registrar o repositório no karaf
    // 7. instalar a feature
    expect(profile.steps).toHaveLength(7);

    expect(profile.steps[0].type).toBe('maven-build');
    expect(profile.steps[0].projectPath).toBe('C:\\projetos\\winthor-venda');

    expect(profile.steps[1].type).toBe('pom-sync-version');
    expect(profile.steps[1].sourceProjectPath).toBe('C:\\projetos\\winthor-venda');
    expect(profile.steps[1].targetProjectPath).toBe('C:\\projetos\\winthor-pedido-venda');
    expect(profile.steps[1].createPomBackup).toBe(true);

    expect(profile.steps[2].type).toBe('maven-build');
    expect(profile.steps[2].projectPath).toBe('C:\\projetos\\winthor-pedido-venda');

    expect(profile.steps[3].type).toBe('pom-sync-version');
    expect(profile.steps[3].sourceProjectPath).toBe('C:\\projetos\\winthor-pedido-venda');
    expect(profile.steps[3].targetProjectPath).toBe('C:\\projetos\\winthor-integracao-varejo');

    expect(profile.steps[4].type).toBe('maven-build');
    expect(profile.steps[4].projectPath).toBe('C:\\projetos\\winthor-integracao-varejo');

    expect(profile.steps[5]).toMatchObject({ type: 'karaf-command', command: karafCommands.repoCommand });
    expect(profile.steps[6]).toMatchObject({ type: 'karaf-command', command: karafCommands.installCommand });
  });

  it('reordenar as camadas leva a instalação junto para a nova última', () => {
    const reordered = [sampleNodes[2], sampleNodes[0], sampleNodes[1]];
    const karafSteps = buildProfileFromDependencyChain('Cadeia', reordered, true, karafCommands).steps.filter(
      (s) => s.type === 'karaf-command'
    );
    expect(karafSteps.map((s) => s.projectPath)).toEqual([sampleNodes[1].projectPath, sampleNodes[1].projectPath]);
  });

  it('sem comandos do Karaf, a cadeia só compila', () => {
    const steps = buildProfileFromDependencyChain('Cadeia', sampleNodes, true, null).steps;
    expect(steps.some((s) => s.type === 'karaf-command')).toBe(false);
  });
});

describe('resolveKarafCommands', () => {
  const pom = {
    groupId: 'br.com.x',
    artifactId: 'varejo',
    version: '3.2.1',
    modules: [],
    suggestedRepoCommand: 'feature:repo-add mvn:br.com.x/varejo/3.2.1/xml/features',
    suggestedInstallCommand: 'feature:install -r -u varejo/3.2.1'
  };

  it('usa os comandos lidos do pom', () => {
    expect(resolveKarafCommands(pom)).toEqual({
      repoCommand: pom.suggestedRepoCommand,
      installCommand: pom.suggestedInstallCommand
    });
  });

  it('recusa pom ausente, propriedade não resolvida e coordenada vazia', () => {
    expect(resolveKarafCommands(null)).toBeNull();
    expect(resolveKarafCommands({ ...pom, suggestedInstallCommand: 'feature:install varejo/${revision}' })).toBeNull();
    expect(resolveKarafCommands({ ...pom, suggestedRepoCommand: 'feature:repo-add mvn:/varejo/1.0/xml/features' })).toBeNull();
    expect(resolveKarafCommands({ ...pom, suggestedRepoCommand: 'feature:repo-add mvn:br.com.x//1.0/xml/features' })).toBeNull();
  });
});
