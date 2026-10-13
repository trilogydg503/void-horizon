/** Socket-endpoint classification for the BUG-058 listener probe. */
export type AddressScope = 'loopback' | 'wildcard' | 'interface';

export interface Endpoint {
  readonly protocol: 'tcp' | 'udp';
  readonly address: string;
  readonly port: number;
}

/** Wildcard binds (0.0.0.0 / ::) accept from every interface and raise the Windows Firewall prompt. */
export function addressScope(address: string): AddressScope {
  const bare = address.replace(/^\[|\]$/g, '').toLowerCase().replace(/%.*$/, '');
  if (bare === '0.0.0.0' || bare === '::' || bare === '0:0:0:0:0:0:0:0') return 'wildcard';
  if (/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(bare) || bare === '::1' || bare === '::ffff:127.0.0.1') return 'loopback';
  return 'interface';
}

/** Endpoints a remote host could reach: anything not bound to loopback. */
export function exposed(endpoints: readonly Endpoint[]): Endpoint[] {
  return endpoints.filter((endpoint) => addressScope(endpoint.address) !== 'loopback');
}

/** Report form: keeps protocol/port/scope, never a real interface address. */
export function redactEndpoint(endpoint: Endpoint): { protocol: string; port: number; scope: AddressScope; address: string } {
  const scope = addressScope(endpoint.address);
  return { protocol: endpoint.protocol, port: endpoint.port, scope, address: scope === 'interface' ? '<interface>' : endpoint.address };
}
