import { spawn } from 'child_process';
import { createRoutineWatch, type RoutineSnapshot } from '../../../shared/routineWindow';
import type { RoutineLaunchOutcome } from '../../../shared/winthorStartLog';

/**
 * Observa o programa da rotina (PCSIS<código>.EXE ou o nome do arquivo pedido) iniciado depois do pedido e emite uma linha JSON por leitura. Só lê:
 * não clica, não foca e não encerra nada. O texto vem por WM_GETTEXT com limite de tempo, para uma janela travada não prender.
 */
const WATCH_SCRIPT = `
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text;
public class HubWin { public string className; public string title; public string text; public int width; public int height; }
public class HubRead { public int created; public HubWin systemError; public HubWin[] windows; }
public static class HubWindows {
  delegate bool EnumProc(IntPtr h, IntPtr l);
  struct Rect { public int L, T, R, B; }
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr w, EnumProc p, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out Rect r);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, StringBuilder l, uint f, uint t, out IntPtr r);
  static string Class(IntPtr h) { var s = new StringBuilder(200); GetClassName(h, s, 200); return s.ToString(); }
  static string Title(IntPtr h) { var s = new StringBuilder(300); GetWindowText(h, s, 300); return s.ToString(); }
  static string Text(IntPtr h) { var s = new StringBuilder(1000); IntPtr r; SendMessageTimeout(h, 0xD, (IntPtr)1000, s, 2, 200, out r); return s.ToString(); }
  public static HubRead Of(uint pid, string exe) {
    var read = new HubRead(); var found = new List<HubWin>();
    EnumWindows((h, l) => {
      uint owner; GetWindowThreadProcessId(h, out owner);
      bool own = owner == pid;
      if (own) read.created++;
      if (!IsWindowVisible(h)) return true;
      // O erro de DLL ausente é do próprio Windows, não do programa: só o título diz de quem ele é
      if (!own && !(Class(h) == "#32770" && Title(h).StartsWith(exe + ".exe - ", StringComparison.OrdinalIgnoreCase))) return true;
      Rect r; GetWindowRect(h, out r);
      var w = new HubWin { className = Class(h), title = Title(h), text = "", width = r.R - r.L, height = r.B - r.T };
      // Só o texto fixo de um aviso do Windows: campo de tela pode ter dado do cliente
      if (w.className == "#32770") {
        var parts = new List<string>();
        EnumChildWindows(h, (c, m) => { if (Class(c) == "Static") { var t = Text(c); if (t != "") parts.Add(t); } return true; }, IntPtr.Zero);
        w.text = String.Join(" ", parts.ToArray());
      }
      if (own) found.Add(w); else read.systemError = w;
      return true;
    }, IntPtr.Zero);
    read.windows = found.ToArray();
    return read;
  }
}
'@
$since = [DateTimeOffset]::FromUnixTimeMilliseconds(__SINCE__).LocalDateTime
$end = [DateTime]::UtcNow.AddMilliseconds(__LIMIT__)
$id = 0
while ([DateTime]::UtcNow -lt $end) {
  if (-not $id) {
    $found = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -match '^(__NAMES__)$' -and $_.StartTime -ge $since } | Sort-Object StartTime | Select-Object -Last 1
    if ($found) { $id = $found.Id; $name = $found.ProcessName }
  }
  $running = $id -and [bool](Get-Process -Id $id -ErrorAction SilentlyContinue)
  $read = New-Object HubRead; if ($running) { $read = [HubWindows]::Of($id, $name) }
  [Console]::Out.WriteLine((ConvertTo-Json -Compress -Depth 4 @{ at = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); running = [bool]$running; windows = @($read.windows | Where-Object { $_ }); created = $read.created; systemError = $read.systemError }))
  Start-Sleep -Milliseconds 250
}
`;

/** Folga para o PowerShell iniciar, além do tempo de observação */
export const WATCH_STARTUP_MS = 3000;

export interface RoutineWatchRequest {
  routineCode: string;
  /** Nome do arquivo da rotina sem a extensão, quando não segue o padrão PCSIS<código> (ex.: PCINF000) */
  programName?: string;
  /** Quando o pedido saiu: uma janela da mesma rotina aberta antes não conta */
  since: number;
  limitMs: number;
}

export type RoutineWatcher = (request: RoutineWatchRequest) => Promise<RoutineLaunchOutcome | undefined>;

export function buildWatchScript({ routineCode, programName, since, limitMs }: RoutineWatchRequest): string {
  // Só números e um nome de letras, dígitos, _ e -: nenhum outro texto de fora entra no script
  const code = String(Number(routineCode));
  if (!/^\d+$/.test(code)) throw new Error('Código de rotina inválido.');
  const names = [`PCSIS0*${code}`, ...(programName && /^[\w-]+$/.test(programName) ? [programName] : [])].join('|');
  return WATCH_SCRIPT.replace('__NAMES__', names).replace('__SINCE__', String(Math.trunc(since))).replace('__LIMIT__', String(Math.trunc(limitMs)));
}

/** O desfecho visto nas janelas, ou `undefined` quando não deu para saber a tempo. Nunca rejeita. */
export const watchRoutineWindow: RoutineWatcher = (request) => {
  if (process.platform !== 'win32') return Promise.resolve(undefined);
  return new Promise((resolve) => {
    let done = false;
    let child: ReturnType<typeof spawn> | undefined;
    const finish = (outcome?: RoutineLaunchOutcome) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      child?.kill();
      resolve(outcome);
    };
    const timer = setTimeout(() => finish(), request.limitMs + WATCH_STARTUP_MS);
    try {
      const script = Buffer.from(buildWatchScript(request), 'utf16le').toString('base64');
      child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', script], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
    } catch {
      finish();
      return;
    }
    child.on('error', () => finish());
    child.on('close', () => finish());
    const read = createRoutineWatch();
    let buffer = '';
    child.stdout?.setEncoding('utf8');
    child.stdout?.on('data', (chunk: string) => {
      const lines = (buffer + chunk).split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        try {
          const outcome = read(JSON.parse(line) as RoutineSnapshot);
          if (outcome) return finish(outcome);
        } catch {
          // Linha que não é leitura (aviso do PowerShell): ignora
        }
      }
    });
  });
};
