# CORE DEFENDER desktop shell: a borderless WinForms window hosting the game in WebView2.
# Docks to a screen edge (optionally reserving the space like the taskbar), stays on top,
# hides during fullscreen apps, recovers from page/renderer failures, and reports when it
# closes. Driven by the companion server over stdin (one command per line):
#   cfg <edge> <sizeCssPx> <reserve|float|normal> <taskbar 0|1> <hideFullscreen 0|1>
#   expand <extraCssPx>  |  show  |  close
# Events on stdout: ready, closed, fullscreen 0|1, log <text>
param([string]$Url = 'http://localhost:7777/?embed=1')
$ErrorActionPreference = 'Stop'
$wv = Join-Path $PSScriptRoot 'webview2'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -Path (Join-Path $wv 'Microsoft.Web.WebView2.Core.dll')
Add-Type -Path (Join-Path $wv 'Microsoft.Web.WebView2.WinForms.dll')
Add-Type -ReferencedAssemblies @('System.Windows.Forms', 'System.Drawing', (Join-Path $wv 'Microsoft.Web.WebView2.Core.dll'), (Join-Path $wv 'Microsoft.Web.WebView2.WinForms.dll')) -TypeDefinition @"
using System;
using System.Collections.Concurrent;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

public class StripForm : Form {
  protected override bool ShowWithoutActivation { get { return true; } }
}

