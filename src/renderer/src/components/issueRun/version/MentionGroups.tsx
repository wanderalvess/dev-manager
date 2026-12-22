import React from 'react';
import type { JiraVersionMention } from '../../../../../shared/types';
import { formatAzureBuildDate } from '../../../utils/ccwModalUtils';
import { BRANCH_LABEL, groupByRoutine, mentionKey, SOURCE_LABEL } from '../../../utils/issueRunVersion';

interface MentionGroupsProps {
  mentions: JiraVersionMention[];
  branched: boolean;
  pickedKey: string | null;
  disabled: boolean;
  onPick: (m: JiraVersionMention) => void;
}

/** Versões agrupadas por rotina; cada linha é um botão que escolhe a versão. */
export const MentionGroups: React.FC<MentionGroupsProps> = ({ mentions, branched, pickedKey, disabled, onPick }) => (
  <>
    {groupByRoutine(mentions).map((group) => (
      <section key={group.routine ?? 'none'} aria-label={group.routine ? `Rotina ${group.routine}` : 'Rotina não citada'}>
        <h3 className="mb-1.5 text-sm font-semibold text-foreground">{group.routine ? `Rotina ${group.routine}` : 'Rotina não citada'}</h3>
        <ul className="space-y-1.5">
          {group.mentions.map((m) => {
            const selected = mentionKey(m) === pickedKey;
            return (
              <li key={mentionKey(m)}>
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={selected}
                  onClick={() => onPick(m)}
                  className={`w-full px-4 py-2 rounded-xl border flex items-center gap-4 text-left text-sm cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                    selected ? 'bg-primary/10 border-primary' : 'border-input hover:bg-muted/40'
                  }`}
                >
                  <span className="font-mono font-bold text-foreground min-w-28 shrink-0">{m.version}</span>
                  {branched && (
                    <span className="w-32 shrink-0">
                      {m.branch && (
                        <span className="px-2 py-0.5 rounded-full bg-muted text-xs font-medium text-foreground">{BRANCH_LABEL[m.branch]}</span>
                      )}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground shrink-0">{formatAzureBuildDate(m.created)}</span>
                  <span className="text-xs text-muted-foreground truncate ml-auto">
                    {[m.issueKey, SOURCE_LABEL[m.source], m.author].filter(Boolean).join(' · ')}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    ))}
  </>
);
