import { useEffect, useRef, useState } from 'react';
import {
  LOG_STREAM_MAX_LINES,
  appendLogChunk,
  bufferFromText,
  bufferText,
  type LogStreamBuffer
} from '../../utils/logStreamBuffer';

export type LiveLogStatus = 'off' | 'streaming' | 'reconnecting' | 'polling';

const RECONNECT_MS = 2000;
const POLL_MS = 3000;
const FLUSH_MS = 150;

interface Options {
  containerId: string | null;
  enabled: boolean;
  /** Texto já carregado: o stream continua a partir da última linha dele. */
  initialText: string;
  /** Sem streaming (navegador): refaz a busca inteira a cada 3 s. */
  onPoll: () => void;
}

/**
 * "Live" do modal de logs (B7). No Electron abre `docker logs -f` e reconecta com `--since` quando o stream acaba
 * (o container parou ou reiniciou); no navegador cai no polling. Devolve o texto do stream (null quando não há).
 */
export function useLiveLogStream({ containerId, enabled, initialText, onPoll }: Options) {
  const [status, setStatus] = useState<LiveLogStatus>('off');
  const [text, setText] = useState<string | null>(null);
  const initialRef = useRef(initialText);
  const pollRef = useRef(onPoll);
  initialRef.current = enabled ? initialRef.current : initialText;
  pollRef.current = onPoll;

  useEffect(() => {
    if (!enabled || !containerId) {
      setStatus('off');
      setText(null);
      return;
    }
    const api = window.electronAPI;
    let alive = true;
    let streamId = '';
    let buf: LogStreamBuffer = bufferFromText(initialRef.current);
    let skipUntil = buf.lastTs;
    let dirty = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    const startPolling = () => {
      setStatus('polling');
      setText(null);
      pollTimer = setInterval(() => pollRef.current(), POLL_MS);
    };

    const flush = setInterval(() => {
      if (dirty && alive) {
        dirty = false;
        setText(bufferText(buf));
      }
    }, FLUSH_MS);

    const offData = api?.onDockerLogStreamData?.(({ streamId: id, chunk }) => {
      if (id !== streamId) return;
      buf = appendLogChunk(buf, chunk, LOG_STREAM_MAX_LINES, skipUntil);
      dirty = true;
    });

    const connect = async () => {
      if (!alive) return;
      skipUntil = buf.lastTs;
      try {
        // Com a última linha vista, pede desde ela (o buffer descarta a repetida); sem ela, só o que chegar.
        const res = await api!.startDockerLogStream!(containerId, skipUntil ? LOG_STREAM_MAX_LINES : 0, skipUntil ?? undefined);
        if (!alive) {
          if (res.streamId) void api?.stopDockerLogStream?.(res.streamId);
          return;
        }
        if (!res.streamId) return startPolling();
        streamId = res.streamId;
        setStatus('streaming');
        setText(bufferText(buf));
      } catch {
        if (alive) startPolling();
      }
    };

    const offEnd = api?.onDockerLogStreamEnd?.(({ streamId: id }) => {
      if (id !== streamId || !alive) return;
      streamId = '';
      setStatus('reconnecting');
      timers.push(setTimeout(() => void connect(), RECONNECT_MS));
    });

    if (!api?.startDockerLogStream) startPolling();
    else void connect();

    return () => {
      alive = false;
      clearInterval(flush);
      if (pollTimer) clearInterval(pollTimer);
      timers.forEach(clearTimeout);
      offData?.();
      offEnd?.();
      if (streamId) void api?.stopDockerLogStream?.(streamId);
    };
  }, [enabled, containerId]);

  return { status, text };
}
