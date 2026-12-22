import { useCallback, useEffect, useState } from 'react';
import type { RefObject } from 'react';
import type { RdpBounds } from '../../../../shared/types';
import { hasOpenEscapeLayer } from '../../components/ui/EscapeToClose';
import { NATIVE_DIALOG_SELECTOR } from '../../utils/nativeDialog';

/** Há um diálogo ou menu aberto? A janela do Windows ficaria por cima dele (o DOM não consegue desenhar sobre ela). */
function useOverlayOpen(enabled: boolean): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!enabled) {
      setOpen(false);
      return undefined;
    }
    let frame = 0;
    const check = () => {
      frame = 0;
      setOpen(Boolean(document.querySelector(`[aria-modal="true"], ${NATIVE_DIALOG_SELECTOR}`)) || hasOpenEscapeLayer());
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [enabled]);
  return open;
}

const sameArea = (a: RdpBounds | null, b: RdpBounds | null) =>
  a === b || (!!a && !!b && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height);

/**
 * Mantém a janela da sessão ativa sobre a área `stageRef` da aba. Em pixels físicos a partir do canto da área útil do
 * Hub (CSS px × devicePixelRatio). Some sozinha com a tela escondida, um diálogo aberto ou sem sessão. Devolve `measure`,
 * para dimensionar a sessão no momento de abrir.
 */
export function useRdpStageLayout(opts: { stageRef: RefObject<HTMLElement | null>; enabled: boolean; sessionId: string | null }) {
  const { stageRef, enabled, sessionId } = opts;
  const overlayOpen = useOverlayOpen(enabled);
  const show = enabled && !overlayOpen && sessionId !== null;

  const measure = useCallback((): RdpBounds | null => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return null;
    const ratio = window.devicePixelRatio || 1;
    return { x: Math.round(rect.left * ratio), y: Math.round(rect.top * ratio), width: Math.round(rect.width * ratio), height: Math.round(rect.height * ratio) };
  }, [stageRef]);

  useEffect(() => {
    const api = window.electronAPI;
    if (!show) {
      void api.rdpLayoutSessions(null, null);
      return undefined;
    }
    let frame = 0;
    let last: RdpBounds | null = null;
    const push = () => {
      frame = 0;
      const area = measure();
      if (sameArea(area, last)) return;
      last = area;
      void api.rdpLayoutSessions(area ? sessionId : null, area);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(push);
    };
    schedule();
    const observer = new ResizeObserver(schedule);
    if (stageRef.current) observer.observe(stageRef.current);
    window.addEventListener('resize', schedule);
    // Rede de segurança: deslocamento sem mudar de tamanho (ex.: faixa nova acima da página) não dispara o observer
    const timer = window.setInterval(schedule, 500);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', schedule);
      window.clearInterval(timer);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [show, sessionId, measure, stageRef]);

  // Ao sair da tela, a janela do Windows não pode ficar para trás
  useEffect(() => () => void window.electronAPI.rdpLayoutSessions(null, null), []);

  return { measure };
}
