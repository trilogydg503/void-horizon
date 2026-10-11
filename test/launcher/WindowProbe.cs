// Test-only: find/close a window belonging to the process this fixture launched,
// including a hidden startup window. No application or remote-page capability.
using System;
using System.Runtime.InteropServices;
using System.Text;

namespace VoidHorizon.LauncherFixture
{
    public static class WindowProbe
    {
        private delegate bool EnumCallback(IntPtr window, IntPtr parameter);
        [DllImport("user32.dll")]
        private static extern bool EnumWindows(EnumCallback callback, IntPtr parameter);
        [DllImport("user32.dll")]
        private static extern uint GetWindowThreadProcessId(IntPtr window, out uint processId);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern int GetWindowText(IntPtr window, StringBuilder text, int maximum);
        [DllImport("user32.dll")]
        private static extern bool PostMessage(IntPtr window, uint message, IntPtr wParam, IntPtr lParam);

        private static IntPtr Find(int processId)
        {
            IntPtr found = IntPtr.Zero;
            EnumWindows(delegate(IntPtr window, IntPtr parameter)
            {
                uint owner;
                GetWindowThreadProcessId(window, out owner);
                if (owner != (uint)processId) return true;
                StringBuilder title = new StringBuilder(256);
                GetWindowText(window, title, title.Capacity);
                if (title.ToString() != "VOID HORIZON") return true;
                found = window;
                return false;
            }, IntPtr.Zero);
            return found;
        }

        public static bool HasWindow(int processId) { return Find(processId) != IntPtr.Zero; }
        public static bool CloseWindow(int processId)
        {
            IntPtr window = Find(processId);
            return window != IntPtr.Zero && PostMessage(window, 0x0010, IntPtr.Zero, IntPtr.Zero);
        }
    }
}
