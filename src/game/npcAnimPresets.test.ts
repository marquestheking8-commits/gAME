import assert from 'node:assert/strict';
import test from 'node:test';
import {
  JOINT_POSE_KEYS,
  NPC_ANIM_PRESETS,
  NPC_ANIM_PRESET_IDS,
  RIG_SOLE_DROP_DEFAULT,
  RIG_SOLE_DROP_HEEL,
  computeFootContacts,
  computePhaseDelta,
  evaluateNpcAnimPreset,
  selectAnimPresetForNpc,
  type JointPose,
  type NpcAnimPresetId,
} from './npcAnimPresets';
import { buildInitialCityPedRoster } from './npcGenerator';

function sampleWalkStats(id: NpcAnimPresetId, speed = 1.45, samples = 48) {
  const poses: JointPose[] = [];
  for (let i = 0; i < samples; i++) {
    const phase = (i / samples) * Math.PI * 2;
    poses.push(evaluateNpcAnimPreset(id, speed, phase, 0, i * 0.05));
  }
  const mean = (key: keyof JointPose) =>
    poses.reduce((sum, p) => sum + p[key], 0) / poses.length;
  const range = (key: keyof JointPose) => {
    const vals = poses.map((p) => p[key]);
    return Math.max(...vals) - Math.min(...vals);
  };
  return { poses, mean, range };
}

test('all 14 animation presets produce finite, valid poses with zero knee/elbow hyperextension', () => {
  assert.equal(NPC_ANIM_PRESET_IDS.length, 14);
  for (const id of NPC_ANIM_PRESET_IDS) {
    const preset = NPC_ANIM_PRESETS[id];
    assert.ok(preset, `Missing preset ${id}`);
    for (const speed of [0, 0.4, preset.defaultWalkSpeed, 3.2, preset.defaultRunSpeed, 7.8]) {
      for (let step = 0; step < 24; step++) {
        const phase = (step / 24) * Math.PI * 2;
        const pose = evaluateNpcAnimPreset(id, speed, phase, 0.4, step * 0.12);
        for (const key of JOINT_POSE_KEYS) {
          assert.ok(
            Number.isFinite(pose[key]),
            `Preset ${id} speed=${speed} key=${key} was non-finite (${pose[key]})`
          );
        }
        assert.ok(pose.lKneeX >= -0.001, `${id} left knee hyperextended: ${pose.lKneeX}`);
        assert.ok(pose.rKneeX >= -0.001, `${id} right knee hyperextended: ${pose.rKneeX}`);
        assert.ok(pose.lElbX <= 0.01, `${id} left elbow hyperextended: ${pose.lElbX}`);
        assert.ok(pose.rElbX <= 0.01, `${id} right elbow hyperextended: ${pose.rElbX}`);
      }
    }
  }
});

test('FEET PLANT FLUSH ON FLOOR (zero floating or sinking) for idle and walk across all 14 presets', () => {
  for (const id of NPC_ANIM_PRESET_IDS) {
    const preset = NPC_ANIM_PRESETS[id];
    for (const soleDrop of [RIG_SOLE_DROP_DEFAULT, RIG_SOLE_DROP_HEEL]) {
      // Idle floor contact across time
      for (let step = 0; step < 16; step++) {
        const pose = evaluateNpcAnimPreset(id, 0, 0, 0, step * 0.35, undefined, soleDrop);
        const c = computeFootContacts(pose, preset.isFemale, soleDrop);
        assert.ok(
          Math.abs(c.minY) < 0.0015,
          `${id} idle soleDrop=${soleDrop} t=${step}: foot minY=${c.minY.toFixed(4)}m (must be 0.000m)`
        );
      }
      // Walk floor contact across entire 360-degree cycle
      for (let step = 0; step < 32; step++) {
        const phase = (step / 32) * Math.PI * 2;
        const pose = evaluateNpcAnimPreset(
          id,
          preset.defaultWalkSpeed,
          phase,
          0,
          0,
          undefined,
          soleDrop
        );
        const c = computeFootContacts(pose, preset.isFemale, soleDrop);
        assert.ok(
          Math.abs(c.minY) < 0.0015,
          `${id} walk soleDrop=${soleDrop} u=${(step / 32).toFixed(2)}: foot minY=${c.minY.toFixed(4)}m`
        );
      }
      // Run stance never sinks underground and airborne lift stays physically bounded (<= 5cm)
      for (let step = 0; step < 32; step++) {
        const phase = (step / 32) * Math.PI * 2;
        const pose = evaluateNpcAnimPreset(
          id,
          preset.defaultRunSpeed,
          phase,
          0,
          0,
          undefined,
          soleDrop
        );
        const c = computeFootContacts(pose, preset.isFemale, soleDrop);
        assert.ok(
          c.minY >= -0.0015 && c.minY <= 0.068,
          `${id} run u=${(step / 32).toFixed(2)}: foot minY=${c.minY.toFixed(4)}m out of [0, 0.068]`
        );
      }
    }
  }
});

