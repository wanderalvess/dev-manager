import React, { useEffect, useRef } from 'react';

interface TabPopoverProps {
  label: string;
  /** Posição na janela. */
  style: React.CSSProperties;
  onClose: () => void;
  children: React.ReactNode;
}

/** Caixa flutuante da faixa de abas: fecha ao clicar fora ou com Esc. */
export const TabPopover: React.FC<TabPopoverProps> = ({ label, style, onClose, children }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onClose();
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      style={style}
      className="fixed z-50 w-60 max-h-[60vh] overflow-y-auto p-1.5 rounded-xl border border-border/80 bg-popover text-popover-foreground shadow-xl"
    >
      {children}
    </div>
  );
};

export const TabMenuButton: React.FC<{ onClick: () => void; disabled?: boolean; children: React.ReactNode }> = ({
  onClick,
  disabled,
  children
}) => (
  <button
    type="button"
    role="menuitem"
    disabled={disabled}
    onClick={onClick}
    className="w-full h-8 flex items-center gap-2 px-2.5 rounded-lg text-left text-[13px] hover:bg-muted cursor-pointer disabled:opacity-50 disabled:cursor-default"
  >
    {children}
  </button>
);
