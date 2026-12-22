import React from 'react';
import { GUIDE_CODE, GUIDE_H2, GUIDE_OL, GUIDE_P, GUIDE_UL, GuideNote, GuideSectionNav, GuideTable } from './guideParts';
import { SETUP_GUIDE_GAPS, SETUP_GUIDE_SOURCES, SETUP_SECTIONS, type SetupBlock } from './winthorSetupGuideData';

const PREFIX = 'setup-guia';

/** Bloco de texto, lista, código, aviso ou tabela. Usado também pelo guia do Zephyr. */
export const GuideBlock: React.FC<{ block: SetupBlock }> = ({ block }) => {
  switch (block.kind) {
    case 'p':
      return <p className={GUIDE_P}>{block.text}</p>;
    case 'ol':
      return (
        <ol className={`${GUIDE_OL} max-w-4xl`}>
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      );
    case 'ul':
      return (
        <ul className={`${GUIDE_UL} max-w-4xl`}>
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    case 'code':
      return <pre className={`${GUIDE_CODE} max-w-4xl overflow-x-auto rounded-xl border border-border/80 bg-muted/40 p-3 text-xs`}>{block.text}</pre>;
    case 'note':
      return <GuideNote tone={block.tone}>{block.text}</GuideNote>;
    case 'table':
      return <GuideTable head={block.head} rows={block.rows.map(([name, text, extra]) => ({ name, text, extra }))} />;
  }
};

/** Guia "Montagem do ambiente WinThor": instalação e configuração de WTA, WSH, PDV Omni e PDVSync, a partir dos documentos do time. */
export const WinthorSetupGuide: React.FC = () => (
  <article className="space-y-3">
    <header className="space-y-2">
      <h1 className="text-xl font-bold text-foreground">Montagem do ambiente WinThor</h1>
      <p className={GUIDE_P}>{SETUP_GUIDE_SOURCES}</p>
      <GuideNote tone="warning">{SETUP_GUIDE_GAPS}</GuideNote>
      <GuideSectionNav sections={SETUP_SECTIONS.map((s) => [s.id, s.label] as const)} prefix={PREFIX} />
    </header>
    {SETUP_SECTIONS.map((section) => (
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
