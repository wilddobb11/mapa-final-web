// The Windows window: hosts the built page in WebView2, keeps its data in %LOCALAPPDATA%\friends, waits on
// close for the last changes to be sent, warns about unsaved ones and recovers from a crashed page.

using System.Diagnostics;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Friends;

sealed class MainForm : Form
{
    // The names inside keep the former ones: a program of before and this one share the data, so only one opens.
    // Sent by a second instance so that this window comes to the front.
    public static readonly int ShowMessage = RegisterWindowMessage("friends-mapa-de-relaciones-show");

    const string AppTitle = "Constelarol";

    // Fixed origin: the stored lists (IndexedDB) stay the same wherever the exe is. The page is not
    // asked to the network, and it only connects to the project of the accounts.
    const string Origin = "https://friends.local/";

    readonly WebView2 webView = new() { Dock = DockStyle.Fill, AllowExternalDrop = false };
    bool loaded;
    bool checkingClose;
    bool closeConfirmed;
    bool unsaved; // what the page last said it has
    bool account; // the page is in an account: it is given time to send before closing
    TaskCompletionSource? ready; // completed when the page has nothing left to send

    public MainForm()
    {
        Text = AppTitle;
        Icon = Icon.ExtractAssociatedIcon(Environment.ProcessPath!);
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(1280, 800);
        StartPosition = FormStartPosition.CenterScreen;
        WindowState = FormWindowState.Maximized;
        Controls.Add(webView);
    }

