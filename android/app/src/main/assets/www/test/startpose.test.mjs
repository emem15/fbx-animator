// A scene starts from the last pose of the previous one: holdStartBones eases the held pose into the scene's own first key; bonesAtSample lists only changed bones.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const grab = (re) => { const m = src.match(re); assert.ok(m, 'found ' + re); return m[0]; };
const code = grab(/const r6 = [^\n]*/) + '\n' + grab(/function bonesAtSample\([\s\S]*?\n\}/) + '\n' + grab(/function holdStartBones\([\s\S]*?\n\}/) + '\n' + grab(/const prevSceneOf = [^\n]*/);
const mkNode = (name, p, q, s, kids = []) => ({ name, position: { toArray: () => p }, quaternion: { toArray: () => q }, scale: { toArray: () => s }, traverse(fn) { fn(this); kids.forEach((k) => k.traverse(fn)); } });
const arm = mkNode('Arm', [0, 0, 0], [0, 0, 0, 1], [1, 1, 1], [mkNode('hips', [0, 1.2, 0], [0, 0, 0, 1], [1, 1, 1]), mkNode('rarm', [0, 0, 0], [0.5, 0, 0, 0.866], [1, 1, 1]), mkNode('lleg', [0, 0, 0], [0, 0, 0, 1], [1, 1, 1])]);
const nodes = new Map(['hips', 'rarm', 'lleg', 'Arm'].map((n) => [n, true]));
const rest = new Map([['hips', { p: [0, 1, 0], q: [0, 0, 0, 1], s: [1, 1, 1] }], ['rarm', { p: [0, 0, 0], q: [0, 0, 0, 1], s: [1, 1, 1] }], ['lleg', { p: [0, 0, 0], q: [0, 0, 0, 1], s: [1, 1, 1] }]]);
const proj = { scenes: ['A', 'B', 'C'] };
const c = { duration: 4, tracks: {} };
const trackOf = (cl, n) => (cl.tracks[n] ??= { p: [], q: [], s: [], v: [], m: {} });
const F = new Function('nodes', 'rest', 'trackOf', 'proj', code + '\nreturn { bonesAtSample, holdStartBones, prevSceneOf };')(new Map([...nodes].map(([k]) => [k, k === 'Arm' ? arm : true])), rest, trackOf, proj);
// only bones that moved away from rest are listed
const b = F.bonesAtSample('Arm'); assert.deepEqual(Object.keys(b).sort(), ['hips', 'rarm']); assert.deepEqual(b.hips, { p: [0, 1.2, 0] }); assert.deepEqual(b.rarm, { q: [0.5, 0, 0, 0.866] });
// no keys yet: the pose is held with one key at 0
assert.equal(F.holdStartBones('X', c, b), 2); assert.deepEqual(c.tracks.rarm.q, [[0, 0.5, 0, 0, 0.866]]); assert.deepEqual(c.tracks.hips.p, [[0, 0, 1.2, 0]]);
// the scene's own animation starts at 2 s: the pose is held, then eases in over 0.3 s
const c2 = { duration: 4, tracks: { rarm: { p: [], q: [[2, 0, 0, 0, 1], [3, 0.2, 0, 0, 0.98]], s: [], v: [], m: {} } } };
const trackOf2 = (cl, n) => (cl.tracks[n] ??= { p: [], q: [], s: [], v: [], m: {} });
const G = new Function('nodes', 'rest', 'trackOf', 'proj', code + '\nreturn { holdStartBones };')(new Map([['rarm', true]]), rest, trackOf2, proj);
G.holdStartBones('X', c2, { rarm: { q: [0.5, 0, 0, 0.866] } });
assert.deepEqual(c2.tracks.rarm.q.map((k) => k[0]), [0, 1.7, 2, 3]); assert.deepEqual(c2.tracks.rarm.q[1], [1.7, 0.5, 0, 0, 0.866]);
// an animation that already starts at 0 is left alone; running twice changes nothing
const before = JSON.stringify(c2.tracks); G.holdStartBones('X', c2, { rarm: { q: [0.5, 0, 0, 0.866] } }); assert.equal(JSON.stringify(c2.tracks), before, 'idempotent');
const c3 = { duration: 4, tracks: { rarm: { p: [], q: [[0, 0, 0, 0, 1]], s: [], v: [], m: {} } } };
new Function('nodes', 'rest', 'trackOf', 'proj', code + '\nreturn { holdStartBones };')(new Map([['rarm', true]]), rest, trackOf2, proj).holdStartBones('X', c3, { rarm: { q: [0.5, 0, 0, 0.866] } }); assert.deepEqual(c3.tracks.rarm.q, [[0, 0, 0, 0, 1]]);
assert.equal(F.prevSceneOf('A'), null); assert.equal(F.prevSceneOf('C'), 'B');
console.log('start pose tests passed');
