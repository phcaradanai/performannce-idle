# CORE DEFENDER process daemon: the HR Center's eyes and (carefully) hands.
# Started lazily by the companion server and stopped when idle. Talks JSON lines over stdin/stdout:
#   {"id":1,"op":"snap"}                                         -> a snapshot of every process
#   {"id":2,"op":"end","mode":"close|force","pid":N,"start":T,"name":"x"} -> one verified end-task attempt
#   {"id":3,"op":"focus","pid":N,"start":T,"name":"x"}           -> bring that process's window forward (focused|flashed|nowindow|...)
# Everything that decides what may be ended lives in the C# below and is recomputed on every call:
# the caller's own claims are never trusted. Command lines are read only to recognise Core Defender's own
# processes and are never sent anywhere; window titles are never read.
$ErrorActionPreference = 'SilentlyContinue'
# paths and names may be in any script (Thai, for one): speak UTF-8 on both pipes, without a byte-order mark
$utf8 = New-Object System.Text.UTF8Encoding($false)
try { [Console]::OutputEncoding = $utf8; [Console]::InputEncoding = $utf8 } catch {}
try { (Get-Process -Id $PID).PriorityClass = 'BelowNormal' } catch {}
$root = 0
if ($args.Count -gt 0) { $root = [int]$args[0] }
$logical = [Environment]::ProcessorCount

