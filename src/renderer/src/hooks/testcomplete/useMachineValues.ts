import { useMemo, useState } from 'react';

/** Valores que a automação calcula na hora: o que está salvo, mais o que a pessoa está digitando. */
export function useMachineValues(saved: Record<string, string>, onSave: (values: Record<string, string>) => void) {
  const [typed, setTyped] = useState<Record<string, string>>({});
  const values = useMemo(() => new Map(Object.entries({ ...saved, ...typed })), [saved, typed]);
  return {
    values,
    type: (name: string, value: string) => setTyped((t) => ({ ...t, [name]: value })),
    commit: (name: string) => {
      if (name in typed) onSave({ [name]: typed[name] });
    }
  };
}
