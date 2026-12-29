import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assignNpcAmbientActivity,
  evaluateNpcAmbientActivityOverlay,
} from './npcAmbientProps.ts';
import { evaluateLegacyPs2Locomotion } from './legacyPs2Movement.ts';

test('assignNpcAmbientActivity distributes phone, handbag, smoking, drinking, and eating across archetypes', () => {
  const womanSet = new Set(Array.from({ length: 12 }, (_, i) => assignNpcAmbientActivity(i, 'woman', false)));
  assert.ok(womanSet.has('handbag'));
  assert.ok(womanSet.has('phone'));

  const gangsterSet = new Set(Array.from({ length: 12 }, (_, i) => assignNpcAmbientActivity(i, 'gangster', false)));
  assert.ok(gangsterSet.has('smoking'));
  assert.ok(gangsterSet.has('phone'));

  const civSet = new Set(Array.from({ length: 12 }, (_, i) => assignNpcAmbientActivity(i, 'civilian', false)));
  assert.ok(civSet.has('eating'));
  assert.ok(civSet.has('drinking'));
});

test('evaluateNpcAmbientActivityOverlay produces smooth finite joint poses and smoke/glow events', () => {
  const base = evaluateLegacyPs2Locomotion(1.4, 0.4, 0, 1.0);
  const activities = ['phone', 'handbag', 'smoking', 'drinking', 'eating'] as const;

  for (const act of activities) {
    for (let t = 0; t <= 9.0; t += 0.35) {
      const res = evaluateNpcAmbientActivityOverlay(base, act, t, 0, 1, t - 0.1);
      for (const [k, v] of Object.entries(res.pose)) {
        assert.ok(Number.isFinite(v), `${act} @ t=${t}: ${k} should be finite`);
      }
      assert.ok(res.propGlow >= 0 && res.propGlow <= 1);
    }
  }

  // Phone raises right arm toward right ear while leaving legs striding
  const phoneRes = evaluateNpcAmbientActivityOverlay(base, 'phone', 1.5, 0, 1);
  assert.ok(phoneRes.pose.rShX < -0.9);
  assert.ok(phoneRes.pose.rElbX < -1.4);
  assert.equal(phoneRes.pose.lHipX, base.lHipX);

  // Handbag hooks left forearm cleanly
  const bagRes = evaluateNpcAmbientActivityOverlay(base, 'handbag', 1.0, 0, 1);
  assert.ok(bagRes.pose.lElbX < -0.7);
});
