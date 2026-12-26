// Entry point of the .exe. Only one instance runs: a second one brings the first to the front.

using System.Runtime.InteropServices;

namespace Friends;

static class Program
{
    [STAThread]
    static void Main()
    {
        using var mutex = new Mutex(true, @"Local\friends-mapa-de-relaciones", out var first);
        if (!first)
        {
            // Ask the running window to come to the front; only this process may grant that right.
            AllowSetForegroundWindow(-1);
            PostMessage(0xFFFF /* all top-level windows */, MainForm.ShowMessage, 0, 0);
            return;
        }

        ApplicationConfiguration.Initialize();
        Application.Run(new MainForm());
    }

    [DllImport("user32.dll")]
    static extern bool AllowSetForegroundWindow(int processId);

    [DllImport("user32.dll")]
    static extern bool PostMessage(nint window, int message, nint wParam, nint lParam);
}
