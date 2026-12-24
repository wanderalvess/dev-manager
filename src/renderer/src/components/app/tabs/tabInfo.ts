import { getAppPage, type AppPage } from '../../../utils/appPages';

export type TabInfo = Pick<AppPage, 'label' | 'shortLabel' | 'icon'>;

export const getTabInfo = (id: string): TabInfo | undefined => getAppPage(id);
