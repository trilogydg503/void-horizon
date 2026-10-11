/** Disposable TLS material. Git for Windows supplies OpenSSL; no OS trust store changes. */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { X509Certificate } from 'node:crypto';
import type { Session } from 'electron';

export const TLS_HOSTS = ['site', 'cdn', 'ads', 'tracker'].map((host) => `${host}.localhost`);
export interface FixtureTls { readonly key: string; readonly cert: string; readonly ca: string }

export function generateFixtureTls(directory: string, name: string): FixtureTls {
  fs.mkdirSync(directory, { recursive: true });
  const gitOpenSsl = path.join(process.env['ProgramFiles'] ?? 'C:\\Program Files', 'Git', 'usr', 'bin', 'openssl.exe');
  const binary = fs.existsSync(gitOpenSsl) ? gitOpenSsl : 'openssl';
  const run = (args: string[]): void => {
    const result = spawnSync(binary, args, { cwd: directory, encoding: 'utf8', windowsHide: true, timeout: 15_000 });
    if (result.error || result.status !== 0) throw new Error(`Fixture certificate generation failed: ${result.error?.message ?? result.stderr}`);
  };
  const ca = `${name}-ca.pem`, caKey = `${name}-ca-key.pem`, key = `${name}-key.pem`, csr = `${name}.csr`, cert = `${name}.pem`;
  fs.writeFileSync(path.join(directory, `${name}.cnf`), [
    '[req]', 'distinguished_name=dn', 'prompt=no', '[dn]', 'CN=VOID HORIZON disposable fixture',
    '[server]', 'basicConstraints=critical,CA:FALSE', 'keyUsage=critical,digitalSignature,keyEncipherment',
    'extendedKeyUsage=serverAuth', `subjectAltName=${TLS_HOSTS.map((host) => `DNS:${host}`).join(',')}`, '',
  ].join('\n'));
  run(['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '2', '-subj', '/CN=VOID HORIZON disposable test CA',
    '-addext', 'basicConstraints=critical,CA:TRUE', '-keyout', caKey, '-out', ca]);
  run(['req', '-new', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-config', `${name}.cnf`, '-keyout', key, '-out', csr]);
  run(['x509', '-req', '-in', csr, '-CA', ca, '-CAkey', caKey, '-set_serial', '1', '-days', '2', '-sha256',
    '-extfile', `${name}.cnf`, '-extensions', 'server', '-out', cert]);
  return { key: fs.readFileSync(path.join(directory, key), 'utf8'), cert: fs.readFileSync(path.join(directory, cert), 'utf8'),
    ca: fs.readFileSync(path.join(directory, ca), 'utf8') };
}

/** Pin one generated leaf, validate its issuer, lifetime and exact fixture hostname. */
export function fixtureCertificateMatches(tls: FixtureTls, hostname: string, pem: string, now = Date.now()): boolean {
  if (!TLS_HOSTS.includes(hostname)) return false;
  try {
    const leaf = new X509Certificate(pem), pinned = new X509Certificate(tls.cert), root = new X509Certificate(tls.ca);
    return !leaf.ca && root.ca && leaf.raw.equals(pinned.raw) && leaf.checkHost(hostname, { wildcards: false }) === hostname &&
      leaf.checkIssued(root) && leaf.verify(root.publicKey) && root.verify(root.publicKey) &&
      [leaf, root].every((cert) => Date.parse(cert.validFrom) <= now && now <= Date.parse(cert.validTo));
  } catch { return false; }
}

/** Only test code imports this; no default/global session or app certificate-error override. */
export function trustFixtureCertificate(session: Session, tls: FixtureTls): () => void {
  session.setCertificateVerifyProc((request, callback) => {
    callback(fixtureCertificateMatches(tls, request.hostname, request.certificate.data) ? 0 : -3);
  });
  return () => session.setCertificateVerifyProc(null);
}
