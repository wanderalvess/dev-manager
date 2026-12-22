// Auxiliar do Hub para sessões RDP embutidas em aba.
//
// Hospeda o controle ActiveX do Terminal Server do Windows (mstscax.dll, o mesmo do mstsc) numa janela sem borda
// "owned" pela janela do Hub, posicionada sobre a área da aba e acompanhando o Hub quando ele se move (janela filha
// não serve: o Chromium pinta por cima de qualquer filha). Conversa com o Hub por linhas de texto: comandos no stdin, eventos no stdout.
// Textos livres (host, usuário, senha, mensagens) vão em Base64 para a linha nunca quebrar nem vazar em log.
//
// Compilado em tempo de execução pelo Hub com o csc do .NET Framework 4 (C# 5: sem interpolação nem "?."),
// com /codepage:65001 (este arquivo é UTF-8).
//
// Comandos (campos separados por TAB):
//   connect host port user domain password width height clipboard printers drives audio keyboard auth
//           (texto em Base64; password pode ser vazio; as seis opções são números, ver src/shared/rdpOptions.ts)
//   bounds x y w h visible                                (pixels físicos, relativos à janela do Hub)
//   reconnect | disconnect | focus | exit
// Eventos: ready | state <connecting|connected|disconnected> | disconnected <código> <extendido> <texto> | error <texto>

