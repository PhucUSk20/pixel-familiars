using System;
using System.Drawing;
using System.IO;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

// Local, borderless Spark player. The extension owns the lifetime via stdin.
sealed class SparkMini : Form {
    const string Origin = "https://spark.invalid/";
    static readonly string Root = Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "../.."));
    readonly WebView2 view = new WebView2();
    readonly byte[] page;
    readonly float dpi;
    double scale;
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool ReleaseCapture();
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr hwnd, IntPtr after, int x, int y, int width, int height, uint flags);
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr hwnd, int msg, IntPtr w, IntPtr l);

    [STAThread]
    static void Main(string[] args){
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        var utf8 = new UTF8Encoding(false);
        Console.SetIn(new StreamReader(Console.OpenStandardInput(),utf8));
        Console.SetOut(new StreamWriter(Console.OpenStandardOutput(),utf8){AutoFlush=true});
        if(args.Length==1 && args[0]=="--memory"){SparkMemory.Run();return;}
        var sizing = Console.ReadLine();
        var html = Console.ReadLine();
        if(string.IsNullOrEmpty(html))return;
        Application.Run(new SparkMini(Convert.FromBase64String(html),sizing));
    }

    SparkMini(byte[] html,string sizing){
        page = html;
        Text = "Spark Mini";
        ShowInTaskbar = false;
        TopMost = true;
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        BackColor = Color.FromArgb(24,29,35);
        using(var g=Graphics.FromHwnd(IntPtr.Zero))dpi=g.DpiX/96f;
        Padding = new Padding((int)Math.Ceiling(3*dpi));
        ApplyScale(sizing);
        view.DefaultBackgroundColor = BackColor;
        view.Dock = DockStyle.Fill;
        Controls.Add(view);
    }

    void ApplyScale(string sizing){
        // Chromium reports devicePixelRatio including both Windows DPI and editor zoom.
        bool absolute=sizing.StartsWith("density ",StringComparison.Ordinal);
        double value=double.Parse(sizing.Substring(absolute?8:5),CultureInfo.InvariantCulture);
        double zoom=Math.Max(.6,Math.Min(1.6,absolute?value/dpi:value));
        double next=dpi*zoom;
        if(Math.Abs(scale-next)<.001)return;
        bool initial=scale==0;
        var work=(initial?Screen.FromPoint(Cursor.Position):Screen.FromControl(this)).WorkingArea;
        int right=initial?work.Right-12:Right, bottom=initial?work.Bottom-12:Bottom;
        int w=(int)Math.Round(initial?348*next:Width*next/scale);
        int h=(int)Math.Round(initial?264*next:Height*next/scale);
        scale=next;
        MinimumSize=new Size((int)(224*scale),(int)(160*scale));
        Size=new Size(Math.Min(w,work.Width-24),Math.Min(h,work.Height-24));
        Location=new Point(Math.Max(work.Left,Math.Min(right,work.Right)-Width),
                           Math.Max(work.Top,Math.Min(bottom,work.Bottom)-Height));
        view.ZoomFactor=zoom;
    }

    protected override bool ShowWithoutActivation { get { return true; } }

    protected override CreateParams CreateParams {
        get {
            var cp = base.CreateParams;
            // Keep the overlay out of Alt+Tab and leave focus in the editor.
            const int WS_EX_TOOLWINDOW = 0x80, WS_EX_NOACTIVATE = 0x08000000;
            cp.ExStyle |= WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE;
            return cp;
        }
    }

    protected override void WndProc(ref Message msg){
        if(msg.Msg==0x84){ // WM_NCHITTEST on the exposed resize border
            var p=PointToClient(Cursor.Position);
            bool left=p.X<10, right=p.X>=Width-10;
            int edge=p.Y<10 ? (left?13:right?14:12) : p.Y>=Height-10 ? (left?16:right?17:15) : left?10:right?11:1;
            msg.Result=(IntPtr)edge;
            return;
        }
        base.WndProc(ref msg);
    }

    protected override async void OnShown(EventArgs args){
        base.OnShown(args);
        try{
            var path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"PixelFamiliars","SparkWebView");
            var env=await CoreWebView2Environment.CreateAsync(null,path);
            if(IsDisposed)return;
            await view.EnsureCoreWebView2Async(env);
            var core=view.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.Settings.IsZoomControlEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.AreHostObjectsAllowed=false;
            core.NewWindowRequested+=(s,e)=>e.Handled=true;
            core.NavigationStarting+=(s,e)=>e.Cancel=e.Uri!=Origin;
            core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
            core.WebResourceRequested+=(s,e)=>{
                var uri=e.Request.Uri;
                byte[] bytes=null;
                string mime="text/html; charset=utf-8";
                if(uri==Origin)bytes=page;
                else if(uri.StartsWith(Origin,StringComparison.Ordinal)){
                    var file=uri.Substring(Origin.Length);
                    if(file=="dist/arena.js" || Regex.IsMatch(file,@"^extensions/codex/[a-zA-Z0-9_-]+\.png$")){
                        mime=file.EndsWith(".js")?"application/javascript":"image/png";
                        try{bytes=File.ReadAllBytes(Path.Combine(Root,file));}catch(IOException){}
                    }
                }
                e.Response=env.CreateWebResourceResponse(new MemoryStream(bytes??new byte[0]),bytes==null?404:200,
                    bytes==null?"Not Found":"OK","Content-Type: "+mime+"\r\nCache-Control: no-store");
            };
            core.WebMessageReceived+=(s,e)=>{
                if(e.Source!=Origin)return;
                string data=e.TryGetWebMessageAsString();
                if(data=="drag"){
                    ReleaseCapture();
                    SendMessage(Handle,0xA1,(IntPtr)2,IntPtr.Zero);
                }else if(data=="close")Close();
                else Console.WriteLine(data);
            };
            core.ProcessFailed+=(s,e)=>{if(e.ProcessFailedKind==CoreWebView2ProcessFailedKind.BrowserProcessExited)Close();};
            core.Navigate(Origin);
            var input=new Thread(ReadHost);
            input.IsBackground=true;
            input.Start();
        }catch(Exception e){Console.Error.WriteLine(e.Message);Close();}
    }

    void ReadHost(){
        try{
            while(true){
                string line=Console.ReadLine();
                if(line==null)break;
                BeginInvoke((Action)(()=>{
                    if(IsDisposed)return;
                    if(line=="show"){
                        const uint SWP_NOSIZE = 1, SWP_NOMOVE = 2, SWP_NOACTIVATE = 0x10;
                        SetWindowPos(Handle, (IntPtr)(-1), 0, 0, 0, 0, SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE);
                    }
                    else if(line.StartsWith("density ",StringComparison.Ordinal))ApplyScale(line);
                    else view.CoreWebView2.PostWebMessageAsJson(line);
                }));
            }
        }catch(IOException){}
        catch(InvalidOperationException){return;}
        try{BeginInvoke((Action)Close);}catch(InvalidOperationException){}
    }
}