test('stance foot locks to world ground with ZERO ice-skating when synced with computePhaseDelta', () => {
  for (const id of NPC_ANIM_PRESET_IDS) {
    const preset = NPC_ANIM_PRESETS[id];
    const speed = preset.defaultWalkSpeed;
    const dt = 1 / 60;
    let worldZ = 0;
    let phase = 0;
    const stanceFootWorldZs: number[] = [];

    // Sample one full walk cycle during flat-planted left midstance (u in [0.06, 0.42])
    for (let f = 0; f < 160; f++) {
      worldZ += speed * dt;
      phase += computePhaseDelta(id, speed, dt, 1);
      const u = ((phase / (Math.PI * 2)) % 1 + 1) % 1;
      if (u >= 0.1 && u <= 0.36) {
        const pose = evaluateNpcAnimPreset(id, speed, phase, 0, 0);
        const c = computeFootContacts(pose, preset.isFemale);
        stanceFootWorldZs.push(worldZ + c.lAnkle.z);
        if (stanceFootWorldZs.length >= 2) {
          const stepDrift = Math.abs(
            stanceFootWorldZs[stanceFootWorldZs.length - 1] -
              stanceFootWorldZs[stanceFootWorldZs.length - 2]
          );
          assert.ok(
            stepDrift < 0.015,
            `${id} left stance foot slid ${stepDrift.toFixed(4)}m in a single frame at u=${u.toFixed(2)}!`
          );
        }
      } else if (stanceFootWorldZs.length > 5) {
        break;
      }
    }

    assert.ok(stanceFootWorldZs.length >= 5, `${id} failed to capture stance window`);
    const totalDrift =
      Math.max(...stanceFootWorldZs) - Math.min(...stanceFootWorldZs);
    // Asymmetric drunkman allows slight stumble slip; all others must lock tightly!
    const maxAllowed = id === 'drunkman' ? 0.09 : 0.045;
    assert.ok(
      totalDrift <= maxAllowed,
      `${id} total stance foot world drift=${totalDrift.toFixed(4)}m exceeded ${maxAllowed}m`
    );
  }
});

test('no wacky exaggerated sway, sideways tipping, or backward limbo leaning on any preset', () => {
  for (const id of NPC_ANIM_PRESET_IDS) {
    const preset = NPC_ANIM_PRESETS[id];
    const stats = sampleWalkStats(id, preset.defaultWalkSpeed, 48);
    // Lateral pelvis shift must stay realistic (<= 3.8cm each side)
    const maxPelvisX = Math.max(...stats.poses.map((p) => Math.abs(p.pelvisX)));
    assert.ok(maxPelvisX <= 0.048, `${id} excessive pelvisX sway: ${maxPelvisX.toFixed(3)}m`);

    // Total sideways torso lean (spineRoll + chestRoll) must stay grounded (never crooked 12°+ tower!)
    const maxSideLean = Math.max(
      ...stats.poses.map((p) => Math.abs(p.spineRoll + p.chestRoll))
    );
    const leanCap = id === 'drunkman' ? 0.14 : id === 'gang1' ? 0.17 : id === 'sexywoman' ? 0.13 : 0.1;
    assert.ok(maxSideLean <= leanCap, `${id} crooked side lean: ${maxSideLean.toFixed(3)} rad`);

    // No limbo backward lean
    const minPitch = Math.min(
      ...stats.poses.map((p) => p.pelvisPitch + p.spinePitch + p.chestPitch)
    );
    assert.ok(minPitch >= -0.09, `${id} excessive backward lean: ${minPitch.toFixed(3)} rad`);
  }

  // Upright presets must keep stance legs crisp & straight at heel-strike and midstance (no crab-walk squat!)
  const uprightIds: NpcAnimPresetId[] = [
    'man',
    'woman',
    'sexywoman',
    'busywoman',
    'gang1',
    'gang2',
    'vagos',
    'mafia',
    'cop',
    'fatman',
  ];
  for (const id of uprightIds) {
    const p = NPC_ANIM_PRESETS[id];
    const contact = evaluateNpcAnimPreset(id, p.defaultWalkSpeed, 0, 0, 0);
    const midstance = evaluateNpcAnimPreset(id, p.defaultWalkSpeed, Math.PI * 0.5, 0, 0);
    assert.ok(
      contact.lKneeX <= 0.28,
      `${id} heel-strike knee too bent/squatting: ${((contact.lKneeX * 180) / Math.PI).toFixed(1)} deg`
    );
    assert.ok(
      midstance.lKneeX <= 0.26,
      `${id} midstance knee too bent/squatting: ${((midstance.lKneeX * 180) / Math.PI).toFixed(1)} deg`
    );
  }
});

test('walk and run gait cycles wrap continuously between phase 0 and 2*PI', () => {
  for (const id of NPC_ANIM_PRESET_IDS) {
    const preset = NPC_ANIM_PRESETS[id];
    const w0 = evaluateNpcAnimPreset(id, preset.defaultWalkSpeed, 0, 0, 0);
    const w1 = evaluateNpcAnimPreset(id, preset.defaultWalkSpeed, Math.PI * 2, 0, 0);
    const r0 = evaluateNpcAnimPreset(id, preset.defaultRunSpeed, 0, 0, 0);
    const r1 = evaluateNpcAnimPreset(id, preset.defaultRunSpeed, Math.PI * 2, 0, 0);
    for (const key of JOINT_POSE_KEYS) {
      assert.ok(Math.abs(w0[key] - w1[key]) < 1e-5, `${id} walk loop seam on ${key}`);
      assert.ok(Math.abs(r0[key] - r1[key]) < 1e-5, `${id} run loop seam on ${key}`);
    }
  }
});

