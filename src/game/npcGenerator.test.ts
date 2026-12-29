import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildInitialCityPedRoster,
  evaluateOutfitHarmony,
  generateNpcAppearance,
  resolveCompatibleHatForHair,
} from './npcGenerator.ts';

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

test('generateNpcAppearance produces deterministic seeded outfits with valid hex colors', () => {
  const a = generateNpcAppearance(42);
  const b = generateNpcAppearance(42);
  assert.deepEqual(a, b);

  for (const hex of [
    a.skinColor,
    a.hairColor,
    a.lipColor,
    a.hatColor,
    a.hatAccentColor,
    a.shirtColor,
    a.undershirtColor,
    a.pantsColor,
    a.shoeColor,
    a.shoeAccent,
  ]) {
    assert.match(hex, HEX_COLOR_RE);
  }
});

test('generateNpcAppearance produces cohesive outfits across 60 varied seeds (no random mumbo jumbo)', () => {
  const seenArchetypes = new Set<string>();
  const seenHairStyles = new Set<string>();
  const seenTopStyles = new Set<string>();
  const seenBottomStyles = new Set<string>();
  const seenHats = new Set<string>();

  for (let seed = 1; seed <= 60; seed++) {
    const npc = generateNpcAppearance(seed);
    seenArchetypes.add(npc.archetype);
    seenHairStyles.add(npc.hairStyle);
    seenTopStyles.add(npc.topStyle);
    seenBottomStyles.add(npc.bottomStyle);
    seenHats.add(npc.hatStyle);

    // Every generated outfit must pass our color & compatibility harmony threshold
    assert.ok(
      npc.outfitHarmonyScore >= 75,
      `Seed ${seed} scored ${npc.outfitHarmonyScore} (< 75)`
    );
    assert.equal(evaluateOutfitHarmony(npc), npc.outfitHarmonyScore);

    // Women never spawn with facial hair; men never spawn in skirts
    if (npc.isFemale) {
      assert.equal(npc.facialHair, 'none');
      assert.equal(npc.archetype, 'woman');
    } else {
      assert.notEqual(npc.bottomStyle, 'skirt_pleated');
      assert.notEqual(npc.bottomStyle, 'skirt_pencil');
    }

    // Gangsters always get an authentic faction & gang color coordination
    if (npc.archetype === 'gangster') {
      assert.ok(npc.gangFaction !== null);
    } else {
      assert.equal(npc.gangFaction, null);
    }
  }

  assert.equal(seenArchetypes.size, 3);
  assert.ok(seenHairStyles.size >= 7, 'Expected rich hair variety across seeds');
  assert.ok(seenTopStyles.size >= 6, 'Expected rich top variety across seeds');
  assert.ok(seenBottomStyles.size >= 5, 'Expected rich bottom variety across seeds');
  assert.ok(seenHats.size >= 4, 'Expected hats & headwear variety across seeds');
});

test('hat and hair compatibility resolver prevents clipping hairstyles with hats', () => {
  const highBunWithCap = resolveCompatibleHatForHair('woman', 'twin_buns', 'cap_forward');
  assert.equal(highBunWithCap.hatStyle, 'none');

  const pompWithBeanie = resolveCompatibleHatForHair('gangster', 'pompadour', 'beanie');
  assert.equal(pompWithBeanie.hatStyle, 'none');

  const womanBandana = resolveCompatibleHatForHair('woman', 'bob_layered', 'bandana');
  assert.equal(womanBandana.hatStyle, 'bandana');
  assert.equal(womanBandana.hairStyle, 'high_ponytail');

  const gangsterCap = resolveCompatibleHatForHair('gangster', 'dread_locs', 'cap_backward');
  assert.equal(gangsterCap.hatStyle, 'cap_backward');
  assert.equal(gangsterCap.hairStyle, 'dread_locs');
});

test('buildInitialCityPedRoster guarantees women, gangsters across factions, and civilians', () => {
  const roster = buildInitialCityPedRoster(12);
  assert.equal(roster.length, 12);

  const women = roster.filter((p) => p.archetype === 'woman');
  const gangsters = roster.filter((p) => p.archetype === 'gangster');
  const civilians = roster.filter((p) => p.archetype === 'civilian');
  const factions = new Set(gangsters.map((g) => g.gangFaction));

  assert.ok(women.length >= 3);
  assert.ok(gangsters.length >= 4);
  assert.ok(civilians.length >= 1);
  assert.ok(factions.has('grove'));
  assert.ok(factions.has('ballas'));
  assert.ok(factions.has('vagos'));
  assert.ok(factions.has('mafia'));

  // Slot 0 & Slot 1 near spawn are a woman and a Grove gangster for immediate visibility
  assert.equal(roster[0].archetype, 'woman');
  assert.equal(roster[1].archetype, 'gangster');
  assert.equal(roster[1].gangFaction, 'grove');
});
