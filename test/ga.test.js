import test from 'node:test'; import assert from 'node:assert/strict'; import { gaTag } from '../src/ga.js';
test('the tag needs a real measurement ID', () => { assert.match(gaTag('G-ABC123'), /G-ABC123/); for (const id of [undefined, '', 'x', 'G-1"><script>']) assert.equal(gaTag(id), ''); });