    protected override async void OnLoad(EventArgs e)
    {
        base.OnLoad(e);
        try
        {
            await StartAsync();
        }
        catch (Exception error)
        {
            var reason = error is WebView2RuntimeNotFoundException
                ? "Falta el componente Microsoft Edge WebView2 Runtime. Instálalo y vuelve a abrir la aplicación."
                : $"No se ha podido iniciar la aplicación.\n\n{error.Message}";
            MessageBox.Show(this, reason, AppTitle, MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }

    async Task StartAsync()
    {
        var dataFolder = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "friends");
        var options = new CoreWebView2EnvironmentOptions { Language = "es-ES" }; // dialog buttons
        var environment = await CoreWebView2Environment.CreateAsync(null, dataFolder, options);
        await webView.EnsureCoreWebView2Async(environment);

        var core = webView.CoreWebView2;
        var settings = core.Settings;
        settings.AreBrowserAcceleratorKeysEnabled = false; // reload, print, find...; editing keys still work
        settings.AreDevToolsEnabled = false;
        settings.IsZoomControlEnabled = false;
        settings.IsStatusBarEnabled = false;
        settings.IsSwipeNavigationEnabled = false;
        settings.IsReputationCheckingRequired = false; // no SmartScreen requests

        // The browser menu is only useful for editing and copying text.
        core.ContextMenuRequested += (_, args) =>
            args.Handled = !args.ContextMenuTarget.IsEditable && !args.ContextMenuTarget.HasSelection;
        core.NavigationStarting += (_, args) =>
        {
            args.Cancel = !args.Uri.StartsWith(Origin);
            if (!args.Cancel) ForgetPage();
        };
        // The links to the texts of the page open in the browser of the person.
        core.NewWindowRequested += (_, args) =>
        {
            args.Handled = true;
            if (args.IsUserInitiated && args.Uri.StartsWith("https://"))
                Process.Start(new ProcessStartInfo(args.Uri) { UseShellExecute = true });
        };
        core.NavigationCompleted += (_, args) =>
        {
            // A cancelled navigation leaves the page in place: it must not switch the close question off.
            if (args.IsSuccess) loaded = true;
            webView.Focus();
        };

        core.WebMessageReceived += (_, args) =>
        {
            if (!args.Source.StartsWith(Origin)) return;
            switch (args.TryGetWebMessageAsString())
            {
                case "unsaved": unsaved = true; break;
                case "saved": unsaved = false; break;
                case "account": account = true; break;
                case "guest": account = false; break;
                case "ready": ready?.TrySetResult(); break;
            }
        };

        // The page counts a list as saved only when its file has been written; a cancelled or failed
        // download says nothing.
        core.DownloadStarting += (_, args) =>
        {
            var download = args.DownloadOperation;
            download.StateChanged += (_, _) =>
            {
                if (download.State == CoreWebView2DownloadState.Completed)
                    core.PostWebMessageAsString("downloaded " + download.Uri);
            };
        };

        // Posted: a message box must not run inside the event handler.
        core.ProcessFailed += (_, args) => BeginInvoke(() => Recover(args.ProcessFailedKind));

        core.AddWebResourceRequestedFilter(Origin + "*", CoreWebView2WebResourceContext.All);
        core.WebResourceRequested += (_, args) =>
        {
            var page = args.Request.Uri == Origin
                ? typeof(MainForm).Assembly.GetManifestResourceStream("index.html")
                : null;
            args.Response = page is null
                ? environment.CreateWebResourceResponse(null, 404, "Not Found", "")
                : environment.CreateWebResourceResponse(page, 200, "OK", "Content-Type: text/html; charset=utf-8");
        };
        core.Navigate(Origin);
    }

    // The page that said it was in an account is gone: nobody would answer "closing".
    void ForgetPage()
    {
        account = false;
        ready?.TrySetResult();
    }

    // A crashed page is loaded again; without the browser process there is nothing left to show.
    // A page that only stopped responding is handled when the window is closed.
    void Recover(CoreWebView2ProcessFailedKind kind)
    {
        if (kind is not (CoreWebView2ProcessFailedKind.BrowserProcessExited
            or CoreWebView2ProcessFailedKind.RenderProcessExited)) return;

        loaded = false;
        ForgetPage();
        var reload = kind == CoreWebView2ProcessFailedKind.RenderProcessExited;
        MessageBox.Show(this,
            "La aplicación ha fallado y se va a " + (reload ? "recargar" : "cerrar") +
            ". Los cambios autoguardados se conservan.",
            AppTitle, MessageBoxButtons.OK, MessageBoxIcon.Error);
        if (reload) webView.CoreWebView2.Reload();
        else Close();
    }

    // Closing the window does not raise the page's beforeunload, so the host asks the page itself.
    protected override async void OnFormClosing(FormClosingEventArgs e)
    {
        base.OnFormClosing(e);
        if (closeConfirmed || !loaded) return;
        // A Windows shutdown is not held back and nothing is asked: unsaved changes only get a warning.
        if (e.CloseReason == CloseReason.WindowsShutDown)
        {
            if (unsaved) WarnUnsaved();
            return;
        }

        e.Cancel = true;
        if (checkingClose) return; // one question at a time
        checkingClose = true;

        var question = await CloseQuestionAsync();
        if (question is null || ConfirmClose(question))
        {
            closeConfirmed = true;
            Close();
        }

        checkingClose = false;
    }

    const string NotAnswering = "La aplicación no responde (puede que tenga un aviso abierto). ¿Cerrar de todos modos?";
    string Unsaved => account ? "Hay cambios sin guardar." : "Hay cambios sin guardar en archivo.";

    // What to ask before closing, or null to close without asking.
    async Task<string?> CloseQuestionAsync()
    {
        try
        {
            if (account)
            {
                // The page answers in 5 seconds at most, whatever the connection does.
                ready = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
                webView.CoreWebView2.PostWebMessageAsString("closing");
                if (await Task.WhenAny(ready.Task, Task.Delay(TimeSpan.FromSeconds(7))) != ready.Task) return NotAnswering;
            }

            // Leaving the field first applies what is still being typed in it.
            var script = webView.CoreWebView2.ExecuteScriptAsync(
                "document.activeElement?.blur(); !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))");

            // A hung page never answers, and neither does one that is showing its own dialog.
            if (await Task.WhenAny(script, Task.Delay(TimeSpan.FromSeconds(5))) != script)
            {
                return NotAnswering;
            }

            return await script == "true" ? $"{Unsaved} ¿Cerrar de todos modos?" : null;
        }
        catch (Exception)
        {
            return null; // The page is gone (its process failed): nothing left to ask.
        }
    }

    void WarnUnsaved()
    {
        if (WindowState == FormWindowState.Minimized) ShowWindow(Handle, 9 /* SW_RESTORE */);
        var accept = new TaskDialogButton("Aceptar");
        TaskDialog.ShowDialog(this, new TaskDialogPage
        {
            Caption = AppTitle,
            Text = Unsaved,
            Icon = TaskDialogIcon.Warning,
            Buttons = { accept },
            AllowCancel = true, // Esc
        });
    }

    // A task dialog rather than a MessageBox: its buttons are Spanish whatever the Windows language is.
    bool ConfirmClose(string question)
    {
        if (WindowState == FormWindowState.Minimized) ShowWindow(Handle, 9 /* SW_RESTORE */);
        var close = new TaskDialogButton("Cerrar");
        var cancel = new TaskDialogButton("Cancelar");
        var page = new TaskDialogPage
        {
            Caption = AppTitle,
            Text = question,
            Icon = TaskDialogIcon.Warning,
            Buttons = { close, cancel },
            DefaultButton = cancel,
            AllowCancel = true, // Esc
        };
        return TaskDialog.ShowDialog(this, page) == close;
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == ShowMessage)
        {
            if (WindowState == FormWindowState.Minimized) ShowWindow(Handle, 9 /* SW_RESTORE */);
            Activate();
            SetForegroundWindow(Handle);
        }
        base.WndProc(ref m);
    }

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern int RegisterWindowMessage(string name);

    [DllImport("user32.dll")]
    static extern bool ShowWindow(nint window, int command);

    [DllImport("user32.dll")]
    static extern bool SetForegroundWindow(nint window);
}
