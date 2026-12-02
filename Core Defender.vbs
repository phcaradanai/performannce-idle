' CORE DEFENDER - launcher.
' Starts the companion without a console window; it opens the kingdom docked to your screen edge. Click again while
' it runs to bring the window back. If the companion ever crashes it is restarted (a normal Quit ends it for good).
' Works from a development checkout (server\ beside this file) and from an installed copy (app\ and runtime\).
Option Explicit
Dim sh, fso, dir, app, node, data, env, rc, tries, started, ico
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
app = dir
If fso.FolderExists(dir & "\app\server") Then app = dir & "\app"
sh.CurrentDirectory = app

node = dir & "\runtime\node.exe"
If Not fso.FileExists(node) Then
  If sh.Run("cmd /c where node >nul 2>nul", 0, True) <> 0 Then
    MsgBox "Core Defender needs Node.js (18 or newer)." & vbCrLf & "Install it from https://nodejs.org and try again.", vbExclamation, "Core Defender"
    WScript.Quit 1
  End If
  node = "node"
End If

Set env = sh.Environment("Process")
data = env("CORE_DEFENDER_DATA")
If data = "" And app <> dir Then
  ' an installed copy keeps the kingdom outside the program folder, so updates and uninstalls never touch it
  data = sh.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\CoreDefender\data"
End If
If data <> "" Then
  If Not fso.FolderExists(fso.GetParentFolderName(data)) Then fso.CreateFolder fso.GetParentFolderName(data)
  If Not fso.FolderExists(data) Then fso.CreateFolder data
  env("CORE_DEFENDER_DATA") = data
End If
env("CORE_DEFENDER_LAUNCHER") = WScript.ScriptFullName
ico = app & "\assets\core-defender.ico"
If fso.FileExists(ico) Then env("CD_ICON") = ico

tries = 0
Do
  started = Timer
  rc = sh.Run("""" & node & """ """ & app & "\server\server.js"" --app", 0, True)
  If rc = 0 Then Exit Do
  If rc = 2 Then
    MsgBox "Core Defender could not start because another program is using its local port (7777)." & vbCrLf & "Close that program and try again.", vbExclamation, "Core Defender"
    Exit Do
  End If
  If Abs(Timer - started) > 300 Then tries = 0
  tries = tries + 1
  If tries > 4 Then
    MsgBox "Core Defender stopped unexpectedly several times in a row." & vbCrLf & "Its log (core-defender.log) is in the data folder.", vbExclamation, "Core Defender"
    Exit Do
  End If
  WScript.Sleep 2000
Loop