$src = @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public static class CDP {
  const uint TERMINATE = 0x1, QUERY_LIMITED = 0x1000, SYNCHRONIZE = 0x100000;
  const uint TH32CS_SNAPPROCESS = 2;
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  struct PE { public uint dwSize, cntUsage, th32ProcessID; public UIntPtr th32DefaultHeapID; public uint th32ModuleID, cntThreads, th32ParentProcessID; public int pcPriClassBase; public uint dwFlags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string szExeFile; }
  [StructLayout(LayoutKind.Sequential)]
  struct PMC { public uint cb, PageFaultCount; public UIntPtr PeakWorkingSetSize, WorkingSetSize, QuotaPeakPagedPoolUsage, QuotaPagedPoolUsage, QuotaPeakNonPagedPoolUsage, QuotaNonPagedPoolUsage, PagefileUsage, PeakPagefileUsage, PrivateUsage; }
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint acc, bool inh, int pid);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll")] static extern IntPtr GetCurrentProcess();
  [DllImport("kernel32.dll")] static extern bool GetProcessTimes(IntPtr h, out long c, out long e, out long k, out long u);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, int flags, StringBuilder s, ref int size);
  [DllImport("kernel32.dll")] static extern bool TerminateProcess(IntPtr h, uint code);
  [DllImport("kernel32.dll")] static extern uint WaitForSingleObject(IntPtr h, uint ms);
  [DllImport("kernel32.dll")] static extern bool ProcessIdToSessionId(int pid, out int sid);
  [DllImport("kernel32.dll")] static extern IntPtr CreateToolhelp32Snapshot(uint flags, uint pid);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool Process32FirstW(IntPtr s, ref PE e);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool Process32NextW(IntPtr s, ref PE e);
  [DllImport("psapi.dll")] static extern bool GetProcessMemoryInfo(IntPtr h, out PMC c, int cb);
  [DllImport("advapi32.dll", SetLastError = true)] static extern bool OpenProcessToken(IntPtr h, uint acc, out IntPtr tok);
  [DllImport("advapi32.dll", SetLastError = true)] static extern bool GetTokenInformation(IntPtr tok, int cls, IntPtr buf, int len, out int ret);
  [DllImport("advapi32.dll")] static extern int GetLengthSid(IntPtr sid);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr h, out int pid);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint from, uint to, bool attach);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [StructLayout(LayoutKind.Sequential)] struct FLASHW { public uint cbSize; public IntPtr hwnd; public uint dwFlags, uCount, dwTimeout; }
  [DllImport("user32.dll")] static extern bool FlashWindowEx(ref FLASHW f);

  class Stat { public long Start; public string Path; public int Mine; public bool Elev; }
  static Dictionary<int, Stat> stats = new Dictionary<int, Stat>();
  static Dictionary<int, long> prevCpu = new Dictionary<int, long>();
  static long prevTicks = 0;
  static byte[] mySid; static bool myElev; static bool inited;

  static void Init() {
    if (inited) return; inited = true;
    IntPtr me = GetCurrentProcess();
    mySid = SidOf(me); myElev = ElevOf(me);
  }
  static byte[] SidOf(IntPtr hp) {
    IntPtr tok;
    if (!OpenProcessToken(hp, 8, out tok)) return null;
    try {
      int len; GetTokenInformation(tok, 1, IntPtr.Zero, 0, out len);
      if (len <= 0) return null;
      IntPtr buf = Marshal.AllocHGlobal(len);
      try {
        if (!GetTokenInformation(tok, 1, buf, len, out len)) return null;
        IntPtr psid = Marshal.ReadIntPtr(buf);
        int n = GetLengthSid(psid); byte[] b = new byte[n]; Marshal.Copy(psid, b, 0, n); return b;
      } finally { Marshal.FreeHGlobal(buf); }
    } finally { CloseHandle(tok); }
  }
  static bool ElevOf(IntPtr hp) {
    IntPtr tok;
    if (!OpenProcessToken(hp, 8, out tok)) return false;
    try {
      IntPtr buf = Marshal.AllocHGlobal(4);
      try { int len; if (!GetTokenInformation(tok, 20, buf, 4, out len)) return false; return Marshal.ReadInt32(buf) != 0; }
      finally { Marshal.FreeHGlobal(buf); }
    } finally { CloseHandle(tok); }
  }
  static bool SameSid(byte[] a, byte[] b) {
    if (a == null || b == null || a.Length != b.Length) return false;
    for (int i = 0; i < a.Length; i++) if (a[i] != b[i]) return false;
    return true;
  }

  class Row { public int Pid, Ppid, Threads; public string Name; }
  static List<Row> Toolhelp() {
    var rows = new List<Row>();
    IntPtr s = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    if (s == IntPtr.Zero || s == (IntPtr)(-1)) return rows;
    try {
      PE e = new PE(); e.dwSize = (uint)Marshal.SizeOf(typeof(PE));
      if (Process32FirstW(s, ref e)) do {
        string n = e.szExeFile ?? "";
        if (n.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) n = n.Substring(0, n.Length - 4);
        rows.Add(new Row { Pid = (int)e.th32ProcessID, Ppid = (int)e.th32ParentProcessID, Threads = (int)e.cntThreads, Name = n });
      } while (Process32NextW(s, ref e));
    } finally { CloseHandle(s); }
    return rows;
  }
  // processes owning a visible, titled, top-level window (titles themselves are never read)
  static HashSet<int> Windowed() {
    var set = new HashSet<int>();
    EnumWindows((h, l) => {
      if (IsWindowVisible(h) && GetWindow(h, 4) == IntPtr.Zero && GetWindowTextLength(h) > 0) { int pid; GetWindowThreadProcessId(h, out pid); set.Add(pid); }
      return true;
    }, IntPtr.Zero);
    return set;
  }

  static readonly HashSet<string> SHELL = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "explorer", "dwm", "ctfmon", "sihost", "shellexperiencehost", "startmenuexperiencehost", "textinputhost", "searchhost", "runtimebroker", "taskhostw", "applicationframehost", "lockapp", "widgets", "widgetservice", "systemsettings" };
  static readonly HashSet<string> SECURITY = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "msmpeng", "nissrv", "mpdefendercoreservice", "securityhealthservice", "securityhealthsystray", "smartscreen", "sgrmbroker", "mssense", "sense", "antimalware service executable" };
  static readonly HashSet<string> SYSTEM = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "system", "idle", "system idle process", "registry", "memory compression", "secure system", "smss", "csrss", "wininit", "winlogon", "services", "lsass", "lsaiso", "lsm", "svchost", "fontdrvhost", "logonui", "audiodg", "spoolsv", "wudfhost", "dashost", "wmiprvse", "dllhost", "conhost_", "userinit", "sppsvc", "searchindexer", "vmcompute", "vmwp", "vmms", "msdtc", "trustedinstaller", "tiworker", "wlanext", "unsecapp", "mousocoreworker", "gamingservices", "gamingservicesnet" };
  static readonly string[] SECURITY_PREFIX = { "mcafee", "mfe", "norton", "kaspersky", "avast", "avg", "bitdefender", "sophos", "eset", "crowdstrike", "csfalcon", "sentinel", "malwarebytes" };

  // Windows' own helpers live under the Windows folder; the few ordinary desktop tools there may be ended
  static readonly HashSet<string> USERAPP = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "notepad", "calc", "mspaint", "wordpad", "charmap", "snippingtool", "mstsc", "cmd", "powershell", "powershell_ise", "pwsh", "taskmgr", "msinfo32", "magnify", "osk", "write", "perfmon", "resmon", "winver", "cleanmgr", "dxdiag", "conhost", "ping", "timeout" };
  static readonly string WINDIR = (Environment.GetFolderPath(Environment.SpecialFolder.Windows) ?? "C:\\Windows").TrimEnd('\\') + "\\";
  static readonly string[] VENDOR_DIRS = { "\\mcafee\\", "\\windows defender\\", "\\eset\\", "\\kaspersky", "\\avast", "\\avg\\", "\\bitdefender", "\\sophos", "\\norton", "\\malwarebytes", "\\crowdstrike", "\\sentinelone", "\\microsoft security client\\" };
  static string Protect(int pid, string name, int session, int mine, bool elev, bool self, string path) {
    if (self) return "self";
    if (path != null) {
      string lp = path.ToLowerInvariant();
      foreach (string v in VENDOR_DIRS) if (lp.Contains(v)) return "security";
      if (lp.StartsWith(WINDIR.ToLowerInvariant()) && !USERAPP.Contains(name)) return "system";
    }
    if (pid <= 4 || SYSTEM.Contains(name) || session == 0) return "system";
    if (SHELL.Contains(name)) return "shell";
    if (SECURITY.Contains(name)) return "security";
    foreach (string p in SECURITY_PREFIX) if (name.StartsWith(p, StringComparison.OrdinalIgnoreCase)) return "security";
    if (mine == 0) return "foreign";
    if (mine < 0) return "admin";
    if (elev && !myElev) return "admin";
    return null;
  }

  // everyone Core Defender owns: the server's whole tree, its ancestors (ending the launcher would end
  // the kingdom), and any other Core Defender instance recognised by the caller (extra roots)
  static HashSet<int> SelfSet(List<Row> rows, int root, int[] extra) {
    var kids = new Dictionary<int, List<int>>(); var parent = new Dictionary<int, int>();
    foreach (var r in rows) { parent[r.Pid] = r.Ppid; List<int> l; if (!kids.TryGetValue(r.Ppid, out l)) kids[r.Ppid] = l = new List<int>(); l.Add(r.Pid); }
    var set = new HashSet<int>(); var st = new Stack<int>();
    if (root > 0) st.Push(root);
    if (extra != null) foreach (int x in extra) st.Push(x);
    while (st.Count > 0) { int x = st.Pop(); if (!set.Add(x)) continue; List<int> l; if (kids.TryGetValue(x, out l)) foreach (int k in l) st.Push(k); }
    int up = root, guard = 0;
    while (up > 0 && guard++ < 12) { int pp; if (!parent.TryGetValue(up, out pp) || pp <= 4) break; set.Add(pp); up = pp; }
    if (extra != null) foreach (int x in extra) { up = x; guard = 0; while (up > 0 && guard++ < 12) { int pp; if (!parent.TryGetValue(up, out pp) || pp <= 4) break; set.Add(pp); up = pp; } }
    return set;
  }
  static void Esc(StringBuilder sb, string s) {
    sb.Append('"');
    foreach (char c in s) { if (c == '"' || c == '\\') { sb.Append('\\').Append(c); } else if (c < 32) { sb.Append(' '); } else sb.Append(c); }
    sb.Append('"');
  }

  public static string Snapshot(int root, int[] extra, int logical) {
    Init();
    var rows = Toolhelp();
    var self = SelfSet(rows, root, extra);
    var win = Windowed();
    long now = DateTime.UtcNow.Ticks;
    double el = prevTicks > 0 ? (now - prevTicks) : 0;
    var mem = new Dictionary<int, double[]>();
    foreach (var p in System.Diagnostics.Process.GetProcesses()) {
      try { mem[p.Id] = new double[] { p.WorkingSet64 / 1048576.0, p.PrivateMemorySize64 / 1048576.0 }; } catch { } finally { p.Dispose(); }
    }
    var cur = new Dictionary<int, long>();
    var live = new HashSet<int>();
    var sb = new StringBuilder(64 * 1024);
    sb.Append("{\"t\":").Append((long)(DateTime.UtcNow - new DateTime(1970, 1, 1)).TotalMilliseconds).Append(",\"cores\":").Append(logical).Append(",\"rows\":[");
    bool first = true;
    foreach (var r in rows) {
      if (r.Pid == 0) continue;
      live.Add(r.Pid);
      IntPtr h = OpenProcess(QUERY_LIMITED, false, r.Pid);
      long c = 0, e = 0, k = 0, u = 0; string path = null; int mine = -1; bool elev = false;
      if (h != IntPtr.Zero) {
        try {
          GetProcessTimes(h, out c, out e, out k, out u);
          Stat s;
          if (!stats.TryGetValue(r.Pid, out s) || s.Start != c) {
            s = new Stat { Start = c };
            var sbp = new StringBuilder(520); int sz = 520;
            if (QueryFullProcessImageName(h, 0, sbp, ref sz)) s.Path = sbp.ToString();
            var sid = SidOf(h); s.Mine = sid == null ? -1 : (SameSid(sid, mySid) ? 1 : 0); s.Elev = ElevOf(h);
            stats[r.Pid] = s;
          }
          path = s.Path; mine = s.Mine; elev = s.Elev;
        } finally { CloseHandle(h); }
      }
      int session; if (!ProcessIdToSessionId(r.Pid, out session)) session = -1;
      long cpu100 = k + u; cur[r.Pid] = cpu100;
      double pct = 0; long pv;
      if (el > 0 && prevCpu.TryGetValue(r.Pid, out pv) && cpu100 >= pv) pct = 100.0 * (cpu100 - pv) / (el * logical);
      double[] m; mem.TryGetValue(r.Pid, out m);
      string prot = Protect(r.Pid, r.Name, session, mine, elev, self.Contains(r.Pid), path);
      if (!first) sb.Append(','); first = false;
      sb.Append('[').Append(r.Pid).Append(',').Append(r.Ppid).Append(',');
      Esc(sb, r.Name); sb.Append(',');
      sb.Append(Math.Round(pct, 1).ToString(System.Globalization.CultureInfo.InvariantCulture)).Append(',');
      sb.Append(m == null ? 0 : Math.Round(m[1])).Append(',').Append(m == null ? 0 : Math.Round(m[0])).Append(',');
      sb.Append(r.Threads).Append(",\"").Append(c).Append("\",");
      if (path == null) sb.Append("null"); else Esc(sb, path);
      sb.Append(',').Append(win.Contains(r.Pid) ? 1 : 0).Append(',');
      if (prot == null) sb.Append("null"); else Esc(sb, prot);
      sb.Append(']');
    }
    sb.Append("]}");
    prevCpu = cur; prevTicks = now;
    var dead = new List<int>(); foreach (int pid in stats.Keys) if (!live.Contains(pid)) dead.Add(pid);
    foreach (int pid in dead) stats.Remove(pid);
    return sb.ToString();
  }

  // One verified attempt on one process. The identity the user confirmed (pid + creation time + image name)
  // is checked on the very handle that is then used, so a recycled PID can never be ended by mistake.
  public static string End(int root, int[] extra, int pid, long start, string name, bool force) {
    Init();
    if (pid <= 4) return "protected:system";
    var rows = Toolhelp();
    Row me = null; foreach (var r in rows) if (r.Pid == pid) { me = r; break; }
    if (me == null) return "gone";
    var self = SelfSet(rows, root, extra);
    IntPtr h = OpenProcess(QUERY_LIMITED | SYNCHRONIZE | (force ? TERMINATE : 0), false, pid);
    if (h == IntPtr.Zero) {
      // could not even look: decide the reason without touching it
      IntPtr probe = OpenProcess(QUERY_LIMITED, false, pid);
      if (probe == IntPtr.Zero) return self.Contains(pid) ? "protected:self" : "protected:" + (Protect(pid, me.Name, -1, -1, false, false, null) ?? "admin");
      CloseHandle(probe);
      return "denied";
    }
    try {
      long c, e, k, u;
      if (!GetProcessTimes(h, out c, out e, out k, out u)) return "denied";
      if (c != start) return "mismatch";
      var sbp = new StringBuilder(520); int sz = 520; string path = QueryFullProcessImageName(h, 0, sbp, ref sz) ? sbp.ToString() : null;
      string img = path == null ? me.Name : System.IO.Path.GetFileNameWithoutExtension(path);
      if (!string.Equals(img, name, StringComparison.OrdinalIgnoreCase) && !string.Equals(me.Name, name, StringComparison.OrdinalIgnoreCase)) return "mismatch";
      var sid = SidOf(h); int mine = sid == null ? -1 : (SameSid(sid, mySid) ? 1 : 0);
      int session; if (!ProcessIdToSessionId(pid, out session)) session = -1;
      string prot = Protect(pid, me.Name, session, mine, ElevOf(h), self.Contains(pid), path);
      if (prot != null) return "protected:" + prot;
      if (!force) {
        int n = 0;
        EnumWindows((hw, l) => {
          int wp; GetWindowThreadProcessId(hw, out wp);
          if (wp == pid && GetWindow(hw, 4) == IntPtr.Zero && IsWindowVisible(hw)) { PostMessage(hw, 0x10, IntPtr.Zero, IntPtr.Zero); n++; }
          return true;
        }, IntPtr.Zero);
        return n > 0 ? "closing:" + n : "nowindow";
      }
      if (!TerminateProcess(h, 1)) return "denied";
      return WaitForSingleObject(h, 2500) == 0 ? "ended" : "pending";
    } finally { CloseHandle(h); }
  }

  // "Switch to this app": bring the verified process's main window forward. Same identity check as End (pid + creation time +
  // image name, on one handle); nothing is closed, ended or typed. Windows lets only the foreground process steal focus, so after
  // trying the call the answer is read back from GetForegroundWindow: "focused" only when it really is in front, "flashed" when
  // Windows refused and the taskbar button was flashed instead.
  public static string Focus(int pid, long start, string name) {
    Init();
    if (pid <= 4) return "mismatch";
    var rows = Toolhelp();
    Row me = null; foreach (var r in rows) if (r.Pid == pid) { me = r; break; }
    if (me == null) return "gone";
    IntPtr h = OpenProcess(QUERY_LIMITED, false, pid);
    if (h == IntPtr.Zero) return "denied";
    try {
      long c, e, k, u;
      if (!GetProcessTimes(h, out c, out e, out k, out u)) return "denied";
      if (c != start) return "mismatch";
      var sbp = new StringBuilder(520); int sz = 520; string path = QueryFullProcessImageName(h, 0, sbp, ref sz) ? sbp.ToString() : null;
      string img = path == null ? me.Name : System.IO.Path.GetFileNameWithoutExtension(path);
      if (!string.Equals(img, name, StringComparison.OrdinalIgnoreCase) && !string.Equals(me.Name, name, StringComparison.OrdinalIgnoreCase)) return "mismatch";
    } finally { CloseHandle(h); }
    IntPtr target = IntPtr.Zero;
    EnumWindows((hw, l) => {
      int wp; GetWindowThreadProcessId(hw, out wp);
      if (wp == pid && IsWindowVisible(hw) && GetWindow(hw, 4) == IntPtr.Zero && GetWindowTextLength(hw) > 0) { target = hw; return false; }
      return true;
    }, IntPtr.Zero);
    if (target == IntPtr.Zero) return "nowindow";
    if (IsIconic(target)) ShowWindow(target, 9);   // SW_RESTORE
    if (InFront(target, pid)) return "focused";
    int fgPid; IntPtr fg = GetForegroundWindow();
    uint fgTid = fg == IntPtr.Zero ? 0 : (uint)GetWindowThreadProcessId(fg, out fgPid), myTid = GetCurrentThreadId();
    bool att = fgTid != 0 && fgTid != myTid && AttachThreadInput(myTid, fgTid, true);
    BringWindowToTop(target); SetForegroundWindow(target);
    if (att) AttachThreadInput(myTid, fgTid, false);
    System.Threading.Thread.Sleep(150);
    if (InFront(target, pid)) return "focused";
    var f = new FLASHW { cbSize = (uint)Marshal.SizeOf(typeof(FLASHW)), hwnd = target, dwFlags = 15, uCount = 3, dwTimeout = 0 };   // FLASHW_ALL | FLASHW_TIMERNOFG
    FlashWindowEx(ref f);
    return "flashed";
  }
  static bool InFront(IntPtr target, int pid) {
    IntPtr fg = GetForegroundWindow();
    if (fg == target) return true;
    int fp = 0; if (fg != IntPtr.Zero) GetWindowThreadProcessId(fg, out fp);
    return fp == pid;
  }
}
'@

