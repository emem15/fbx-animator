// world.json is the fixed list of every FBX; scene files only hold start state. Tests mergeRecs and saveWorld from the real app.js.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const grab = (re) => { const m = src.match(re); assert.ok(m, 'found ' + re); return m[0]; };
const code = grab(/function mergeRecs\([\s\S]*?\n\}/) + '\n' + grab(/const WORLD_REL = [^\n]*/) + '\n' + grab(/const readWorld = [^\n]*/) + '\n' + grab(/function saveWorld\(info\) \{[\s\S]*?\n\}/);
let written = {}; let cur = [];
const proj = { scenes: [], world: undefined };
const F = new Function('proj', 'root', 'sceneObjects', 'sceneSettings', 'camRaw', 'scn', 'writeIf', 'readJson', code + '\nreturn { mergeRecs, saveWorld, readWorld };');
const root = { children: [1] };
const A = F(proj, root, () => cur, () => ({}), [], { world: {} }, (rel, v) => { written[rel] = JSON.stringify(v); return true; }, () => null);
const rec = (name, x) => ({ name, asset: name + '.fbx', kind: 'prop', transform: { p: [x, 0, 0] }, loadNames: [name] });

// before the first scene the world follows the arrangement
cur = [rec('Bank', 0), rec('Vinnie', 1)]; assert.equal(A.saveWorld(), 1); assert.equal(JSON.parse(written['animations/world.json']).objects.length, 2);
cur = [rec('Bank', 0), rec('Vinnie', 5)]; A.saveWorld(); assert.equal(JSON.parse(written['animations/world.json']).objects[1].transform.p[0], 5, 'still being arranged');

// first scene begins: fixed
proj.scenes = ['S01']; A.readWorld().fixed = true;
cur = [rec('Bank', 9), rec('Vinnie', 9)]; assert.equal(A.saveWorld(), 0, 'nothing new: the world file is not touched');
assert.equal(A.readWorld().objects[1].transform.p[0], 5, 'base positions never change');
cur = [rec('Bank', 9), rec('Vinnie', 9), rec('Gun', 2)]; const info = {}; assert.equal(A.saveWorld(info), 1); assert.deepEqual(info.added, ['Gun']);
assert.deepEqual(A.readWorld().objects.map((o) => o.name), ['Bank', 'Vinnie', 'Gun']);
assert.equal(A.readWorld().objects[0].transform.p[0], 0);
// deleting every scene does not make it follow the viewport again
proj.scenes = []; cur = [rec('Bank', 7), rec('Vinnie', 7), rec('Gun', 7)]; assert.equal(A.saveWorld(), 0);

// scene records join the world records; unused world objects are absent (hidden)
const slim = [{ name: 'Vinnie', transform: { p: [3, 3, 3] }, carrier: null, physics: null }];
const m = A.mergeRecs(slim, A.readWorld().objects);
assert.deepEqual(m.map((o) => [o.name, !!o.absent]), [['Bank', true], ['Vinnie', false], ['Gun', true]]);
assert.equal(m[1].asset, 'Vinnie.fbx'); assert.equal(m[1].transform.p[0], 3, "the scene's start position wins"); assert.deepEqual(m[1].loadNames, ['Vinnie']);
assert.equal(m[0].transform.p[0], 0, 'an absent object keeps its world position');
// older scene files with full records still work
const legacy = A.mergeRecs([rec('Old', 1)], []); assert.equal(legacy.length, 1); assert.equal(legacy[0].asset, 'Old.fbx');
console.log('world file tests passed');
// bone rest poses: an older world file without them gets them once; stored ones are never overwritten
{
  proj.scenes = ['S01']; A.readWorld().objects.push({ name: 'Teddy', asset: 'Teddy.fbx', kind: 'character', rig: { joints: [] }, transform: { p: [0, 0, 0] } });
  const pose1 = { Teddy__Armature: [[0, 0, 0], [0, 0, 0, 1], [1, 1, 1]], hips: [[0, 1, 0], [0, 0, 0, 1], [1, 1, 1]] };
  cur = [{ ...rec('Teddy', 0), rig: { joints: [] }, pose: pose1 }]; const i2 = {};
  assert.equal(A.saveWorld(i2), 1); assert.equal(i2.bone_poses_added, 1); assert.deepEqual(A.readWorld().objects.find((o) => o.name === 'Teddy').pose, pose1);
  cur = [{ ...rec('Teddy', 0), rig: { joints: [] }, pose: { hips: [[9, 9, 9], [0, 0, 0, 1], [1, 1, 1]] } }];
  assert.equal(A.saveWorld(), 0); assert.deepEqual(A.readWorld().objects.find((o) => o.name === 'Teddy').pose.hips[0], [0, 1, 0], 'stored bone pose is not overwritten');
}
console.log('bone pose tests passed');
