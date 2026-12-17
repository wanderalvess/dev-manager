import path from 'path';
import zlib from 'zlib';
import { describe, expect, it } from 'vitest';
import {
  buildArtifactFileName,
  buildArtifactZipUrl,
  buildFindDefinitionsUrl,
  buildFindReleaseDefinitionsUrl,
  buildListBuildsUrl,
  buildListReleasesUrl,
  buildPipelineBuildsUrl,
  parseDefinitionsResponse,
  parseReleasesResponse,
  unwrapGzip,
  isValidAzureTarget,
  normalizeBranchRef,
  parseArtifactsResponse,
  parseBuildsResponse,
  resolveArtifactsDir,
  shouldSendAuthTo
} from './azurePipelineUtils';

const target = { org: 'minha-org', project: 'Projeto WinThor' };

describe('isValidAzureTarget', () => {
  it('aceita org e projeto comuns', () => {
    expect(isValidAzureTarget(target)).toBe(true);
  });

  it('recusa separadores e traversal', () => {
    expect(isValidAzureTarget({ org: 'org/../x', project: 'p' })).toBe(false);
    expect(isValidAzureTarget({ org: 'org', project: 'p?x=1' })).toBe(false);
    expect(isValidAzureTarget({ org: 'org', project: 'a..b' })).toBe(false);
    expect(isValidAzureTarget(null)).toBe(false);
  });
});

describe('urls', () => {
  it('normaliza a branch para refs/heads', () => {
    expect(normalizeBranchRef('main')).toBe('refs/heads/main');
    expect(normalizeBranchRef('refs/heads/dev')).toBe('refs/heads/dev');
    expect(normalizeBranchRef('  ')).toBeUndefined();
  });

  it('monta a listagem de builds com filtro e teto de 50', () => {
    const url = new URL(buildListBuildsUrl(target, 'main', 500));
    expect(url.hostname).toBe('dev.azure.com');
    expect(url.pathname).toBe('/minha-org/Projeto%20WinThor/_apis/build/builds');
    expect(url.searchParams.get('$top')).toBe('50');
    expect(url.searchParams.get('branchName')).toBe('refs/heads/main');
    expect(url.searchParams.get('statusFilter')).toBe('completed');
  });

  it('codifica o nome do artefato no download', () => {
    const url = new URL(buildArtifactZipUrl(target, 42, 'drop & pacote'));
    expect(url.searchParams.get('artifactName')).toBe('drop & pacote');
    expect(url.searchParams.get('$format')).toBe('zip');
  });
});

describe('parsers', () => {
  it('extrai os campos do build', () => {
    const [b] = parseBuildsResponse({
      value: [
        {
          id: 7,
          buildNumber: '20261019.3',
          definition: { id: 3, name: 'ci-winthor' },
          status: 'completed',
          result: 'succeeded',
          sourceBranch: 'refs/heads/main',
          sourceVersion: 'abcdef1234567890',
          requestedFor: { displayName: 'Fulano' },
          _links: { web: { href: 'https://dev.azure.com/x' } }
        },
        { buildNumber: 'sem-id' }
      ]
    });
    expect(b).toMatchObject({ id: 7, pipelineName: 'ci-winthor', sourceBranch: 'main', sourceVersion: 'abcdef12' });
  });

  it('lê tamanho do artefato quando existe', () => {
    const list = parseArtifactsResponse({
      value: [
        { id: 1, name: 'drop', resource: { type: 'Container', properties: { artifactsize: '2048' } } },
        { id: 2, name: 'app', resource: { type: 'PipelineArtifact' } },
        { id: 3 }
      ]
    });
    expect(list).toHaveLength(2);
    expect(list[0].sizeBytes).toBe(2048);
    expect(list[1].sizeBytes).toBeUndefined();
  });

  it('tolera resposta vazia', () => {
    expect(parseBuildsResponse(null)).toEqual([]);
    expect(parseArtifactsResponse({})).toEqual([]);
  });
});

