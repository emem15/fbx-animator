// Copies of one asset are named Name, Name(1), Name(2) ... and the library entry follows the first living instance.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const m = src.match(/function copyName\(base\) \{[\s\S]*?\n\}/); assert.ok(m, 'copyName found');
const san = (s) => String(s || 'node').replace(/[^A-Za-z0-9_-]/g, '_');
const used = new Set();
const copyName = new Function('used', 'san', m[0] + '\nreturn copyName;')(used, san);
const take = (b) => { const n = copyName(b); used.add(n); return n; };
assert.deepEqual([take('Barrel'), take('Barrel'), take('Barrel')], ['Barrel', 'Barrel(1)', 'Barrel(2)']);
used.delete('Barrel(1)'); assert.equal(take('Barrel'), 'Barrel(1)', 'a freed number is reused');
used.delete('Barrel'); assert.equal(take('Barrel'), 'Barrel', 'the plain name comes back when free');
assert.equal(take('Old Crate'), 'Old_Crate');
assert.equal(take('Old Crate'), 'Old_Crate(1)');
assert.ok(/count: z\.number/.test(fs.readFileSync(new URL('../../../../../../../relay/server.js', import.meta.url), 'utf8')), 'relay accepts count');
console.log('copies tests passed');
