// CORE DEFENDER setup / uninstall. One small program: it carries the app (payload.zip, embedded) and the bundled Node
// runtime, installs for the current user (no administrator rights), updates safely, never touches the player's kingdom,
// and removes everything it added when uninstalled. Built with the C# compiler that ships with Windows; C# 5 syntax.
//
//   CoreDefenderSetup.exe                 interactive install (or update)
//   CoreDefenderSetup.exe /S              silent install      [/nodesktop] [/startup] [/nolaunch] [/D=<folder>]
//   Uninstall.exe                         interactive uninstall (asks whether to keep the kingdom)
//   Uninstall.exe /S [/purge]             silent uninstall; /purge also deletes saves, photos and the chronicle
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Management;
using System.Net;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

static class Setup
{
    const string Name = "Core Defender";
    const string UninstKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\CoreDefender";
    const string Version = BuildInfo.Version;
    const string LauncherName = "Core Defender.vbs";
    const string WebViewClient = @"Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";
    static readonly string[] LegacyFiles = { "save.json", "save.json.bak", "prefs.json", "ledger.json", "album.json" };

    static bool silent, noDesktop, startup, noLaunch, purge, fromTemp;
    static string installDir;
    static bool explicitDir;
    static string DefaultDataDir { get { return Path.Combine(CacheDir, "data"); } }
    static string DataDir
    {
        get
        {
            string configured = Environment.GetEnvironmentVariable("CORE_DEFENDER_DATA");
            return string.IsNullOrWhiteSpace(configured) ? DefaultDataDir : Path.GetFullPath(configured);
        }
    }
    static string WebViewDir { get { return Path.Combine(CacheDir, "webview2"); } }
    static string BackupsDir { get { return Path.Combine(CacheDir, "backups"); } }
    static string CacheDir { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CoreDefender"); } }
    static string StartMenuLnk { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), Name + ".lnk"); } }
    static string DesktopLnk { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Name + ".lnk"); } }
    static string StartupLnk { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Startup), Name + ".lnk"); } }

    [STAThread]
    static int Main(string[] args)
    {
        string self = Process.GetCurrentProcess().MainModule.FileName;
        bool uninstall = Path.GetFileName(self).StartsWith("Uninstall", StringComparison.OrdinalIgnoreCase);
        installDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), Path.Combine("Programs", Name));
        foreach (string a in args)
        {
            string l = a.ToLowerInvariant();
            if (l == "/s" || l == "-s" || l == "/silent") silent = true;
            else if (l == "/nodesktop") noDesktop = true;
            else if (l == "/startup") startup = true;
            else if (l == "/nolaunch") noLaunch = true;
            else if (l == "/purge") purge = true;
            else if (l == "/uninstall") uninstall = true;
            else if (l == "/from-temp") fromTemp = true;
            else if (l.StartsWith("/d="))
            {
                installDir = a.Substring(3).Trim('"');
                explicitDir = true;
            }
        }
        Application.EnableVisualStyles();
        try
        {
            using (Mutex gate = new Mutex(false, @"Local\CoreDefender.Setup"))
            {
                try
                {
                    if (!gate.WaitOne(fromTemp ? 12000 : 0)) throw new InvalidOperationException("Core Defender Setup is already running.");
                }
                catch (AbandonedMutexException) { }
                try { return uninstall ? RunUninstall(self) : RunInstall(); }
                finally { gate.ReleaseMutex(); }
            }
        }
        catch (Exception e)
        {
            Log(e.ToString());
            Say("Something went wrong:\n\n" + e.Message, MessageBoxIcon.Error);
            return 1;
        }
    }

    // ------------------------------------------------------------------ install
    static int RunInstall()
    {
        using (RegistryKey key = Registry.CurrentUser.OpenSubKey(UninstKey))
        {
            string registered = key == null ? null : key.GetValue("InstallLocation") as string;
            if (!explicitDir && !string.IsNullOrWhiteSpace(registered)) installDir = registered;
        }
        if (string.IsNullOrWhiteSpace(installDir)) throw new IOException("Core Defender requires a program folder.");
        string full = Path.GetFullPath(installDir);
        if (FullDir(full).Equals(FullDir(Path.GetPathRoot(full)), StringComparison.OrdinalIgnoreCase))
            throw new IOException("Choose a Core Defender program folder inside the drive.");
        installDir = FullDir(full);
        ValidateInstallLocation();
        RecoverInterruptedUpdate();
        bool update = Directory.Exists(installDir) && IsInstall(installDir);
        if (silent) { DoInstall(update); return 0; }
        return InstallWindow(update) ? 0 : 1;
    }

    static bool InstallWindow(bool update)
    {
        Form f = new Form();
        f.Text = Name + " beta setup";
        f.StartPosition = FormStartPosition.CenterScreen;
        f.FormBorderStyle = FormBorderStyle.FixedDialog; f.MaximizeBox = false; f.MinimizeBox = false;
        f.ClientSize = new Size(520, 360);
        f.BackColor = Color.FromArgb(251, 246, 236);
        f.Font = new Font("Segoe UI", 9.5f);
        try { f.Icon = Icon.ExtractAssociatedIcon(Process.GetCurrentProcess().MainModule.FileName); } catch { }

        Label title = new Label(); title.Text = Name; title.Font = new Font("Georgia", 22f, FontStyle.Bold | FontStyle.Italic);
        title.ForeColor = Color.FromArgb(74, 58, 76); title.SetBounds(24, 16, 470, 44); f.Controls.Add(title);
        Label sub = new Label(); sub.Text = "A cozy kingdom that lives at the edge of your screen.   Beta " + Version;
        sub.ForeColor = Color.FromArgb(110, 96, 112); sub.SetBounds(26, 62, 470, 22); f.Controls.Add(sub);

        Label info = new Label();
        info.Text = (update ? "Setup will back up your kingdom before updating the program.\n\n" : "") +
            "Installs for your user account only: no administrator rights needed.\n\n" +
            "Program:  " + installDir + "\nYour kingdom (saves, photos, chronicle):  " + DataDir + "\n\n" +
            "It reads this PC's CPU, memory, disk, network and process names to draw the kingdom, entirely on this computer. Game data stays on this computer. Setup can install Microsoft WebView2 if Windows needs it.";
        info.SetBounds(26, 96, 470, 150); f.Controls.Add(info);

        CheckBox desk = new CheckBox(); desk.Text = "Add a desktop shortcut"; desk.Checked = update ? File.Exists(DesktopLnk) : true; desk.Enabled = !update; desk.SetBounds(28, 252, 300, 24); f.Controls.Add(desk);
        CheckBox start = new CheckBox(); start.Text = "Start with Windows"; start.Checked = update && File.Exists(StartupLnk); start.Enabled = !update; start.SetBounds(28, 276, 300, 24); f.Controls.Add(start);
        CheckBox launch = new CheckBox(); launch.Text = "Open the kingdom when setup finishes"; launch.Checked = true; launch.SetBounds(28, 300, 360, 24); f.Controls.Add(launch);

        ProgressBar bar = new ProgressBar(); bar.Style = ProgressBarStyle.Marquee; bar.Visible = false; bar.SetBounds(24, 330, 300, 14); f.Controls.Add(bar);
        Button ok = new Button(); ok.Text = update ? "Update" : "Install"; ok.SetBounds(332, 318, 80, 30); f.Controls.Add(ok);
        Button cancel = new Button(); cancel.Text = "Cancel"; cancel.SetBounds(420, 318, 80, 30); cancel.DialogResult = DialogResult.Cancel; f.Controls.Add(cancel);
        f.CancelButton = cancel; f.AcceptButton = ok;

        bool done = false, installing = false; Exception failure = null;
        f.FormClosing += delegate (object sender, FormClosingEventArgs e) { if (installing) e.Cancel = true; };
        ok.Click += delegate
        {
            ok.Enabled = false; cancel.Enabled = false; desk.Enabled = false; start.Enabled = false; launch.Enabled = false;
            bar.Visible = true; installing = true;
            noDesktop = !desk.Checked; startup = start.Checked; noLaunch = !launch.Checked;
            Thread t = new Thread(delegate ()
            {
                try { DoInstall(update); } catch (Exception e) { failure = e; Log(e.ToString()); }
                f.BeginInvoke((MethodInvoker)delegate { installing = false; done = failure == null; f.DialogResult = done ? DialogResult.OK : DialogResult.Abort; f.Close(); });
            });
            t.IsBackground = true; t.Start();
        };
        DialogResult r = f.ShowDialog();
        if (failure != null) Say("Setup could not finish:\n\n" + failure.Message + "\n\nNothing was changed in your kingdom.", MessageBoxIcon.Error);
        return r == DialogResult.OK;
    }

    static bool IsInstall(string dir)
    {
        return File.Exists(Path.Combine(dir, LauncherName)) &&
            (File.Exists(Path.Combine(dir, @"app\server\server.js")) || File.Exists(Path.Combine(dir, @"server\server.js")));
    }

    static string FullDir(string dir) { return Path.GetFullPath(dir).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar); }

    static bool Inside(string path, string dir)
    {
        path = FullDir(path);
        dir = FullDir(dir);
        return path.Equals(dir, StringComparison.OrdinalIgnoreCase) ||
            path.StartsWith(dir + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase);
    }

    static void ValidateInstallLocation()
    {
        // A custom data folder and its backups must stay outside the program swap.
        if (Inside(CacheDir, installDir) || Inside(installDir, CacheDir) ||
            Inside(DataDir, installDir) || Inside(installDir, DataDir))
            throw new IOException("Choose a program folder separate from your Core Defender data.");
        if (Directory.Exists(installDir) && !IsInstall(installDir) && Directory.GetFileSystemEntries(installDir).Length != 0)
            throw new IOException("The selected folder is not a Core Defender installation: " + installDir);
    }

    static void RecoverInterruptedUpdate()
    {
        string previous = installDir + ".rollback";
        if (!Directory.Exists(installDir) && IsInstall(previous)) MoveWithRetry(previous, installDir);
    }

    static void DoInstall(bool update)
    {
        string parent = Path.GetDirectoryName(installDir);
        Directory.CreateDirectory(parent);
        string fresh = installDir + ".new-" + Guid.NewGuid().ToString("N");
        string previous = installDir + ".rollback";
        if (Directory.Exists(previous))
            throw new IOException("A previous setup could not clean up its program folder: " + previous);
        bool movedOld = false, movedNew = false;
        try
        {
            Directory.CreateDirectory(fresh);
            Extract(fresh);
            File.Copy(Process.GetCurrentProcess().MainModule.FileName, Path.Combine(fresh, "Uninstall.exe"));
            EnsureWebViewRuntime();

            StopRunning();
            string[] legacyDirs = { Path.Combine(installDir, @"app\server"), Path.Combine(installDir, "server") };
            BackupPlayerData(legacyDirs);
            Directory.CreateDirectory(DataDir);
            foreach (string source in legacyDirs) StageLegacyData(source);

            if (Directory.Exists(installDir)) { MoveWithRetry(installDir, previous); movedOld = true; }
            MoveWithRetry(fresh, installDir); movedNew = true;
            RegisterInstall(update);
        }
        catch
        {
            if (movedNew) MoveWithRetry(installDir, fresh);
            if (movedOld) MoveWithRetry(previous, installDir);
            throw;
        }
        finally { DeleteDir(fresh); }
        if (movedOld) DeleteDir(previous);

        if (!noLaunch)
        {
            string vbs = Path.Combine(installDir, LauncherName);
            ProcessStartInfo go = new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "wscript.exe"), "\"" + vbs + "\"");
            go.WorkingDirectory = installDir;
            go.UseShellExecute = false;
            Process.Start(go);
        }
    }

    static void RegisterInstall(bool update)
    {
        string vbs = Path.Combine(installDir, LauncherName);
        string ico = Path.Combine(installDir, @"app\assets\core-defender.ico");
        MakeShortcut(StartMenuLnk, vbs, ico);
        if (update ? File.Exists(DesktopLnk) : !noDesktop) MakeShortcut(DesktopLnk, vbs, ico);
        if (startup || (update && File.Exists(StartupLnk))) MakeShortcut(StartupLnk, vbs, ico);

        using (RegistryKey key = Registry.CurrentUser.CreateSubKey(UninstKey))
        {
            key.SetValue("DisplayName", Name);
            key.SetValue("DisplayVersion", Version);
            key.SetValue("Publisher", "Core Defender");
            key.SetValue("InstallLocation", installDir);
            key.SetValue("DisplayIcon", ico);
            key.SetValue("UninstallString", "\"" + Path.Combine(installDir, "Uninstall.exe") + "\"");
            key.SetValue("QuietUninstallString", "\"" + Path.Combine(installDir, "Uninstall.exe") + "\" /S");
            key.SetValue("EstimatedSize", (int)(DirSize(installDir) / 1024), RegistryValueKind.DWord);
            key.SetValue("NoModify", 1, RegistryValueKind.DWord);
            key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
        }
    }

    static void BackupPlayerData(string[] legacyDirs)
    {
        var sources = new Dictionary<string, string>();
        if (Directory.Exists(DataDir) && Directory.GetFileSystemEntries(DataDir).Length > 0) sources.Add("data", DataDir);
        if (!Inside(DataDir, DefaultDataDir) && Directory.Exists(DefaultDataDir)) sources.Add("default-data", DefaultDataDir);
        if (Directory.Exists(WebViewDir)) sources.Add("webview2", WebViewDir);
        bool hasLegacy = Array.Exists(legacyDirs, dir => Array.Exists(LegacyFiles, file => File.Exists(Path.Combine(dir, file))));
        if (sources.Count == 0 && !hasLegacy) return;

        Directory.CreateDirectory(BackupsDir);
        string target = Path.Combine(BackupsDir, "before-" + Version + "-" + DateTime.UtcNow.ToString("yyyyMMdd-HHmmss-fff") + ".zip");
        // WebView2 can finish releasing its profile files shortly after the app exits.
        for (int attempt = 0; ; attempt++)
        {
            string temp = target + ".tmp";
            try
            {
                using (ZipArchive zip = ZipFile.Open(temp, ZipArchiveMode.Create))
                {
                    foreach (var source in sources) BackupDirectory(zip, source.Value, source.Key);
                    for (int i = 0; i < legacyDirs.Length; i++)
                        foreach (string file in LegacyFiles)
                        {
                            string path = Path.Combine(legacyDirs[i], file);
                            if (File.Exists(path)) zip.CreateEntryFromFile(path, "legacy-" + i + "/" + file, CompressionLevel.Optimal);
                        }
                }
                File.Move(temp, target);
                Log("Player data backed up at " + target);
                return;
            }
            catch (IOException)
            {
                if (attempt >= 5) throw;
                Thread.Sleep(350);
            }
            finally { TryDelete(temp); }
        }
    }

    static void BackupDirectory(ZipArchive zip, string dir, string prefix)
    {
        foreach (string file in Directory.GetFiles(dir))
        {
            if ((File.GetAttributes(file) & FileAttributes.ReparsePoint) == 0)
                zip.CreateEntryFromFile(file, prefix + "/" + Path.GetFileName(file), CompressionLevel.Fastest);
        }
        foreach (string child in Directory.GetDirectories(dir))
        {
            if ((File.GetAttributes(child) & FileAttributes.ReparsePoint) == 0)
                BackupDirectory(zip, child, prefix + "/" + Path.GetFileName(child));
        }
    }

    static void StageLegacyData(string source)
    {
        if (!File.Exists(Path.Combine(source, "save.json"))) return;
        string pending = Path.Combine(DataDir, "legacy-import", Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(pending);
        foreach (string file in LegacyFiles)
        {
            string from = Path.Combine(source, file);
            if (File.Exists(from)) File.Copy(from, Path.Combine(pending, file), false);
        }
    }

    static bool NeedsWebViewRuntime()
    {
        foreach (RegistryHive hive in new[] { RegistryHive.LocalMachine, RegistryHive.CurrentUser })
            foreach (RegistryView view in new[] { RegistryView.Registry32, RegistryView.Registry64 })
                using (RegistryKey root = RegistryKey.OpenBaseKey(hive, view))
                using (RegistryKey key = root.OpenSubKey(WebViewClient))
                {
                    System.Version runtime;
                    if (key != null && System.Version.TryParse(key.GetValue("pv") as string, out runtime) && runtime.Major > 0)
                        return false;
                }
        return true;
    }

    static void EnsureWebViewRuntime()
    {
        if (!NeedsWebViewRuntime()) return;
        string bootstrap = Path.Combine(Path.GetTempPath(), "cd-webview2-" + Guid.NewGuid().ToString("N") + ".exe");
        try
        {
            using (Stream resource = Assembly.GetExecutingAssembly().GetManifestResourceStream("webview2-setup.exe"))
            using (FileStream file = File.Create(bootstrap))
                resource.CopyTo(file);
            var start = new ProcessStartInfo(bootstrap, "/silent /install");
            start.UseShellExecute = false;
            start.CreateNoWindow = true;
            using (Process process = Process.Start(start))
            {
                if (!process.WaitForExit(180000)) Log("WebView2 setup is still running; using the browser fallback if needed.");
                else if (process.ExitCode != 0) Log("WebView2 setup returned " + process.ExitCode + "; using the browser fallback if needed.");
            }
        }
        catch (Exception e) { Log("WebView2 setup failed: " + e.Message); }
        finally { TryDelete(bootstrap); }
    }

    static void Extract(string target)
    {
        Assembly asm = Assembly.GetExecutingAssembly();
        Stream res = asm.GetManifestResourceStream("payload.zip");
        if (res == null) throw new InvalidOperationException("This setup file is incomplete. Please download it again.");
        string root = Path.GetFullPath(target) + Path.DirectorySeparatorChar;
        using (ZipArchive zip = new ZipArchive(res, ZipArchiveMode.Read))
        {
            foreach (ZipArchiveEntry e in zip.Entries)
            {
                string dest = Path.GetFullPath(Path.Combine(target, e.FullName.Replace('/', Path.DirectorySeparatorChar)));
                if (!dest.StartsWith(root, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("Unsafe path in package: " + e.FullName);
                if (e.FullName.EndsWith("/") || e.FullName.EndsWith("\\")) { Directory.CreateDirectory(dest); continue; }
                Directory.CreateDirectory(Path.GetDirectoryName(dest));
                using (Stream s = e.Open())
                using (FileStream o = File.Create(dest)) s.CopyTo(o);
            }
        }
    }

    // ------------------------------------------------------------------ uninstall
    static int RunUninstall(string self)
    {
        string dir = Path.GetDirectoryName(self);
        RegistryKey rk = Registry.CurrentUser.OpenSubKey(UninstKey);
        if (rk != null) { object v = rk.GetValue("InstallLocation"); if (v != null && !fromTemp) installDir = v.ToString(); rk.Close(); }
        if (fromTemp == false && string.Equals(Path.GetFullPath(dir).TrimEnd('\\'), Path.GetFullPath(installDir).TrimEnd('\\'), StringComparison.OrdinalIgnoreCase))
        {
            // a program cannot delete the folder it runs from: continue from a temporary copy
            if (!silent)
            {
                DialogResult q = MessageBox.Show("Remove " + Name + " from this computer?\n\nYour kingdom (saves, photos and the chronicle of your PC) is kept unless you choose otherwise next.", Name, MessageBoxButtons.OKCancel, MessageBoxIcon.Question);
                if (q != DialogResult.OK) return 1;
                DialogResult d = MessageBox.Show("Also delete your kingdom?\n\nYes: remove saves, photos and the chronicle (cannot be undone).\nNo: keep them, so a later install picks up where you left off.", Name, MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2);
                purge = d == DialogResult.Yes;
            }
            string tmp = Path.Combine(Path.GetTempPath(), "cd-uninstall-" + Guid.NewGuid().ToString("N").Substring(0, 8) + ".exe");
            File.Copy(self, tmp, true);
            ProcessStartInfo psi = new ProcessStartInfo(tmp, "/uninstall /from-temp /S" + (purge ? " /purge" : "") + " /D=\"" + installDir + "\"");
            psi.UseShellExecute = false;
            Process.Start(psi);
            return 0;
        }
        StopRunning();
        TryDelete(StartMenuLnk); TryDelete(DesktopLnk); TryDelete(StartupLnk);
        DeleteDir(installDir);
        if (purge)
        {
            DeleteDir(WebViewDir);
            DeleteDir(DefaultDataDir);
        }
        else { try { if (Directory.Exists(DefaultDataDir) && Directory.GetFileSystemEntries(DefaultDataDir).Length == 0) Directory.Delete(DefaultDataDir); } catch { } }
        try { Registry.CurrentUser.DeleteSubKeyTree(UninstKey, false); } catch { }
        try { if (Directory.Exists(CacheDir) && Directory.GetFileSystemEntries(CacheDir).Length == 0) Directory.Delete(CacheDir); } catch { }
        // remove this temporary copy once it exits
        try
        {
            string me = Process.GetCurrentProcess().MainModule.FileName;
            if (fromTemp && me.StartsWith(Path.GetTempPath(), StringComparison.OrdinalIgnoreCase))
            {
                ProcessStartInfo del = new ProcessStartInfo("cmd.exe", "/c ping 127.0.0.1 -n 3 >nul & del /f /q \"" + me + "\"");
                del.CreateNoWindow = true; del.UseShellExecute = false; Process.Start(del);
            }
        }
        catch { }
        if (!silent) MessageBox.Show(Name + " was removed." + (purge ? "" : "\n\nYour kingdom was kept in:\n" + DataDir), Name, MessageBoxButtons.OK, MessageBoxIcon.Information);
        return 0;
    }

    // ------------------------------------------------------------------ helpers
    // ask a running copy to quit through its own API, then make sure nothing from the install folder is left running
    static void StopRunning()
    {
        string full = FullDir(installDir) + Path.DirectorySeparatorChar;
        for (int attempt = 0; attempt < 48; attempt++)
        {
            List<Process> left = InstallProcesses(full);
            if (left.Count == 0) return;
            try { if (attempt % 4 == 0) RequestQuit(left); }
            finally { foreach (Process process in left) process.Dispose(); }
            Thread.Sleep(250);
        }
        throw new IOException("Core Defender is still running. Close it from Settings, then run setup again.");
    }

    static void RequestQuit(List<Process> processes)
    {
        const string address = "http://127.0.0.1:7777";
        try
        {
            HttpWebRequest ping = (HttpWebRequest)WebRequest.Create(address + "/api/ping");
            ping.Proxy = null;
            ping.Timeout = 1000;
            using (WebResponse response = ping.GetResponse())
            using (StreamReader reader = new StreamReader(response.GetResponseStream()))
            {
                string body = reader.ReadToEnd();
                Match match = Regex.Match(body, "\"pid\"\\s*:\\s*(\\d+)");
                int pid;
                if (!body.Contains("\"app\":\"core-defender\"") || !int.TryParse(match.Groups[1].Value, out pid) ||
                    !processes.Exists(process => process.Id == pid && process.ProcessName.Equals("node", StringComparison.OrdinalIgnoreCase))) return;
            }
            HttpWebRequest quit = (HttpWebRequest)WebRequest.Create(address + "/api/window");
            quit.Proxy = null;
            quit.Method = "POST"; quit.Timeout = 1500; quit.ContentType = "application/json";
            byte[] bodyBytes = Encoding.UTF8.GetBytes("{\"op\":\"quit\"}");
            using (Stream stream = quit.GetRequestStream()) stream.Write(bodyBytes, 0, bodyBytes.Length);
            using (WebResponse response = quit.GetResponse()) { }
        }
        catch (WebException) { }
        catch (InvalidOperationException) { }
    }

    static List<Process> InstallProcesses(string fullDir)
    {
        List<Process> list = new List<Process>();
        int me = Process.GetCurrentProcess().Id;
        foreach (string n in new string[] { "node" })
        {
            foreach (Process p in Process.GetProcessesByName(n))
            {
                try
                {
                    if (p.Id == me) continue;
                    string path = p.MainModule.FileName;
                    if (path.StartsWith(fullDir, StringComparison.OrdinalIgnoreCase)) { list.Add(p); continue; }
                }
                catch { }
                p.Dispose();
            }
        }
        // the launcher script supervises the server and would restart it: stop it first
        try
        {
            ManagementObjectSearcher q = new ManagementObjectSearcher("SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name = 'wscript.exe'");
            foreach (ManagementObject o in q.Get())
            {
                object cl = o["CommandLine"];
                if (cl != null && cl.ToString().IndexOf(Path.Combine(fullDir, LauncherName), StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    try { list.Insert(0, Process.GetProcessById(Convert.ToInt32(o["ProcessId"]))); } catch { }
                }
            }
        }
        catch { }
        return list;
    }

    static void MakeShortcut(string lnk, string vbs, string ico)
    {
        string target = Path.Combine(Environment.SystemDirectory, "wscript.exe");
        Type t = Type.GetTypeFromProgID("WScript.Shell");
        object sh = Activator.CreateInstance(t);
        // WScript.Shell can fail to save directly to a localized or redirected Desktop.
        string temporary = Path.Combine(Path.GetTempPath(), "cd-link-" + Guid.NewGuid().ToString("N") + ".lnk");
        try
        {
            object sc = t.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, sh, new object[] { temporary });
            Type st = sc.GetType();
            st.InvokeMember("TargetPath", BindingFlags.SetProperty, null, sc, new object[] { target });
            st.InvokeMember("Arguments", BindingFlags.SetProperty, null, sc, new object[] { "\"" + vbs + "\"" });
            st.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, sc, new object[] { Path.GetDirectoryName(vbs) });
            st.InvokeMember("IconLocation", BindingFlags.SetProperty, null, sc, new object[] { ico });
            st.InvokeMember("Description", BindingFlags.SetProperty, null, sc, new object[] { Name });
            st.InvokeMember("Save", BindingFlags.InvokeMethod, null, sc, null);
            File.Copy(temporary, lnk, true);
        }
        finally { TryDelete(temporary); }
    }

    static void MoveWithRetry(string from, string to)
    {
        for (int i = 0; ; i++)
        {
            try { Directory.Move(from, to); return; }
            catch (IOException) { if (i >= 12) throw; Thread.Sleep(400); }
            catch (UnauthorizedAccessException) { if (i >= 12) throw; Thread.Sleep(400); }
        }
    }
    static void DeleteDir(string d)
    {
        for (int i = 0; i < 8; i++)
        {
            try { if (Directory.Exists(d)) Directory.Delete(d, true); return; }
            catch { Thread.Sleep(300); }
        }
    }
    static void TryDelete(string f) { try { if (File.Exists(f)) File.Delete(f); } catch { } }
    static long DirSize(string d) { long n = 0; try { foreach (string f in Directory.GetFiles(d, "*", SearchOption.AllDirectories)) n += new FileInfo(f).Length; } catch { } return n; }
    static void Log(string message)
    {
        try { File.AppendAllText(Path.Combine(Path.GetTempPath(), "core-defender-setup.log"), DateTime.Now.ToString("s") + " " + message + "\r\n"); }
        catch { }
    }
    static void Say(string m, MessageBoxIcon icon) { if (silent) Console.Error.WriteLine(m); else MessageBox.Show(m, Name, MessageBoxButtons.OK, icon); }
}