describe('arquivo e destino', () => {
  it('gera nome de arquivo sem separadores nem traversal', () => {
    expect(buildArtifactFileName('2026.1', 'drop')).toBe('2026.1_drop.zip');
    const nasty = buildArtifactFileName('..', '..\\..\\Windows/x');
    expect(nasty).not.toMatch(/[\\/]/);
    expect(nasty.endsWith('.zip')).toBe(true);
  });

  it('só manda o PAT para dev.azure.com em https', () => {
    expect(shouldSendAuthTo('https://dev.azure.com/org/_apis/x')).toBe(true);
    expect(shouldSendAuthTo('https://artprodcus3.artifacts.visualstudio.com/x?sig=1')).toBe(false);
    expect(shouldSendAuthTo('http://dev.azure.com/x')).toBe(false);
    expect(shouldSendAuthTo('nao-e-url')).toBe(false);
  });

  it('usa Downloads quando a pasta não está configurada', () => {
    expect(resolveArtifactsDir('', '/home/u')).toBe(path.join('/home/u', 'Downloads', 'HubManager-Azure'));
    expect(resolveArtifactsDir(' /tmp/a ', '/home/u')).toBe(path.resolve('/tmp/a'));
  });
});

describe('pipeline de rotina (PCSIS<código>)', () => {
  it('busca a definição pelo nome, codificado', () => {
    const url = new URL(buildFindDefinitionsUrl(target, 'PCSIS132'));
    expect(url.pathname).toBe('/minha-org/Projeto%20WinThor/_apis/build/definitions');
    expect(url.searchParams.get('name')).toBe('PCSIS132');
  });

  it('lista builds concluídas de um pipeline, com a versão exata quando informada', () => {
    const url = new URL(buildPipelineBuildsUrl(target, 7, { buildNumber: '30.1.2.45', top: 10 }));
    expect(url.searchParams.get('definitions')).toBe('7');
    expect(url.searchParams.get('buildNumber')).toBe('30.1.2.45');
    expect(url.searchParams.get('statusFilter')).toBe('completed');
    expect(url.searchParams.get('$top')).toBe('10');
    expect(new URL(buildPipelineBuildsUrl(target, 7)).searchParams.has('buildNumber')).toBe(false);
  });

  it('limita o $top a 50', () => {
    expect(new URL(buildPipelineBuildsUrl(target, 7, { top: 999 })).searchParams.get('$top')).toBe('50');
  });

  it('parseDefinitionsResponse ignora itens sem id ou nome', () => {
    expect(parseDefinitionsResponse({ value: [{ id: 3, name: 'PCSIS132' }, { name: 'x' }, { id: 4 }] })).toEqual([{ id: 3, name: 'PCSIS132' }]);
    expect(parseDefinitionsResponse(null)).toEqual([]);
  });
});

describe('unwrapGzip', () => {
  it('remove a camada GZIP e deixa o resto como está', () => {
    const zipLike = Buffer.from('PK\x03\x04conteudo', 'latin1');
    expect(unwrapGzip(zlib.gzipSync(zipLike)).equals(zipLike)).toBe(true);
    expect(unwrapGzip(zipLike)).toBe(zipLike);
  });
  it('recusa saída acima do teto', () => {
    expect(() => unwrapGzip(zlib.gzipSync(Buffer.alloc(1000)), 100)).toThrow();
  });
});

describe('releases clássicas (host vsrm)', () => {
  it('busca a definição de release no host vsrm, com o texto codificado', () => {
    const url = new URL(buildFindReleaseDefinitionsUrl(target, 'PCSIS2130'));
    expect(url.origin).toBe('https://vsrm.dev.azure.com');
    expect(url.pathname).toBe('/minha-org/Projeto%20WinThor/_apis/release/definitions');
    expect(url.searchParams.get('searchText')).toBe('PCSIS2130');
    expect(url.searchParams.get('api-version')).toBe('7.1');
  });

  it('lista as releases da definição com estágios e artefatos, limitando o $top', () => {
    const url = new URL(buildListReleasesUrl(target, 7, 500));
    expect(url.origin).toBe('https://vsrm.dev.azure.com');
    expect(url.pathname).toBe('/minha-org/Projeto%20WinThor/_apis/release/releases');
    expect(url.searchParams.get('definitionId')).toBe('7');
    expect(url.searchParams.get('$top')).toBe('100');
    expect(url.searchParams.get('$expand')).toBe('environments,artifacts');
    expect(url.searchParams.get('queryOrder')).toBe('descending');
  });

  it('reduz a resposta ao que o Hub usa: estágios na ordem do rank e a versão/branch da build', () => {
    const releases = parseReleasesResponse({
      value: [
        {
          id: 154,
          name: 'Release-154',
          createdOn: '2026-12-11T17:27:43Z',
          createdBy: { displayName: 'RC' },
          environments: [
            { name: 'CCW - Produção', rank: 3, status: 'notStarted' },
            { name: 'CCW Suporte', rank: 1, status: 'succeeded' },
            { name: 'CCW - Corrente', rank: 2, status: 'inProgress' }
          ],
          artifacts: [
            {
              type: 'Build',
              definitionReference: {
                version: { id: '7183923', name: '38.0.0.80' },
                branch: { name: 'refs/heads/support/38.0' }
              }
            }
          ]
        },
        { name: 'sem id' }
      ]
    });
    expect(releases).toHaveLength(1);
    expect(releases[0]).toMatchObject({ id: 154, name: 'Release-154', createdBy: 'RC' });
    expect(releases[0].stages.map((s) => s.name)).toEqual(['CCW Suporte', 'CCW - Corrente', 'CCW - Produção']);
    expect(releases[0].artifacts[0]).toEqual({ type: 'Build', version: '38.0.0.80', buildId: 7183923, branch: 'support/38.0' });
  });

  it('tolera release sem estágios, sem artefatos e build id inválido', () => {
    const [release] = parseReleasesResponse({
      value: [{ id: 1, artifacts: [{ type: 'Build', definitionReference: { version: { id: 'x', name: '' } } }] }]
    });
    expect(release.stages).toEqual([]);
    expect(release.artifacts[0]).toMatchObject({ version: undefined, buildId: undefined });
    expect(parseReleasesResponse(null)).toEqual([]);
  });
});

