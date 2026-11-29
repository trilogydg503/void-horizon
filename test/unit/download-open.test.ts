import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openPromptName, opensAsProgram } from '../../src/main/download-open';
import { parseCommand } from '../../src/shared/browser';

test('Downloads Open asks first for programs, scripts, shortcuts, installers and disk images', () => {
  for (const file of ['C:\\Users\\me\\Downloads\\VOID HORIZON\\setup.exe', 'SETUP.EXE', 'tool.msi', 'run.bat', 'run.cmd', 'script.ps1',
    'macro.vbs', 'page.hta', 'link.lnk', 'site.url', 'disk.iso', 'disk.img', 'disk.vhdx', 'app.py', 'app.pyw', 'box.wsb',
    'settings.reg', 'screen.scr', 'app.appx', 'pkg.msix', 'report.pdf.exe', 'name.exe.', 'name.exe ', 'name.exe. . ', '.exe',
    'C:/forward/slash/setup.Exe', 'remote.rdp', 'help.chm', 'code.jar', 'update.msu', 'old.com']) {
    assert.equal(opensAsProgram(file), true, file);
  }
});

test('Downloads Open hands ordinary files to Windows without a question', () => {
  for (const file of ['C:\\Users\\me\\Downloads\\VOID HORIZON\\notes.txt', 'photo.PNG', 'paper.pdf', 'archive.zip', 'song.mp3',
    'movie.mp4', 'sheet.xlsx', 'readme', 'exe', 'setup.exe.txt', 'C:\\folder.exe\\notes.txt', 'page.html', 'data.json', 'x.exe_']) {
    assert.equal(opensAsProgram(file), false, file);
  }
});

test('the Open confirmation shows the file name without control or invisible formatting characters', () => {
  assert.equal(openPromptName('C:\\Downloads\\report\u202efdp.exe'), 'reportfdp.exe');
  assert.equal(openPromptName('C:\\Downloads\\a\u0000b.exe'), 'ab.exe');
  assert.equal(openPromptName('C:\\Downloads\\'), 'this file');
  assert.equal(openPromptName('setup.exe'), 'setup.exe');
});

test('download-open is a validated id command like the other download actions', () => {
  assert.deepEqual(parseCommand({ action: 'download-open', id: 3 }), { action: 'download-open', id: 3 });
  for (const value of [{ action: 'download-open' }, { action: 'download-open', id: 0 }, { action: 'download-open', id: 1.5 },
    { action: 'download-open', id: '3' }, { action: 'download-open', id: 3, path: 'C:\\Windows\\notepad.exe' }]) {
    assert.throws(() => parseCommand(value), /Invalid command/, JSON.stringify(value));
  }
});