using System;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace HubRdpHost
{
    [ComImport, Guid("C1E6743A-41C1-4A74-832A-0DD06C1C7A0E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMsTscNonScriptable
    {
        void put_ClearTextPassword([MarshalAs(UnmanagedType.BStr)] string value);
    }

    // Eventos do controle (dispinterface IMsTscAxEvents): o IID é descoberto em tempo de execução.
    [ComImport, Guid("336D5562-EFA8-482E-8CB3-C5C0FC7A7DB6"), InterfaceType(ComInterfaceType.InterfaceIsIDispatch)]
    interface IRdpEvents
    {
        [DispId(1)] void OnConnecting();
        [DispId(2)] void OnConnected();
        [DispId(3)] void OnLoginComplete();
        [DispId(4)] void OnDisconnected(int discReason);
    }

    [ClassInterface(ClassInterfaceType.None)]
    sealed class RdpEventSink : IRdpEvents
    {
        readonly Action<string, int> onEvent;
        public RdpEventSink(Action<string, int> onEvent) { this.onEvent = onEvent; }
        public void OnConnecting() { onEvent("connecting", 0); }
        public void OnConnected() { onEvent("connected", 0); }
        public void OnLoginComplete() { }
        public void OnDisconnected(int discReason) { onEvent("disconnected", discReason); }
    }

    sealed class RdpSite : AxHost
    {
        public RdpSite(string clsid) : base(clsid) { }
        public object Ocx { get { return GetOcx(); } }
    }

    static class Native
    {
        public const int GWLP_HWNDPARENT = -8, WS_EX_TOOLWINDOW = 0x00000080;
        public const uint GW_OWNER = 4, SWP_NOZORDER = 0x0004, SWP_NOACTIVATE = 0x0010, SWP_SHOWWINDOW = 0x0040, SWP_HIDEWINDOW = 0x0080;
        public const uint EVENT_OBJECT_LOCATIONCHANGE = 0x800B;
        public delegate void WinEventProc(IntPtr hook, uint evt, IntPtr hwnd, int idObject, int idChild, uint thread, uint time);
        [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
        [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref POINT p);
        [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr h, uint cmd);
        [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
        [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
        [DllImport("user32.dll")] public static extern IntPtr SetWinEventHook(uint min, uint max, IntPtr mod, WinEventProc proc, uint pid, uint thread, uint flags);
        [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int cx, uint flags);
        [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] public static extern IntPtr SetWindowLongPtr(IntPtr h, int index, IntPtr value);
        [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
        [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
        [DllImport("user32.dll")] public static extern IntPtr SetFocus(IntPtr h);
        [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);
        [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
    }

    sealed class HostForm : Form
    {
        static readonly string[] ProgIds = { "MsTscAx.MsTscAx.10", "MsTscAx.MsTscAx.9", "MsTscAx.MsTscAx.8", "MsTscAx.MsTscAx.7" };
        readonly IntPtr parent;
        RdpSite site;
        dynamic ocx;
        string lastState = "";
        bool wantVisible;
        bool slowConnect; // conectando há mais de 4 s: o controle pode estar esperando aviso de certificado ou login
        System.Windows.Forms.Timer slowTimer;
        bool reconnectPending;
        string[] lastConnect;
        int boundsX, boundsY, boundsW = 1, boundsH = 1;
        int shownWidth, shownHeight;
        System.Windows.Forms.Timer resizeTimer;

        public HostForm(IntPtr parent)
        {
            this.parent = parent;
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            BackColor = Color.Black;
            StartPosition = FormStartPosition.Manual;
        }

        protected override bool ShowWithoutActivation { get { return true; } }

        // Sem borda, fora da barra de tarefas e do Alt+Tab
        protected override CreateParams CreateParams
        {
            get { CreateParams cp = base.CreateParams; cp.ExStyle |= Native.WS_EX_TOOLWINDOW; return cp; }
        }

        // O dono é a janela do Hub: a nossa fica sempre acima dela, some quando ela minimiza ou vai para a bandeja
        void EnsureOwner()
        {
            if (Native.GetWindow(Handle, Native.GW_OWNER) != parent) Native.SetWindowLongPtr(Handle, Native.GWLP_HWNDPARENT, parent);
        }

        public void Emit(string kind, params string[] fields)
        {
            StringBuilder sb = new StringBuilder(kind);
            foreach (string f in fields) { sb.Append('\t').Append(f); }
            lock (Console.Out) { Console.Out.WriteLine(sb.ToString()); Console.Out.Flush(); }
        }

        static string B64(string text) { return Convert.ToBase64String(Encoding.UTF8.GetBytes(text ?? "")); }
        static string FromB64(string text) { return Encoding.UTF8.GetString(Convert.FromBase64String(text ?? "")); }

        void EnsureSite()
        {
            if (site != null) return;
            string clsid = null;
            foreach (string progId in ProgIds)
            {
                Type t = Type.GetTypeFromProgID(progId);
                if (t != null) { clsid = t.GUID.ToString("B"); break; }
            }
            if (clsid == null) throw new InvalidOperationException("O controle de Área de Trabalho Remota do Windows não está disponível.");
            site = new RdpSite(clsid);
            ((System.ComponentModel.ISupportInitialize)site).BeginInit();
            site.Dock = DockStyle.Fill;
            Controls.Add(site);
            ((System.ComponentModel.ISupportInitialize)site).EndInit();
            IntPtr created = site.Handle; // força a criação do controle antes de usá-lo
            ocx = site.Ocx;
            HookEvents(site.Ocx);
        }

        void HookEvents(object com)
        {
            IConnectionPointContainer container = com as IConnectionPointContainer;
            if (container == null) return;
            IEnumConnectionPoints points;
            container.EnumConnectionPoints(out points);
            IConnectionPoint[] one = new IConnectionPoint[1];
            while (points.Next(1, one, IntPtr.Zero) == 0)
            {
                Guid iid;
                one[0].GetConnectionInterface(out iid);
                // O PropertyNotifySink não nos interessa: o outro ponto é o dos eventos do RDP
                if (iid == new Guid("9BFBBC02-EFF1-101A-84ED-00AA00341D07")) continue;
                int cookie;
                one[0].Advise(new RdpEventSink(OnRdpEvent), out cookie);
                return;
            }
        }

        void OnRdpEvent(string kind, int reason)
        {
            if (kind == "disconnected")
            {
                string text = "";
                int ext = 0;
                try { ext = (int)ocx.ExtendedDisconnectReason; } catch (Exception) { }
                try { text = (string)ocx.GetErrorDescription((uint)reason, (uint)ext); } catch (Exception) { }
                lastState = "disconnected";
                slowConnect = false;
                if (slowTimer != null) slowTimer.Stop();
                ApplyBounds();
                if (reconnectPending) { reconnectPending = false; StartConnect(); return; }
                Emit("disconnected", reason.ToString(), ext.ToString(), B64(text));
                return;
            }
            SetState(kind);
        }

        void SetState(string state)
        {
            if (state == lastState) return;
            lastState = state;
            slowConnect = false;
            if (slowTimer != null) slowTimer.Stop();
            if (state == "connecting")
            {
                if (slowTimer == null)
                {
                    slowTimer = new System.Windows.Forms.Timer { Interval = 4000 };
                    slowTimer.Tick += delegate { slowTimer.Stop(); slowConnect = true; ApplyBounds(); };
                }
                slowTimer.Start();
            }
            Emit("state", state);
            ApplyBounds();
        }

        void StartConnect()
        {
            string[] p = lastConnect;
            Setup(FromB64(p[1]), int.Parse(p[2]), FromB64(p[3]), FromB64(p[4]), FromB64(p[5]), int.Parse(p[6]), int.Parse(p[7]));
            ApplyOptions(Opt(p, 8, 1) == 1, Opt(p, 9, 0) == 1, Opt(p, 10, 0) == 1, Opt(p, 11, 0), Opt(p, 12, 1), Opt(p, 13, 2));
            SetState("connecting");
            ocx.Connect();
        }

        void Setup(string host, int port, string user, string domain, string password, int width, int height)
        {
            EnsureSite();
            ocx.Server = host;
            ocx.UserName = user;
            ocx.Domain = domain;
            ocx.DesktopWidth = width;
            ocx.DesktopHeight = height;
            TrySet(delegate { ocx.ColorDepth = 32; });
            TrySet(delegate { ocx.AdvancedSettings9.RDPPort = port; });
            TrySet(delegate { ocx.AdvancedSettings9.SmartSizing = true; });
            TrySet(delegate { ocx.AdvancedSettings9.EnableAutoReconnect = true; });
            TrySet(delegate { ocx.AdvancedSettings9.MaxReconnectAttempts = 20; });
            TrySet(delegate { ocx.AdvancedSettings9.EnableCredSspSupport = true; });
            TrySet(delegate { ocx.AdvancedSettings9.PromptForCredentials = string.IsNullOrEmpty(password); });
            TrySet(delegate { ocx.AdvancedSettings9.ConnectionBarShowMinimizeButton = false; });
            if (!string.IsNullOrEmpty(password))
            {
                ((IMsTscNonScriptable)site.Ocx).put_ClearTextPassword(password);
            }
        }

        static int Opt(string[] p, int index, int fallback)
        {
            int value;
            return p.Length > index && int.TryParse(p[index], out value) ? value : fallback;
        }

        // Recursos locais, teclado e autenticação do servidor. Sem isto o controle conecta sem avisar quando o
        // certificado do servidor não confere (AuthenticationLevel 0); o padrão do Hub é avisar (2), como o mstsc.
        void ApplyOptions(bool clipboard, bool printers, bool drives, int audio, int keyboard, int auth)
        {
            TrySet(delegate { ocx.AdvancedSettings9.RedirectClipboard = clipboard; });
            TrySet(delegate { ocx.AdvancedSettings9.RedirectPrinters = printers; });
            TrySet(delegate { ocx.AdvancedSettings9.RedirectDrives = drives; });
            TrySet(delegate { ocx.SecuredSettings3.AudioRedirectionMode = audio; });
            TrySet(delegate { ocx.SecuredSettings3.KeyboardHookMode = keyboard; });
            TrySet(delegate { ocx.AdvancedSettings9.AuthenticationLevel = (uint)auth; });
        }

        static void TrySet(Action set) { try { set(); } catch (Exception) { } }

        public void Execute(string line)
        {
            string[] p = line.Split('\t');
            try
            {
                switch (p[0])
                {
                    case "connect": lastConnect = p; StartConnect(); break;
                    case "bounds": boundsX = int.Parse(p[1]); boundsY = int.Parse(p[2]); boundsW = int.Parse(p[3]); boundsH = int.Parse(p[4]); wantVisible = p[5] == "1"; ApplyBounds(); break;
                    case "reconnect":
                        if (lastConnect == null) break;
                        // Conectado ou conectando: desconecta e reconecta quando o controle avisar que desligou
                        if (lastState == "connected" || lastState == "connecting") { reconnectPending = true; TrySet(delegate { ocx.Disconnect(); }); }
                        else StartConnect();
                        break;
                    case "disconnect": if (ocx != null) TrySet(delegate { ocx.Disconnect(); }); break;
                    case "focus": if (Native.IsWindowVisible(Handle)) { Activate(); if (site != null) Native.SetFocus(site.Handle); } break;
                    case "exit": TrySet(delegate { if (ocx != null) ocx.Disconnect(); }); Application.Exit(); break;
                }
            }
            catch (Exception ex)
            {
                Emit("error", B64(ex.Message));
            }
        }

        // A janela nativa aparece com a sessão conectada (ou se o conectar demorar, para avisos do controle) e some ao
        // desconectar: o "conectando", o motivo e o botão de reconectar são desenhados pelo Hub (DOM)
        void ApplyBounds()
        {
            bool visible = wantVisible && (lastState == "connected" || (lastState == "connecting" && slowConnect)) && !Native.IsIconic(parent);
            int w = boundsW, h = boundsH;
            Native.POINT origin = new Native.POINT();
            Native.ClientToScreen(parent, ref origin);
            EnsureOwner();
            uint flags = Native.SWP_NOZORDER | Native.SWP_NOACTIVATE | (visible ? Native.SWP_SHOWWINDOW : Native.SWP_HIDEWINDOW);
            Native.SetWindowPos(Handle, IntPtr.Zero, origin.X + boundsX, origin.Y + boundsY, Math.Max(1, w), Math.Max(1, h), flags);
            // A primeira exibição passa pelo WinForms para os filhos do controle também ficarem visíveis
            if (visible && !Visible) { Visible = true; EnsureOwner(); } // o WinForms pode soltar o dono ao se mostrar
            if (!visible || (w == shownWidth && h == shownHeight)) return;
            shownWidth = w;
            shownHeight = h;
            // Sessão em servidor recente acompanha o tamanho da aba; nos antigos o SmartSizing escala a imagem
            if (resizeTimer == null)
            {
                resizeTimer = new System.Windows.Forms.Timer { Interval = 400 };
                resizeTimer.Tick += delegate
                {
                    resizeTimer.Stop();
                    if (ocx == null || lastState != "connected") return;
                    TrySet(delegate { ocx.UpdateSessionDisplaySettings((uint)shownWidth, (uint)shownHeight, 0u, 0u, 0u, 100u, 100u); });
                };
            }
            resizeTimer.Stop();
            resizeTimer.Start();
        }

        static Native.WinEventProc locationProc; // referência estática: o coletor não pode levar o callback

        public void WatchParent()
        {
            uint parentPid;
            Native.GetWindowThreadProcessId(parent, out parentPid);
            locationProc = delegate (IntPtr hook, uint evt, IntPtr hwnd, int idObject, int idChild, uint thread, uint time)
            {
                if (hwnd == parent && idObject == 0 && wantVisible) ApplyBounds();
            };
            Native.SetWinEventHook(Native.EVENT_OBJECT_LOCATIONCHANGE, Native.EVENT_OBJECT_LOCATIONCHANGE, IntPtr.Zero, locationProc, parentPid, 0, 0);
            System.Windows.Forms.Timer t = new System.Windows.Forms.Timer { Interval = 2000 };
            t.Tick += delegate { if (!Native.IsWindow(parent)) Application.Exit(); };
            t.Start();
        }
    }

    static class Program
    {
        [STAThread]
        static int Main(string[] args)
        {
            long parentValue = 0;
            for (int i = 0; i + 1 < args.Length; i++) { if (args[i] == "--parent") long.TryParse(args[i + 1], out parentValue); }
            if (parentValue == 0) return 2;
            try { if (!Native.SetProcessDpiAwarenessContext(new IntPtr(-4))) Native.SetProcessDPIAware(); } catch (Exception) { }
            Application.EnableVisualStyles();

            HostForm form = new HostForm(new IntPtr(parentValue));
            IntPtr created = form.Handle; // cria a janela filha (ainda escondida) para já poder receber o controle
            form.WatchParent();
            Thread reader = new Thread(delegate ()
            {
                string line;
                while ((line = Console.In.ReadLine()) != null)
                {
                    string current = line;
                    form.BeginInvoke((MethodInvoker)delegate { form.Execute(current); });
                }
                // O Hub fechou o canal: encerra a sessão
                form.BeginInvoke((MethodInvoker)delegate { Application.Exit(); });
            });
            reader.IsBackground = true;
            reader.Start();
            form.Emit("ready");
            Application.Run();
            return 0;
        }
    }
}
