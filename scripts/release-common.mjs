// Shared by release-keygen.mjs and release-publish.mjs (docs/UPDATES.md). Build PC only.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const DEFAULT_KEY_FILE = path.join(process.env.APPDATA ?? '', 'VOID HORIZON Release Signing', 'release-signing-key.pem');
export const PUBLIC_KEY_FILE = path.join(root, 'assets', 'update', 'release-public-key.pem');
export const MIN_PASSPHRASE = 12;

/** `--name=value` options; every option must be known and given once. */
export function options(argv, known) {
  const result = {};
  for (const argument of argv) {
    const match = /^--([a-z-]+)(?:=(.*))?$/.exec(argument);
    if (!match || !known.includes(match[1]) || match[1] in result) throw new Error(`Unknown or repeated option: ${argument}`);
    result[match[1]] = match[2] ?? true;
  }
  return result;
}

/**
 * Create the folder that will hold `target` when it is missing, and return it. Node's recursive
 * mkdir throws EPERM on an existing drive root, so an output on a USB stick's root failed (BUG-135).
 */
export function ensureParentFolder(target) {
  const parent = path.dirname(path.resolve(target));
  if (!fs.existsSync(parent)) fs.mkdirSync(parent, { recursive: true });
  return parent;
}

/**
 * Read a passphrase without echoing it. From a terminal it prompts; piped stdin (tests)
 * supplies one line. The passphrase is never written to disk, logs or the environment.
 */
export function readPassphrase(prompt) {
  if (!process.stdin.isTTY) return readPipedLine();
  return new Promise((resolve, reject) => {
    process.stdout.write(prompt);
    const input = process.stdin; let value = '';
    input.setRawMode(true); input.resume(); input.setEncoding('utf8');
    const done = (error) => { input.setRawMode(false); input.pause(); input.off('data', onData); process.stdout.write('\n'); if (error) reject(error); else resolve(value); };
    function onData(chunk) {
      for (const character of chunk) {
        if (character === '\r' || character === '\n') return done();
        if (character === '\u0003') return done(new Error('Cancelled'));
        if (character === '\b' || character === '\u007f') value = value.slice(0, -1);
        else if (character >= ' ') value += character;
      }
    }
    input.on('data', onData);
  });
}
let piped;
function readPipedLine() {
  piped ??= new Promise((resolve) => {
    let text = ''; process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => { text += chunk; });
    process.stdin.on('end', () => resolve(text.split(/\r?\n/)));
  });
  return piped.then((lines) => { const line = lines.shift(); if (line === undefined) throw new Error('No passphrase on stdin'); return line; });
}

/** Every regular file below `directory`, as sorted forward-slash relative paths. Links are refused. */
export function listFiles(directory) {
  const files = [];
  const walk = (relative) => {
    for (const entry of fs.readdirSync(path.join(directory, relative), { withFileTypes: true })) {
      const child = relative ? `${relative}/${entry.name}` : entry.name;
      const stat = fs.lstatSync(path.join(directory, child));
      if (stat.isSymbolicLink() || (stat.isDirectory() && isReparsePoint(path.join(directory, child)))) throw new Error(`Refusing a link inside the app folder: ${child}`);
      if (stat.isDirectory()) walk(child);
      else if (stat.isFile()) files.push(child);
      else throw new Error(`Refusing a special file inside the app folder: ${child}`);
    }
  };
  walk('');
  return files.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}
function isReparsePoint(directory) {
  try { return fs.readlinkSync(directory) !== undefined; } catch { return false; }
}
