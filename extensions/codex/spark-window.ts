import {execFile} from 'node:child_process'
import {join} from 'node:path'

// Scope sizing to a pinned window with a single-use title and the host Code PID.
export function fitMiniplayer(token:string):Promise<boolean>{
  const pid=process.env.VSCODE_PID
  if(process.platform!=='win32'||!pid||!/^\d+$/.test(pid)||!/^\w{12}$/.test(token)||!process.env.SystemRoot)return Promise.resolve(false)
  const exe=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const script=`
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class SparkWindow {
  public delegate bool Callback(IntPtr h,IntPtr arg);
  [DllImport("user32.dll")] static extern bool EnumWindows(Callback f,IntPtr arg);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h,int index);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder s,int n);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint id);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h,IntPtr z,int x,int y,int w,int height,uint flags);
  public static IntPtr Find(uint pid,string token){
    var result=IntPtr.Zero;
    EnumWindows((h,a)=>{
      uint id;
      GetWindowThreadProcessId(h,out id);
      if(id!=pid||(GetWindowLong(h,-20)&8)==0)return true;
      var title=new StringBuilder(1024);
      GetWindowText(h,title,title.Capacity);
      if(!title.ToString().Contains(token))return true;
      result=h;
      return false;
    },IntPtr.Zero);
    return result;
  }
}
'@
$h=[SparkWindow]::Find(${pid},'Spark Mini ${token}')
if($h -eq [IntPtr]::Zero){exit 1}
$b=[System.Windows.Forms.Screen]::FromHandle($h).WorkingArea
$w=[Math]::Min(480,$b.Width-24)
$height=[Math]::Min(358,$b.Height-24)
if(![SparkWindow]::SetWindowPos($h,[IntPtr]::Zero,$b.Right-$w-12,$b.Bottom-$height-12,$w,$height,20)){exit 1}
`
  return new Promise(resolve=>execFile(exe,['-NoProfile','-NonInteractive','-Command',script],
    {timeout:6000,windowsHide:true},error=>resolve(!error)))
}
