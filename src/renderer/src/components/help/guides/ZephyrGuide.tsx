import React from 'react';
import { GUIDE_H2, GUIDE_P, GuideNote, GuideSectionNav } from './guideParts';
import { GuideBlock } from './WinthorSetupGuide';
import { ZEPHYR_GUIDE_INTRO, ZEPHYR_GUIDE_SECTIONS } from './zephyrGuideData';

const PREFIX = 'zephyr-guia';

/** Guia "Casos e ciclos no Zephyr": do cadastro do servidor MCP ao ciclo criado. */
export const ZephyrGuide: React.FC = () => (
  <article className="space-y-3">
    <header className="space-y-2">
      <h1 className="text-xl font-bold text-foreground">Casos e ciclos no Zephyr</h1>
      <p className={GUIDE_P}>{ZEPHYR_GUIDE_INTRO}</p>
      <GuideNote>Nada é gravado no Zephyr sem você ler e autorizar. Disponível só no app desktop.</GuideNote>
      <GuideSectionNav sections={ZEPHYR_GUIDE_SECTIONS.map((s) => [s.id, s.label] as const)} prefix={PREFIX} />
    </header>
    {ZEPHYR_GUIDE_SECTIONS.map((section) => (
      <section key={section.id} className="space-y-2">
        <h2 id={`${PREFIX}-${section.id}`} className={GUIDE_H2}>
          {section.title}
        </h2>
        {section.blocks.map((block, i) => (
          <GuideBlock key={i} block={block} />
        ))}
      </section>
    ))}
  </article>
);
