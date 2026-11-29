/**
 * Downloads → Open: which completed files need a confirmation before Windows opens them.
 *
 * Opening one of these runs code (programs, installers, scripts, shortcuts, settings and
 * macro packages) or mounts a disk image, which can carry programs past the Internet
 * marking. The list follows Windows' high-risk attachment types and Chromium's dangerous
 * download types for Windows, plus Python (installed on the owner's PC) and Windows Sandbox
 * configurations. It is a list, so a type Windows runs that is not on it opens without the
 * question. Windows' own checks for Internet-marked files are expected to follow.
 */
const PROGRAM_EXTENSIONS = new Set([
  'ade', 'adp', 'app', 'appinstaller', 'application', 'appref-ms', 'appx', 'appxbundle', 'bas', 'bat', 'chm', 'cmd', 'com',
  'cpl', 'diagcab', 'exe', 'gadget', 'hlp', 'hta', 'img', 'inf', 'ins', 'iso', 'isp', 'jar', 'jnlp', 'js', 'jse', 'ksh',
  'library-ms', 'lnk', 'mad', 'maf', 'mag', 'mam', 'maq', 'mar', 'mas', 'mat', 'mau', 'mav', 'maw', 'mda', 'mdb', 'mde',
  'mdt', 'mdw', 'mdz', 'msc', 'msh', 'msh1', 'msh1xml', 'msh2', 'msh2xml', 'mshxml', 'msi', 'msix', 'msixbundle', 'msp',
  'mst', 'msu', 'ops', 'pcd', 'pif', 'plg', 'prf', 'prg', 'ps1', 'ps1xml', 'ps2', 'ps2xml', 'psc1', 'psc2', 'psd1', 'psm1',
  'py', 'pyc', 'pyo', 'pyw', 'pyz', 'pyzw', 'rdp', 'reg', 'scf', 'scr', 'sct', 'search-ms', 'searchconnector-ms',
  'settingcontent-ms', 'shb', 'shs', 'url', 'vb', 'vbe', 'vbs', 'vhd', 'vhdx', 'vsmacros', 'vsw', 'ws', 'wsb', 'wsc', 'wsf',
  'wsh', 'xbap', 'xll', 'xnk',
]);

/**
 * True when opening this file would run code or mount a disk, so VOID HORIZON asks first.
 * Windows ignores trailing dots and spaces and treats a leading-dot name such as ".exe" as an
 * extension, so the check does too.
 */
export function opensAsProgram(file: string): boolean {
  const name = (file.split(/[\\/]/).pop() ?? '').replace(/[. ]+$/, '');
  const dot = name.lastIndexOf('.');
  return dot >= 0 && PROGRAM_EXTENSIONS.has(name.slice(dot + 1).toLowerCase());
}

/** A file name as the confirmation shows it: control and invisible formatting characters removed. */
export function openPromptName(file: string): string {
  return (file.split(/[\\/]/).pop() ?? '').replace(/[\p{Cc}\p{Cf}]/gu, '') || 'this file';
}
