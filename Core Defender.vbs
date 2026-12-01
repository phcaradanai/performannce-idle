' CORE DEFENDER - one-click launcher.
' Starts the companion without a console window; it opens the kingdom docked to your
' screen edge. Click again while it runs to bring the window back. If the companion
' ever crashes it is restarted (a normal Quit ends it for good).
Option Explicit
Dim sh, fso, dir, rc, tries, started
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = dir
If sh.Run("cmd /c where node >nul 2>nul", 0, True) <> 0 Then
  MsgBox "Core Defender needs Node.js (18 or newer)" & vbCrLf & "Install it from https://nodejs.org and try again.", vbExclamation, "Core Defender"
  WScript.Quit 1
End If
tries = 0
Do
  started = Timer
  rc = sh.Run("cmd /c node """ & dir & "\server\server.js"" --app", 0, True)
  If rc = 0 Then Exit Do
  If Abs(Timer - started) > 300 Then tries = 0
  tries = tries + 1
  If tries > 4 Then Exit Do
  WScript.Sleep 2000
Loop
