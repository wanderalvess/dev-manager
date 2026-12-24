import React, { useState } from 'react';

const SIDEBAR_KEY = 'devManager:sqlSidebarCollapsed';
const EDITOR_MAXIMIZED_KEY = 'devManager:sqlEditorMaximized';
const SIDEBAR_WIDTH_KEY = 'devManager:sqlSidebarWidth';

export const SIDEBAR_WIDTH = { min: 220, max: 560, initial: 288 };

export const clampSidebarWidth = (width: number): number =>
  Number.isFinite(width) && width > 0 ? Math.round(Math.min(SIDEBAR_WIDTH.max, Math.max(SIDEBAR_WIDTH.min, width))) : SIDEBAR_WIDTH.initial;

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

function readWidth(): number {
  try {
    return clampSidebarWidth(Number(localStorage.getItem(SIDEBAR_WIDTH_KEY)));
  } catch {
    return SIDEBAR_WIDTH.initial;
  }
}

function writeFlag(key: string, value: boolean | number): void {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* ignore storage error */
  }
}

/** Estado de layout do DB Studio (sidebar recolhida, largura dela e editor maximizado), persistido no localStorage. */
export function useDatabaseLayout() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => readFlag(SIDEBAR_KEY));
  const [isEditorMaximized, setIsEditorMaximized] = useState<boolean>(() => readFlag(EDITOR_MAXIMIZED_KEY));

  const [sidebarWidth, setSidebarWidth] = useState<number>(readWidth);

  const handleSidebarResize = (width: number) => {
    const next = clampSidebarWidth(width);
    setSidebarWidth(next);
    writeFlag(SIDEBAR_WIDTH_KEY, next);
  };

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      writeFlag(SIDEBAR_KEY, next);
      return next;
    });
  };

  const handleSetEditorMaximized: React.Dispatch<React.SetStateAction<boolean>> = (valOrFn) => {
    setIsEditorMaximized((prev) => {
      const next = typeof valOrFn === 'function' ? valOrFn(prev) : valOrFn;
      writeFlag(EDITOR_MAXIMIZED_KEY, next);
      return next;
    });
  };

  return { isSidebarCollapsed, isEditorMaximized, sidebarWidth, handleSidebarResize, handleToggleSidebar, handleSetEditorMaximized };
}
