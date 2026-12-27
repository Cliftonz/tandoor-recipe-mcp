import { it } from 'vitest';
import * as fc from 'fast-check';
import { isPrivateIp } from '../src/lib/safe-fetch.js';

const octet = fc.nat(0xff);
const hextet = fc.nat(0xffff).map((n) => n.toString(16));

const privateIPv4 = fc.oneof(
  fc.tuple(fc.constantFrom(0, 10, 127), octet, octet, octet),
  fc.tuple(fc.constant(172), fc.integer({ min: 16, max: 31 }), octet, octet),
  fc.tuple(fc.constant(192), fc.constant(168), octet, octet),
  fc.tuple(fc.constant(169), fc.constant(254), octet, octet),
);

const privateIPv6Prefix = fc
  .oneof(fc.integer({ min: 0xfe80, max: 0xfebf }), fc.integer({ min: 0xfc00, max: 0xfdff }))
  .map((n) => n.toString(16));

const privateIPv6 = fc.oneof(
  privateIPv4.map((octets) => `::ffff:${octets.join('.')}`),
  privateIPv4.map(([a, b, c, d]) => `::ffff:${(a * 256 + b).toString(16)}:${(c * 256 + d).toString(16)}`),
  fc.constantFrom('::', '0:0:0:0:0:0:0:0', '::1', '0:0:0:0:0:0:0:1'),
  fc.tuple(privateIPv6Prefix, fc.array(hextet, { minLength: 7, maxLength: 7 })).map(([first, rest]) => [first, ...rest].join(':')),
  fc.tuple(privateIPv6Prefix, hextet).map(([first, last]) => `${first}::${last}`),
);

const privateIp = fc.oneof(
  privateIPv4.map((octets) => octets.join('.')),
  privateIPv6,
  privateIPv6.map((ip) => ip.toUpperCase()),
  privateIPv6.map((ip) => `${ip}%eth0`),
);

it('reports every private, loopback, link-local and unspecified address as private', async () => {
  await fc.assert(fc.property(privateIp, (ip) => isPrivateIp(ip)), { seed: 20261226 });
});
