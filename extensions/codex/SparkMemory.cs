using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Web.Script.Serialization;

// Reuse one helper while the meter is visible. Only send names, IDs, working sets and an icon.
static class SparkMemory {
    static int cachedId;
    static string cachedName, cachedIcon;

    static string AppIcon(int id,string name){
        if(id==cachedId && name==cachedName)return cachedIcon;
        try{
            using(var p=Process.GetProcessById(id)){
                string path=p.MainModule.FileName;
                if(!Path.IsPathRooted(path) || path[1]!=':' ||
                    new DriveInfo(Path.GetPathRoot(path)).DriveType!=DriveType.Fixed)return null;
                using(var icon=Icon.ExtractAssociatedIcon(path)){
                    if(icon==null)return null;
                    using(var bitmap=icon.ToBitmap())
                    using(var stream=new MemoryStream()){
                        bitmap.Save(stream,System.Drawing.Imaging.ImageFormat.Png);
                        cachedIcon=Convert.ToBase64String(stream.ToArray());
                        cachedName=name;
                        cachedId=id;
                        return cachedIcon;
                    }
                }
            }
        }catch(Exception){return null;} // Protected processes and tasks that just exited.
    }

    sealed class TaskInfo {
        public int id;
        public string name;
        public long bytes;
    }

    public static void Run(){
        var json=new JavaScriptSerializer();
        while(Console.ReadLine()=="sample"){
            var tasks=new List<TaskInfo>();
            foreach(var p in Process.GetProcesses()){
                using(p){
                    try{
                        if(p.Id>4 && p.ProcessName!="Memory Compression" && p.ProcessName!="Registry" && p.WorkingSet64>0)
                            tasks.Add(new TaskInfo{id=p.Id,name=p.ProcessName,bytes=p.WorkingSet64});
                    }catch(InvalidOperationException){}
                    catch(System.ComponentModel.Win32Exception){}
                }
            }
            var top=tasks.OrderByDescending(t=>t.bytes).Take(3).ToArray();
            string icon=top.Length>0?AppIcon(top[0].id,top[0].name):null;
            Console.WriteLine(json.Serialize(new {top,icon}));
        }
    }
}