describe('releases clássicas (host vsrm)', () => {
  it('busca a definição de release no host vsrm, com o texto codificado', () => {
    const url = new URL(buildFindReleaseDefinitionsUrl(target, 'PCSIS2130'));
    expect(url.origin).toBe('https://vsrm.dev.azure.com');
    expect(url.pathname).toBe('/minha-org/Projeto%20WinThor/_apis/release/definitions');
    expect(url.searchParams.get('searchText')).toBe('PCSIS2130');
    expect(url.searchParams.get('api-version')).toBe('7.1');
  });

  it('lista as releases da definição com estágios e artefatos, limitando o $top', () => {
    const url = new URL(buildListReleasesUrl(target, 7, 500));
    expect(url.origin).toBe('https://vsrm.dev.azure.com');
    expect(url.pathname).toBe('/minha-org/Projeto%20WinThor/_apis/release/releases');
    expect(url.searchParams.get('definitionId')).toBe('7');
    expect(url.searchParams.get('$top')).toBe('100');
    expect(url.searchParams.get('$expand')).toBe('environments,artifacts');
    expect(url.searchParams.get('queryOrder')).toBe('descending');
  });

  it('reduz a resposta ao que o Hub usa: estágios na ordem do rank e a versão/branch da build', () => {
    const releases = parseReleasesResponse({
      value: [
        {
          id: 154,
          name: 'Release-154',
          createdOn: '2026-12-11T17:27:43Z',
          createdBy: { displayName: 'RC' },
          environments: [
            { name: 'CCW - Produção', rank: 3, status: 'notStarted' },
            { name: 'CCW Suporte', rank: 1, status: 'succeeded' },
            { name: 'CCW - Corrente', rank: 2, status: 'inProgress' }
          ],
          artifacts: [
            {
              type: 'Build',
              definitionReference: {
                version: { id: '7183923', name: '38.0.0.80' },
                branch: { name: 'refs/heads/support/38.0' }
              }
            }
          ]
        },
        { name: 'sem id' }
      ]
    });
    expect(releases).toHaveLength(1);
    expect(releases[0]).toMatchObject({ id: 154, name: 'Release-154', createdBy: 'RC' });
    expect(releases[0].stages.map((s) => s.name)).toEqual(['CCW Suporte', 'CCW - Corrente', 'CCW - Produção']);
    expect(releases[0].artifacts[0]).toEqual({ type: 'Build', version: '38.0.0.80', buildId: 7183923, branch: 'support/38.0' });
  });

  it('tolera release sem estágios, sem artefatos e build id inválido', () => {
    const [release] = parseReleasesResponse({
      value: [{ id: 1, artifacts: [{ type: 'Build', definitionReference: { version: { id: 'x', name: '' } } }] }]
    });
    expect(release.stages).toEqual([]);
    expect(release.artifacts[0]).toMatchObject({ version: undefined, buildId: undefined });
    expect(parseReleasesResponse(null)).toEqual([]);
  });
});

