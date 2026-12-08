import { readFile, readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { join } from 'node:path';

const root = '.output/chrome-mv3';
const manifest = JSON.parse(await readFile(join(root, 'manifest.json'), 'utf8'));
assert.equal(manifest.manifest_version, 3);
assert.equal(manifest.name, 'Markotter');
assert.equal(manifest.incognito, 'not_allowed');
assert.ok(!manifest.optional_host_permissions?.length);
assert.ok(!manifest.optional_permissions?.length);
assert.equal(manifest.action.default_title, 'Markotter');
for (const [size, path] of Object.entries({ ...manifest.icons, ...manifest.action.default_icon })) {
  const png = await readFile(join(root, path));
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.equal(png.readUInt32BE(16), Number(size), `Wrong icon width: ${path}`);
  assert.equal(png.readUInt32BE(20), Number(size), `Wrong icon height: ${path}`);
}
for (const page of ['popup.html', 'sidepanel.html']) {
  const html = await readFile(join(root, page), 'utf8');
  assert.match(html, /<title>Markotter/);
  assert.match(html, /href="[^" ]*icon\/markotter-32.png"/);
}
assert.deepEqual([...manifest.permissions].sort(), [
  'activeTab',
  'scripting',
  'sidePanel',
  'storage',
]);
assert.ok(!manifest.host_permissions?.length);
assert.ok(!manifest.web_accessible_resources?.length);
assert.ok(!manifest.content_scripts?.length);
assert.ok(!manifest.externally_connectable);
assert.match(manifest.content_security_policy.extension_pages, /connect-src 'none'/);
assert.match(manifest.content_security_policy.extension_pages, /script-src 'self'/);
let shippedBytes = 0;
async function check(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    assert.ok(!entry.name.startsWith('.'), `Hidden file in package: ${path}`);
    assert.ok(!entry.isSymbolicLink(), `Symlink in package: ${path}`);
    if (entry.isDirectory()) {
      await check(path);
      continue;
    }
    assert.match(path, /\.(json|html|js|css|png|webp|txt)$/, `Unexpected package file: ${path}`);
    assert.ok(!path.endsWith('.map'), 'Production source maps are not shipped.');
    const bytes = await readFile(path);
    shippedBytes += bytes.byteLength;
    if (!/\.(js|html)$/.test(path)) continue;
    const content = bytes.toString('utf8');
    assert.ok(!/\beval\s*\(|\bnew Function\s*\(/.test(content), `Dynamic execution in ${path}`);
    assert.ok(
      !/<script[^>]+src=["']https?:/.test(content),
      `Remote executable resource in ${path}`,
    );
  }
}
await check(root);
assert.ok(
  shippedBytes <= 350 * 1024,
  'Extension exceeds the 350 KiB uncompressed budget. Review added weight before raising it.',
);
console.log(`Package weight: ${(shippedBytes / 1024).toFixed(1)} KiB / 350 KiB budget.`);
console.log('Production manifest, permissions, CSP, resources, and executable code checks passed.');