public static class CDShell {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags; }
  [StructLayout(LayoutKind.Sequential)] public struct APPBARDATA { public int cbSize; public IntPtr hWnd; public uint uCallbackMessage; public uint uEdge; public RECT rc; public IntPtr lParam; }
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr LoadLibrary(string p);
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr v);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint f);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern IntPtr MonitorFromPoint(POINT p, uint f);
  [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint f);
  [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFO mi);
  [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr h);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetLong(IntPtr h, int i);
  [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] static extern IntPtr SetLong(IntPtr h, int i, IntPtr v);
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("shell32.dll")] static extern UIntPtr SHAppBarMessage(uint msg, ref APPBARDATA d);

  static readonly IntPtr TOPMOST = new IntPtr(-1), NOTOPMOST = new IntPtr(-2);
  const uint SWP_NOACTIVATE = 0x10, SWP_NOMOVE = 0x2, SWP_NOSIZE = 0x1;

  static ConcurrentQueue<string> queue = new ConcurrentQueue<string>();
  static volatile bool eof = false;
  static StripForm form;
  static WebView2 web;
  static IntPtr hwnd;
  static string url, edge = "bottom", mode = "float";
  static int size = 230, expand = 0, tick = 0;
  static bool taskbar = false, hideFs = true, haveCfg = false, appbar = false, fsHidden = false, shown = false, dirty = true;
  static string reserveKey = "";
  static RECT reserved;

  static void Emit(string s) { try { Console.Out.WriteLine(s); Console.Out.Flush(); } catch { } }

  public static int Run(string u, string wvDir, string dataDir) {
    url = u;
    try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch { }
    LoadLibrary(System.IO.Path.Combine(wvDir, "WebView2Loader.dll"));
    Thread reader = new Thread(delegate () {
      try { string l; while ((l = Console.In.ReadLine()) != null) queue.Enqueue(l.Trim()); } catch { }
      eof = true;
    });
    reader.IsBackground = true; reader.Start();

    form = new StripForm();
    form.FormBorderStyle = FormBorderStyle.None;
    form.StartPosition = FormStartPosition.Manual;
    form.ShowInTaskbar = true;
    form.Text = "Core Defender";
    form.BackColor = Color.FromArgb(43, 38, 51);
    form.Bounds = new Rectangle(-4000, -4000, 800, 200);
    // the game's own tower icon (an installed copy passes it in CD_ICON), never PowerShell's
    try {
      string ico = Environment.GetEnvironmentVariable("CD_ICON");
      if (string.IsNullOrEmpty(ico) || !System.IO.File.Exists(ico)) ico = System.IO.Path.Combine(wvDir, "..", "..", "assets", "core-defender.ico");
      if (System.IO.File.Exists(ico)) form.Icon = new Icon(ico);
    } catch { }
    web = new WebView2();
    web.Dock = DockStyle.Fill;
    web.DefaultBackgroundColor = Color.FromArgb(43, 38, 51);
    form.Controls.Add(web);
    form.FormClosed += delegate { RemoveAppBar(); Emit("closed"); };

    System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer();
    timer.Interval = 250;
    timer.Tick += delegate { Tick(); };
    timer.Start();

    // the control initialises itself once its window exists
    CoreWebView2CreationProperties cp = new CoreWebView2CreationProperties();
    cp.UserDataFolder = dataDir;
    // The game schedules its own frames according to the user's focus and FPS settings.
    cp.AdditionalBrowserArguments = "--autoplay-policy=no-user-gesture-required --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows";
    web.CreationProperties = cp;
    web.CoreWebView2InitializationCompleted += delegate (object o, CoreWebView2InitializationCompletedEventArgs e) {
      if (!e.IsSuccess) { Emit("log webview2 unavailable: " + (e.InitializationException != null ? e.InitializationException.Message : "?")); Environment.Exit(3); return; }
      CoreWebView2Settings s = web.CoreWebView2.Settings;
      s.AreDefaultContextMenusEnabled = false;
      s.IsZoomControlEnabled = false;
      s.IsStatusBarEnabled = false;
      s.AreBrowserAcceleratorKeysEnabled = false;
      s.IsPinchZoomEnabled = false;
      s.IsSwipeNavigationEnabled = false;
      s.AreDevToolsEnabled = false;
      // keep the kingdom alive through server restarts and renderer hiccups
      web.CoreWebView2.NavigationCompleted += delegate (object o2, CoreWebView2NavigationCompletedEventArgs e2) {
        if (!e2.IsSuccess) { Emit("log navigation failed (" + e2.WebErrorStatus + "), retrying"); RetryLater(); }
        else Emit("log page loaded");
      };
      web.CoreWebView2.ProcessFailed += delegate (object o3, CoreWebView2ProcessFailedEventArgs e3) {
        Emit("log browser process failed: " + e3.ProcessFailedKind); RetryLater();
      };
      web.CoreWebView2.NewWindowRequested += delegate (object o4, CoreWebView2NewWindowRequestedEventArgs e4) { e4.Handled = true; };
      Emit("log webview2 ready " + web.CoreWebView2.Environment.BrowserVersionString);
    };
    web.Source = new Uri(url);
    Application.Run(form);
    return 0;
  }

  static void RetryLater() {
    System.Windows.Forms.Timer r = new System.Windows.Forms.Timer(); r.Interval = 2500;
    r.Tick += delegate { r.Stop(); r.Dispose(); try { web.CoreWebView2.Navigate(url); } catch { } };
    r.Start();
  }

  static void Tick() {
    string cmd;
    while (queue.TryDequeue(out cmd)) Handle(cmd);
    if (eof) { form.Close(); return; }
    if (!haveCfg) return;
    hwnd = form.Handle;
    if (!shown) {
      shown = true;
      Apply();
      ShowWindow(hwnd, 4);   // SW_SHOWNOACTIVATE
      Apply();
      Emit("ready");
    }
    if (tick % 2 == 0) CheckFullscreen();
    if (!fsHidden && (dirty || tick % 8 == 0)) { try { Apply(); } catch (Exception e) { Emit("log apply " + e.Message); } dirty = false; }
    tick++;
  }

  static void Handle(string c) {
    string[] p = c.Split(' ');
    if (p[0] == "cfg" && p.Length >= 6) {
      edge = p[1]; int.TryParse(p[2], out size); mode = p[3]; taskbar = p[4] == "1"; hideFs = p[5] == "1";
      size = Math.Max(120, Math.Min(900, size)); haveCfg = true; dirty = true;
    } else if (p[0] == "expand" && p.Length >= 2) { int.TryParse(p[1], out expand); expand = Math.Max(0, expand); dirty = true; }
    else if (p[0] == "show" && shown) {
      fsHidden = false; ShowWindow(hwnd, 4); web.Visible = true;
      SetWindowPos(hwnd, TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE);
      if (mode == "normal") SetWindowPos(hwnd, NOTOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE);
      SetForegroundWindow(hwnd); dirty = true;
    } else if (p[0] == "close") form.Close();
  }

  static MONITORINFO Primary() {
    POINT pt; pt.X = 0; pt.Y = 0;
    MONITORINFO mi = new MONITORINFO(); mi.cbSize = Marshal.SizeOf(typeof(MONITORINFO));
    GetMonitorInfo(MonitorFromPoint(pt, 1), ref mi);
    return mi;
  }
  static RECT Slice(RECT b, int th) {
    RECT r = b;
    if (edge == "left") r.R = b.L + th; else if (edge == "right") r.L = b.R - th; else if (edge == "top") r.B = b.T + th; else r.T = b.B - th;
    return r;
  }
  static void EnsureAppBar(MONITORINFO mi, int th) {
    APPBARDATA d = new APPBARDATA(); d.cbSize = Marshal.SizeOf(typeof(APPBARDATA)); d.hWnd = hwnd;
    if (!appbar) { d.uCallbackMessage = 0x0400 + 77; UIntPtr ok = SHAppBarMessage(0, ref d); Emit("log appbar registered=" + ok); appbar = true; reserveKey = ""; }
    string key = edge + th + "|" + mi.rcMonitor.L + "," + mi.rcMonitor.T + "," + mi.rcMonitor.R + "," + mi.rcMonitor.B;
    if (key == reserveKey) return;
    d.uEdge = edge == "left" ? 0u : edge == "top" ? 1u : edge == "right" ? 2u : 3u;
    d.rc = Slice(mi.rcMonitor, th);
    SHAppBarMessage(2, ref d);                                   // ABM_QUERYPOS
    RECT q = d.rc;
    if (edge == "left") q.R = q.L + th; else if (edge == "right") q.L = q.R - th; else if (edge == "top") q.B = q.T + th; else q.T = q.B - th;
    d.rc = q;
    SHAppBarMessage(3, ref d);                                   // ABM_SETPOS
    reserved = d.rc; reserveKey = key;
    Emit("log appbar reserved " + d.rc.L + "," + d.rc.T + "," + d.rc.R + "," + d.rc.B);
  }
  static void RemoveAppBar() {
    if (!appbar) return;
    APPBARDATA d = new APPBARDATA(); d.cbSize = Marshal.SizeOf(typeof(APPBARDATA)); d.hWnd = hwnd;
    SHAppBarMessage(1, ref d);                                   // ABM_REMOVE
    appbar = false; reserveKey = "";
  }

  static void Apply() {
    double scale = GetDpiForWindow(hwnd) / 96.0; if (scale <= 0) scale = 1;
    MONITORINFO mi = Primary();
    bool vertical = edge == "left" || edge == "right";
    RECT bounds = mode == "reserve" ? mi.rcMonitor : mi.rcWork;
    int span = vertical ? bounds.R - bounds.L : bounds.B - bounds.T;
    int th = Math.Min(span, (int)Math.Round(size * scale));
    RECT target;
    if (edge == "showcase") { RemoveAppBar(); target = mi.rcMonitor; }
    else if (mode == "reserve") { EnsureAppBar(mi, th); target = reserved; }
    else { RemoveAppBar(); target = Slice(mi.rcWork, th); }
    if (expand > 0 && edge != "showcase") {
      int ex = (int)Math.Round(expand * scale);
      if (edge == "left") target.R = Math.Min(bounds.R, target.R + ex);
      else if (edge == "right") target.L = Math.Max(bounds.L, target.L - ex);
      else if (edge == "top") target.B = Math.Min(bounds.B, target.B + ex);
      else target.T = Math.Max(bounds.T, target.T - ex);
    }
    // taskbar / alt-tab presence
    long exNow = GetLong(hwnd, -20).ToInt64();
    long want = taskbar ? ((exNow & ~0x80L) | 0x40000L) : ((exNow | 0x80L) & ~0x40000L);
    if (want != exNow) { bool vis = form.Visible; ShowWindow(hwnd, 0); SetLong(hwnd, -20, new IntPtr(want)); if (vis) ShowWindow(hwnd, 4); }
    // a strip is never minimised (Win+D, Show desktop...): put it straight back
    if (IsIconic(hwnd)) { ShowWindow(hwnd, 4); form.WindowState = FormWindowState.Normal; }
    RECT w; GetWindowRect(hwnd, out w);
    IntPtr z = mode == "normal" ? NOTOPMOST : TOPMOST;
    if (w.L != target.L || w.T != target.T || w.R != target.R || w.B != target.B)
      SetWindowPos(hwnd, z, target.L, target.T, target.R - target.L, target.B - target.T, SWP_NOACTIVATE);
    else SetWindowPos(hwnd, z, 0, 0, 0, 0, SWP_NOACTIVATE | SWP_NOMOVE | SWP_NOSIZE);
  }

  static void CheckFullscreen() {
    bool fs = false;
    if (hideFs) {
      IntPtr fg = GetForegroundWindow();
      if (fg != IntPtr.Zero && fg != hwnd && GetAncestor(fg, 2) != hwnd) {
        StringBuilder cls = new StringBuilder(64); GetClassName(fg, cls, 64);
        string c = cls.ToString();
        if (c != "Progman" && c != "WorkerW" && c != "Shell_TrayWnd" && c != "Shell_SecondaryTrayWnd") {
          RECT r; GetWindowRect(fg, out r);
          MONITORINFO mi = new MONITORINFO(); mi.cbSize = Marshal.SizeOf(typeof(MONITORINFO));
          GetMonitorInfo(MonitorFromWindow(fg, 2), ref mi);
          MONITORINFO mine = Primary();
          fs = r.L <= mi.rcMonitor.L && r.T <= mi.rcMonitor.T && r.R >= mi.rcMonitor.R && r.B >= mi.rcMonitor.B
            && mi.rcMonitor.L == mine.rcMonitor.L && mi.rcMonitor.T == mine.rcMonitor.T;
        }
      }
    }
    if (fs && !fsHidden) { fsHidden = true; web.Visible = false; ShowWindow(hwnd, 0); Emit("fullscreen 1"); }
    else if (!fs && fsHidden) { fsHidden = false; ShowWindow(hwnd, 4); web.Visible = true; Apply(); Emit("fullscreen 0"); }
  }
}
"@
$port = ([uri]$Url).Port
$data = Join-Path $env:LOCALAPPDATA $(if ($port -eq 7777) { 'CoreDefender\webview2' } else { "CoreDefender\webview2-$port" })
exit [CDShell]::Run($Url, $wv, $data)