try { Add-Type -TypeDefinition $src -Language CSharp -ErrorAction Stop }
catch { [Console]::Out.WriteLine('{"fatal":"compile"}'); exit 2 }

# other Core Defender instances (a development copy beside the installed one) are recognised by command line,
# which is read here and nowhere else; only the matching PIDs are ever passed on
$extra = @()
$extraAt = [DateTime]::MinValue
function Update-Extra([bool]$force) {
  if (-not $force -and ((Get-Date) - $script:extraAt).TotalSeconds -lt 20) { return }
  $script:extraAt = Get-Date
  $found = New-Object System.Collections.ArrayList
  try {
    $q = "Name='node.exe' OR Name='powershell.exe' OR Name='pwsh.exe' OR Name='wscript.exe' OR Name='cscript.exe' OR Name='cmd.exe'"
    foreach ($p in (Get-CimInstance Win32_Process -Filter $q -Property ProcessId, CommandLine)) {
      if ($p.CommandLine -and $p.CommandLine -match '(?i)core-defender|core defender|probe\.ps1|shell\.ps1|procs\.ps1') { [void]$found.Add([int]$p.ProcessId) }
    }
  } catch {}
  $script:extra = [int[]]$found.ToArray()
}

[Console]::Out.WriteLine('{"ready":1}')
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  $req = $null
  try { $req = $line | ConvertFrom-Json } catch { continue }
  $id = [int]$req.id
  try {
    if ($req.op -eq 'snap') {
      Update-Extra $false
      $json = [CDP]::Snapshot($root, $extra, $logical)
      [Console]::Out.WriteLine('{"id":' + $id + ',"snap":' + $json + '}')
    } elseif ($req.op -eq 'end') {
      Update-Extra $true
      $st = [CDP]::End($root, $extra, [int]$req.pid, [long]$req.start, [string]$req.name, ($req.mode -eq 'force'))
      [Console]::Out.WriteLine('{"id":' + $id + ',"status":"' + $st + '"}')
    } elseif ($req.op -eq 'focus') {
      $st = [CDP]::Focus([int]$req.pid, [long]$req.start, [string]$req.name)
      [Console]::Out.WriteLine('{"id":' + $id + ',"status":"' + $st + '"}')
    }
  } catch {
    [Console]::Out.WriteLine('{"id":' + $id + ',"error":"fail"}')
  }
}