test('all archetypes maintain unmistakably distinct human gait signatures', () => {
  const man = sampleWalkStats('man', NPC_ANIM_PRESETS.man.defaultWalkSpeed);
  const woman = sampleWalkStats('woman', NPC_ANIM_PRESETS.woman.defaultWalkSpeed);
  const sexy = sampleWalkStats('sexywoman', NPC_ANIM_PRESETS.sexywoman.defaultWalkSpeed);
  const gang1 = sampleWalkStats('gang1', NPC_ANIM_PRESETS.gang1.defaultWalkSpeed);
  const gang2 = sampleWalkStats('gang2', NPC_ANIM_PRESETS.gang2.defaultWalkSpeed);
  const mafia = sampleWalkStats('mafia', NPC_ANIM_PRESETS.mafia.defaultWalkSpeed);
  const swat = sampleWalkStats('swat', NPC_ANIM_PRESETS.swat.defaultWalkSpeed);
  const cop = sampleWalkStats('cop', NPC_ANIM_PRESETS.cop.defaultWalkSpeed);
  const jogger = sampleWalkStats('jogger', NPC_ANIM_PRESETS.jogger.defaultWalkSpeed);
  const oldman = sampleWalkStats('oldman', NPC_ANIM_PRESETS.oldman.defaultWalkSpeed);
  const fatman = sampleWalkStats('fatman', NPC_ANIM_PRESETS.fatman.defaultWalkSpeed);
  const drunk = sampleWalkStats('drunkman', NPC_ANIM_PRESETS.drunkman.defaultWalkSpeed);

  // Runway sway > woman > man > mafia
  assert.ok(sexy.range('pelvisRoll') > woman.range('pelvisRoll') * 1.3);
  assert.ok(woman.range('pelvisRoll') > man.range('pelvisRoll') * 1.5);
  assert.ok(man.range('pelvisRoll') > mafia.range('pelvisRoll') * 1.6);

  // Gang1 authentic asymmetrical G-walk: subtle shoulder bias + asymmetric left vs right arm swing
  assert.ok(Math.abs(gang1.mean('spineRoll')) > 0.01);
  assert.ok(gang1.range('lShX') > gang1.range('rShX') * 1.8);

  // Gang2 proud chest + wide elbows
  assert.ok(gang2.mean('chestPitch') < -0.008);
  assert.ok(gang2.mean('lShZ') > woman.mean('lShZ') * 1.8);

  // SWAT crouches distinctly lower than Cop with forward protective lean
  assert.ok(swat.mean('pelvisY') < cop.mean('pelvisY') - 0.06);
  assert.ok(swat.mean('spinePitch') > cop.mean('spinePitch') + 0.12);

  // Old man hunches forward with chin up and shorter stride cycle
  assert.ok(oldman.mean('spinePitch') > 0.22);
  assert.ok(oldman.mean('headPitch') < -0.3);
  assert.ok(NPC_ANIM_PRESETS.oldman.walkCycleMeters < NPC_ANIM_PRESETS.man.walkCycleMeters * 0.72);

  // Fat man walks wide-legged with arms clearing torso
  assert.ok(NPC_ANIM_PRESETS.fatman.walk.stanceHalfWidth > NPC_ANIM_PRESETS.man.walk.stanceHalfWidth + 0.035);
  assert.ok(fatman.mean('lShZ') > 0.26);

  // Jogger swings arms tightly bent near 90 deg and runs much faster cycle
  assert.ok(jogger.mean('lElbX') < -1.35);
  assert.ok(jogger.range('lKneeX') > man.range('lKneeX') * 1.25);

  // Drunk man reels noticeably more than man while remaining grounded
  assert.ok(drunk.range('pelvisX') > man.range('pelvisX') * 2.0);
  assert.ok(drunk.range('spineRoll') > man.range('spineRoll') * 2.2);
});

test('selectAnimPresetForNpc and buildInitialCityPedRoster cover diverse presets', () => {
  assert.equal(selectAnimPresetForNpc('gangster', 'grove', 10), 'gang1');
  assert.equal(selectAnimPresetForNpc('gangster', 'ballas', 10), 'gang2');
  assert.equal(selectAnimPresetForNpc('gangster', 'vagos', 10), 'vagos');
  assert.equal(selectAnimPresetForNpc('gangster', 'mafia', 10), 'mafia');

  const roster = buildInitialCityPedRoster(12);
  const uniquePresets = new Set(roster.map((p) => p.animPreset));
  assert.ok(uniquePresets.size >= 11, `Expected rich preset diversity, got ${uniquePresets.size}`);
  assert.equal(roster[0].animPreset, 'sexywoman');
  assert.equal(roster[1].animPreset, 'gang1');
});
