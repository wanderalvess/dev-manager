import { FEEDBACK_GENERAL_MODULE } from '../../../../shared/feedback';
import { NAV_THEME_GROUPS } from '../header/headerNavConfig';

export interface FeedbackModuleOption {
  id: string;
  label: string;
}

/** "O Hub como um todo" e, depois, cada página do menu (os ids são os de appModules). */
export const FEEDBACK_MODULE_OPTIONS: FeedbackModuleOption[] = [
  { id: FEEDBACK_GENERAL_MODULE, label: 'O Hub como um todo' },
  ...NAV_THEME_GROUPS.flatMap((group) => group.items.map((item) => ({ id: item.id, label: item.label })))
];

export const feedbackModuleLabel = (id: string): string => FEEDBACK_MODULE_OPTIONS.find((o) => o.id === id)?.label ?? 'O Hub como um todo';
