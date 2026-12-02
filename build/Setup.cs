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
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

static class Setup
{
    const string Name = "Core Defender";
    const string UninstKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\CoreDefender";
    static string Version = BuildInfo.Version;

    static bool silent, noDesktop, startup, noLaunch, purge, fromTemp;
    static string installDir;
    static string DataDir { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), Path.Combine("CoreDefender", "data")); } }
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
            else if (l.StartsWith("/d=")) installDir = a.Substring(3).Trim('"');
        }
        Application.EnableVisualStyles();
        try
        {
            if (uninstall) return RunUninstall(self);
            return RunInstall(self);
        }
        catch (Exception e)
        {
            try { File.AppendAllText(Path.Combine(Path.GetTempPath(), "core-defender-setup.log"), DateTime.Now.ToString("s") + " " + e + "\r\n"); } catch { }
            Say("Something went wrong:\n\n" + e.Message, MessageBoxIcon.Error);
            return 1;
        }
    }

    // ------------------------------------------------------------------ install
    static int RunInstall(string self)
    {
        bool update = Registry.CurrentUser.OpenSubKey(UninstKey) != null || Directory.Exists(installDir);
        if (silent) { DoInstall(null); return 0; }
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
        info.Text = (update ? "This will update Core Defender and keep your kingdom exactly as it is.\n\n" : "") +
            "Installs for your user account only: no administrator rights needed.\n\n" +
            "Program:  " + installDir + "\nYour kingdom (saves, photos, chronicle):  " + DataDir + "\n\n" +
            "It reads this PC's CPU, memory, disk, network and process names to draw the kingdom, entirely on this computer. Nothing is ever sent anywhere, and nothing is installed beyond its own folders and the shortcuts below.";
        info.SetBounds(26, 96, 470, 150); f.Controls.Add(info);

        CheckBox desk = new CheckBox(); desk.Text = "Add a desktop shortcut"; desk.Checked = true; desk.SetBounds(28, 252, 300, 24); f.Controls.Add(desk);
        CheckBox start = new CheckBox(); start.Text = "Start with Windows"; start.Checked = false; start.SetBounds(28, 276, 300, 24); f.Controls.Add(start);
        CheckBox launch = new CheckBox(); launch.Text = "Open the kingdom when setup finishes"; launch.Checked = true; launch.SetBounds(28, 300, 360, 24); f.Controls.Add(launch);

        ProgressBar bar = new ProgressBar(); bar.Style = ProgressBarStyle.Marquee; bar.Visible = false; bar.SetBounds(24, 330, 300, 14); f.Controls.Add(bar);
        Button ok = new Button(); ok.Text = update ? "Update" : "Install"; ok.SetBounds(332, 318, 80, 30); f.Controls.Add(ok);
        Button cancel = new Button(); cancel.Text = "Cancel"; cancel.SetBounds(420, 318, 80, 30); cancel.DialogResult = DialogResult.Cancel; f.Controls.Add(cancel);
        f.CancelButton = cancel; f.AcceptButton = ok;

        bool done = false; Exception failure = null;
        ok.Click += delegate
        {
            ok.Enabled = false; cancel.Enabled = false; desk.Enabled = false; start.Enabled = false; launch.Enabled = false;
            bar.Visible = true;
            noDesktop = !desk.Checked; startup = start.Checked; noLaunch = !launch.Checked;
            Thread t = new Thread(delegate ()
            {
                try { DoInstall(null); } catch (Exception e) { failure = e; }
                f.BeginInvoke((MethodInvoker)delegate { done = failure == null; f.DialogResult = done ? DialogResult.OK : DialogResult.Abort; f.Close(); });
            });
            t.IsBackground = true; t.Start();
        };
        DialogResult r = f.ShowDialog();
        if (failure != null) Say("Setup could not finish:\n\n" + failure.Message + "\n\nNothing was changed in your kingdom.", MessageBoxIcon.Error);
        return r == DialogResult.OK;
    }

    static void DoInstall(object unused)
    {
        StopRunning();
        string parent = Path.GetDirectoryName(installDir);
        Directory.CreateDirectory(parent);
        string fresh = installDir + ".new", old = installDir + ".old";
        DeleteDir(fresh); DeleteDir(old);
        Directory.CreateDirectory(fresh);
        Extract(fresh);
        // swap the new version in; if anything fails the previous one is put back
        bool had = Directory.Exists(installDir);
        try
        {
            if (had) MoveWithRetry(installDir, old);
            MoveWithRetry(fresh, installDir);
        }
        catch
        {
            try { if (!Directory.Exists(installDir) && Directory.Exists(old)) Directory.Move(old, installDir); } catch { }
            DeleteDir(fresh);
            throw;
        }
        DeleteDir(old);
        File.Copy(Process.GetCurrentProcess().MainModule.FileName, Path.Combine(installDir, "Uninstall.exe"), true);
        Directory.CreateDirectory(DataDir);

        string vbs = Path.Combine(installDir, "Core Defender.vbs");
        string ico = Path.Combine(installDir, Path.Combine("app", Path.Combine("assets", "core-defender.ico")));
        MakeShortcut(StartMenuLnk, vbs, ico);
        if (!noDesktop) MakeShortcut(DesktopLnk, vbs, ico);
        if (startup) MakeShortcut(StartupLnk, vbs, ico);

        RegistryKey k = Registry.CurrentUser.CreateSubKey(UninstKey);
        k.SetValue("DisplayName", Name);
        k.SetValue("DisplayVersion", Version);
        k.SetValue("Publisher", "Core Defender");
        k.SetValue("InstallLocation", installDir);
        k.SetValue("DisplayIcon", ico);
        k.SetValue("UninstallString", "\"" + Path.Combine(installDir, "Uninstall.exe") + "\"");
        k.SetValue("QuietUninstallString", "\"" + Path.Combine(installDir, "Uninstall.exe") + "\" /S");
        k.SetValue("EstimatedSize", (int)(DirSize(installDir) / 1024), RegistryValueKind.DWord);
        k.SetValue("NoModify", 1, RegistryValueKind.DWord);
        k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
        k.Close();

        if (!noLaunch)
        {
            try
            {
                ProcessStartInfo go = new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "wscript.exe"), "\"" + vbs + "\"");
                go.WorkingDirectory = installDir; go.UseShellExecute = false;
                Process.Start(go);
            }
            catch { }
        }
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
        DeleteDir(Path.Combine(CacheDir, "webview2"));
        if (purge) DeleteDir(DataDir);
        else { try { if (Directory.Exists(DataDir) && Directory.GetFileSystemEntries(DataDir).Length == 0) Directory.Delete(DataDir); } catch { } }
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
        try
        {
            HttpWebRequest r = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:7777/api/window");
            r.Method = "POST"; r.Timeout = 2000; r.ContentType = "application/json";
            byte[] b = Encoding.UTF8.GetBytes("{\"op\":\"quit\"}");
            using (Stream s = r.GetRequestStream()) s.Write(b, 0, b.Length);
            r.GetResponse().Close();
        }
        catch { }
        string full = Path.GetFullPath(installDir).TrimEnd('\\') + "\\";
        for (int i = 0; i < 40; i++)
        {
            List<Process> left = InstallProcesses(full);
            if (left.Count == 0) return;
            if (i > 20) foreach (Process p in left) { try { p.Kill(); } catch { } }
            Thread.Sleep(250);
        }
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
                    if (path.StartsWith(fullDir, StringComparison.OrdinalIgnoreCase)) list.Add(p);
                }
                catch { }
            }
        }
        // the launcher script supervises the server and would restart it: stop it first
        try
        {
            ManagementObjectSearcher q = new ManagementObjectSearcher("SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name = 'wscript.exe'");
            foreach (ManagementObject o in q.Get())
            {
                object cl = o["CommandLine"];
                if (cl != null && cl.ToString().IndexOf(fullDir.TrimEnd((char)92), StringComparison.OrdinalIgnoreCase) >= 0)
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
        object sc = t.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, sh, new object[] { lnk });
        Type st = sc.GetType();
        st.InvokeMember("TargetPath", BindingFlags.SetProperty, null, sc, new object[] { target });
        st.InvokeMember("Arguments", BindingFlags.SetProperty, null, sc, new object[] { "\"" + vbs + "\"" });
        st.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, sc, new object[] { Path.GetDirectoryName(vbs) });
        st.InvokeMember("IconLocation", BindingFlags.SetProperty, null, sc, new object[] { ico });
        st.InvokeMember("Description", BindingFlags.SetProperty, null, sc, new object[] { Name });
        st.InvokeMember("Save", BindingFlags.InvokeMethod, null, sc, null);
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
    static void Say(string m, MessageBoxIcon icon) { if (silent) Console.Error.WriteLine(m); else MessageBox.Show(m, Name, MessageBoxButtons.OK, icon); }
}
