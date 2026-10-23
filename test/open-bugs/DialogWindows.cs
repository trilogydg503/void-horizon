// Enumerate only common dialogs in the exact disposable Electron process.
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

namespace VoidHorizon.Gates
{
    public static class DialogWindows
    {
        private delegate bool Callback(IntPtr window, IntPtr parameter);
        [DllImport("user32.dll")] private static extern bool EnumWindows(Callback callback, IntPtr parameter);
        [DllImport("user32.dll")] private static extern bool EnumChildWindows(IntPtr parent, Callback callback, IntPtr parameter);
        [DllImport("user32.dll")] private static extern int GetDlgCtrlID(IntPtr window);
        [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr window, out uint processId);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetClassName(IntPtr window, StringBuilder value, int maximum);
        [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr window);
        [DllImport("user32.dll")] private static extern bool PostMessage(IntPtr window, uint message, IntPtr wParam, IntPtr lParam);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(IntPtr window, StringBuilder value, int maximum);
        public static string Describe(int processId)
        {
            StringBuilder description = new StringBuilder();
            foreach (IntPtr dialog in Find(processId))
            {
                EnumChildWindows(dialog, delegate(IntPtr child, IntPtr parameter)
                {
                    if (!IsWindowVisible(child)) return true;
                    StringBuilder type = new StringBuilder(128);
                    GetClassName(child, type, type.Capacity);
                    if (type.ToString() != "Button" && type.ToString() != "Edit" && type.ToString() != "Static") return true;
                    StringBuilder text = new StringBuilder(256);
                    GetWindowText(child, text, text.Capacity);
                    description.AppendLine("id=" + GetDlgCtrlID(child) + " class=" + type + " text=" + text);
                    return true;
                }, IntPtr.Zero);
            }
            return description.ToString();
        }
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern IntPtr SendMessageTimeout(IntPtr window, uint message, IntPtr wParam, string text, uint flags, uint timeout, out IntPtr result);
        public static bool SetFilename(int processId, IntPtr edit, string filename)
        {
            uint owner;
            GetWindowThreadProcessId(edit, out owner);
            IntPtr result;
            return owner == (uint)processId && GetDlgCtrlID(edit) == 1001 &&
                SendMessageTimeout(edit, 0x000C, IntPtr.Zero, filename, 2, 5000, out result) != IntPtr.Zero;
        }
        public static IntPtr Control(int processId, int id, string className)
        {
            IntPtr found = IntPtr.Zero;
            foreach (IntPtr dialog in Find(processId))
            {
                EnumChildWindows(dialog, delegate(IntPtr child, IntPtr parameter)
                {
                    uint owner;
                    GetWindowThreadProcessId(child, out owner);
                    if (owner != (uint)processId || GetDlgCtrlID(child) != id || !IsWindowVisible(child)) return true;
                    StringBuilder value = new StringBuilder(128);
                    GetClassName(child, value, value.Capacity);
                    if (value.ToString() != className) return true;
                    found = child;
                    return false;
                }, IntPtr.Zero);
                if (found != IntPtr.Zero) return found;
            }
            return found;
        }
        public static bool Click(int processId, IntPtr button)
        {
            uint owner;
            GetWindowThreadProcessId(button, out owner);
            return owner == (uint)processId && PostMessage(button, 0x00F5, IntPtr.Zero, IntPtr.Zero);
        }
        public static IntPtr Confirmation(int processId, bool yes)
        {
            // Windows 11's DirectUI task-dialog buttons have ID 0 on this build.
            // Accept only a common dialog containing BOTH English Yes and No buttons.
            foreach (IntPtr dialog in Find(processId))
            {
                IntPtr affirmative = IntPtr.Zero, negative = IntPtr.Zero;
                EnumChildWindows(dialog, delegate(IntPtr child, IntPtr parameter)
                {
                    uint owner;
                    GetWindowThreadProcessId(child, out owner);
                    if (owner != (uint)processId || !IsWindowVisible(child)) return true;
                    StringBuilder type = new StringBuilder(128), text = new StringBuilder(128);
                    GetClassName(child, type, type.Capacity);
                    if (type.ToString() != "Button") return true;
                    GetWindowText(child, text, text.Capacity);
                    string label = text.ToString().Replace("&", "");
                    if (label == "Yes") affirmative = child;
                    if (label == "No") negative = child;
                    return true;
                }, IntPtr.Zero);
                if (affirmative != IntPtr.Zero && negative != IntPtr.Zero) return yes ? affirmative : negative;
            }
            return IntPtr.Zero;
        }
        public static IntPtr[] Find(int processId)
        {
            List<IntPtr> dialogs = new List<IntPtr>();
            EnumWindows(delegate(IntPtr window, IntPtr parameter)
            {
                uint owner;
                GetWindowThreadProcessId(window, out owner);
                if (owner != (uint)processId || !IsWindowVisible(window)) return true;
                StringBuilder value = new StringBuilder(128);
                GetClassName(window, value, value.Capacity);
                if (value.ToString() == "#32770") dialogs.Add(window);
                return true;
            }, IntPtr.Zero);
            return dialogs.ToArray();
        }
    }
}
