/**
 * Three.js PS2-art-direction 3D models for:
 *   1. Urbanize-style ambient NPC hand props (`phone`, `handbag`, `smoking`, `drinking`, `eating`)
 *   2. Dismemberment flesh/bone sever stump caps
 *   3. Physics-tumbled severed limb & head chunks matching the NPC's exact outfit/skin/hair palette
 */

import type * as ThreeTypes from 'three';
import type { NpcAmbientActivity } from './npcAmbientProps';

export interface NpcGoreAppearance {
  skinColor: string;
  shirtColor: string;
  pantsColor: string;
  hairColor: string;
  shoeColor: string;
  shoeAccent?: string;
  isFemale?: boolean;
  hatColor?: string;
}

export interface NpcAmbientPropRig {
  phoneGroup: ThreeTypes.Group;
  phoneScreenMat: ThreeTypes.MeshLambertMaterial;
  handbagGroup: ThreeTypes.Group;
  smokingGroup: ThreeTypes.Group;
  cigEmberMat: ThreeTypes.MeshLambertMaterial;
  cigTipAnchor: ThreeTypes.Object3D;
  drinkingGroup: ThreeTypes.Group;
  eatingGroup: ThreeTypes.Group;
  setActiveProp: (activity: NpcAmbientActivity | 'none', visible?: boolean) => void;
  setGlowIntensity: (activity: NpcAmbientActivity | 'none', glow01: number) => void;
}

export function buildNpcAmbientPropsBundle(
  THREE: typeof ThreeTypes,
  rig: {
    rightHand: ThreeTypes.Group;
    leftElbow: ThreeTypes.Group;
  },
  appearance: {
    shirtColor?: string;
    shoeColor?: string;
    shoeAccent?: string;
    seed?: number;
  }
): NpcAmbientPropRig {
  const seed = Math.abs(appearance.seed ?? 0);

  // --- 1. PHONE (early-2000s candybar mobile with glowing screen & stub antenna) ---
  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(0.012, -0.052, 0.022);
  phoneGroup.rotation.set(0.32, 0.14, 0.16);
  const phoneBodyMat = new THREE.MeshLambertMaterial({ color: seed % 2 === 0 ? '#1e293b' : '#334155' });
  const phoneBody = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.098, 0.017), phoneBodyMat);
  phoneGroup.add(phoneBody);
  const phoneScreenMat = new THREE.MeshLambertMaterial({
    color: '#38bdf8',
    emissive: '#0ea5e9',
    emissiveIntensity: 0.75,
  });
  const phoneScreen = new THREE.Mesh(new THREE.BoxGeometry(0.027, 0.038, 0.004), phoneScreenMat);
  phoneScreen.position.set(0, 0.02, 0.0085);
  phoneGroup.add(phoneScreen);
  const keypadMat = new THREE.MeshLambertMaterial({ color: '#94a3b8' });
  const keypad = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.034, 0.003), keypadMat);
  keypad.position.set(0, -0.022, 0.008);
  phoneGroup.add(keypad);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.005, 0.026, 6), phoneBodyMat);
  antenna.position.set(0.011, 0.058, -0.002);
  phoneGroup.add(antenna);
  phoneGroup.visible = false;
  rig.rightHand.add(phoneGroup);

  // --- 2. HANDBAG (structured leather purse hooked on left forearm) ---
  const handbagGroup = new THREE.Group();
  handbagGroup.position.set(0.026, -0.175, 0.015);
  handbagGroup.rotation.set(0.08, 0.18, -0.14);
  const bagPalette = ['#7c2d12', '#1f2937', '#831843', '#78350f', '#be123c'];
  const bagColor = bagPalette[seed % bagPalette.length];
  const bagMat = new THREE.MeshLambertMaterial({ color: bagColor });
  const bagTrimMat = new THREE.MeshLambertMaterial({ color: '#d97706' });
  const bagBodyGeo = new THREE.BoxGeometry(0.115, 0.175, 0.255, 1, 2, 2);
  const bPos = bagBodyGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    let x = bPos.getX(i);
    const y = bPos.getY(i);
    if (y > 0) x *= 0.72;
    bPos.setX(i, x);
  }
  bagBodyGeo.computeVertexNormals();
  const bagBody = new THREE.Mesh(bagBodyGeo, bagMat);
  bagBody.position.set(0, -0.155, 0);
  handbagGroup.add(bagBody);
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.024, 0.036), bagTrimMat);
  clasp.position.set(0, -0.105, 0);
  handbagGroup.add(clasp);
  [-0.028, 0.028].forEach((sideX) => {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.0085, 5, 10, Math.PI), bagMat);
    strap.position.set(sideX, -0.072, 0);
    strap.rotation.y = Math.PI * 0.5;
    handbagGroup.add(strap);
  });
  handbagGroup.visible = false;
  rig.leftElbow.add(handbagGroup);

  // --- 3. SMOKING (cork filter + paper shaft + glowing cherry ember + tip anchor) ---
  const smokingGroup = new THREE.Group();
  smokingGroup.position.set(-0.008, -0.068, 0.044);
  smokingGroup.rotation.set(0.55, 0.08, -0.18);
  const filterMat = new THREE.MeshLambertMaterial({ color: '#d97706' });
  const paperMat = new THREE.MeshLambertMaterial({ color: '#f8fafc' });
  const cigEmberMat = new THREE.MeshLambertMaterial({
    color: '#fb923c',
    emissive: '#ef4444',
    emissiveIntensity: 0.75,
  });
  const filterMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.024, 6), filterMat);
  filterMesh.rotation.x = Math.PI * 0.5;
  filterMesh.position.z = -0.01;
  smokingGroup.add(filterMesh);
  const paperMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.056, 6), paperMat);
  paperMesh.rotation.x = Math.PI * 0.5;
  paperMesh.position.z = 0.03;
  smokingGroup.add(paperMesh);
  const emberMesh = new THREE.Mesh(new THREE.SphereGeometry(0.0056, 6, 5), cigEmberMat);
  emberMesh.position.z = 0.06;
  smokingGroup.add(emberMesh);
  const cigTipAnchor = new THREE.Object3D();
  cigTipAnchor.position.set(0, 0, 0.064);
  smokingGroup.add(cigTipAnchor);
  smokingGroup.visible = false;
  rig.rightHand.add(smokingGroup);

  // --- 4. DRINKING (branded soda can / iced coffee cup w/ lid & straw) ---
  const drinkingGroup = new THREE.Group();
  drinkingGroup.position.set(-0.01, -0.058, 0.036);
  drinkingGroup.rotation.set(0.24, 0, 0.08);
  const isCoffee = seed % 2 === 1;
  if (isCoffee) {
    const cupMat = new THREE.MeshLambertMaterial({ color: '#f1f5f9' });
    const sleeveMat = new THREE.MeshLambertMaterial({ color: '#92400e' });
    const lidMat = new THREE.MeshLambertMaterial({ color: '#1e293b' });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.028, 0.118, 10), cupMat);
    drinkingGroup.add(cup);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.0365, 0.032, 0.054, 10), sleeveMat);
    sleeve.position.y = -0.005;
    drinkingGroup.add(sleeve);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.016, 10), lidMat);
    lid.position.y = 0.062;
    drinkingGroup.add(lid);
    const straw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0035, 0.0035, 0.045, 5),
      new THREE.MeshLambertMaterial({ color: '#10b981' })
    );
    straw.position.set(0.012, 0.084, 0.008);
    straw.rotation.z = -0.18;
    drinkingGroup.add(straw);
  } else {
    const canColors = ['#dc2626', '#2563eb', '#16a34a', '#eab308'];
    const canMat = new THREE.MeshLambertMaterial({ color: canColors[seed % canColors.length] });
    const rimMat = new THREE.MeshLambertMaterial({ color: '#cbd5e1' });
    const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.105, 10), canMat);
    drinkingGroup.add(canBody);
    const topRim = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.033, 0.01, 10), rimMat);
    topRim.position.y = 0.055;
    drinkingGroup.add(topRim);
    const botRim = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.029, 0.008, 10), rimMat);
    botRim.position.y = -0.053;
    drinkingGroup.add(botRim);
  }
  drinkingGroup.visible = false;
  rig.rightHand.add(drinkingGroup);

  // --- 5. EATING (Cluckin'-Bell-style layered street burger) ---
  const eatingGroup = new THREE.Group();
  eatingGroup.position.set(-0.01, -0.054, 0.044);
  eatingGroup.rotation.set(0.45, 0, 0.06);
  const bunMat = new THREE.MeshLambertMaterial({ color: '#d97706' });
  const pattyMat = new THREE.MeshLambertMaterial({ color: '#451a03' });
  const lettuceMat = new THREE.MeshLambertMaterial({ color: '#22c55e' });
  const cheeseMat = new THREE.MeshLambertMaterial({ color: '#facc15' });
  const bottomBun = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.02, 10), bunMat);
  bottomBun.position.y = -0.02;
  eatingGroup.add(bottomBun);
  const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.018, 10), pattyMat);
  patty.position.y = -0.002;
  eatingGroup.add(patty);
  const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.006, 0.072), cheeseMat);
  cheese.position.y = 0.008;
  cheese.rotation.y = 0.4;
  eatingGroup.add(cheese);
  const lettuce = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.048, 0.008, 8), lettuceMat);
  lettuce.position.y = 0.014;
  eatingGroup.add(lettuce);
  const topBun = new THREE.Mesh(
    new THREE.SphereGeometry(0.046, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
    bunMat
  );
  topBun.position.y = 0.016;
  eatingGroup.add(topBun);
  eatingGroup.visible = false;
  rig.rightHand.add(eatingGroup);

  const setActiveProp = (activity: NpcAmbientActivity | 'none', visible = true) => {
    const show = visible && activity !== 'none';
    phoneGroup.visible = show && activity === 'phone';
    handbagGroup.visible = show && activity === 'handbag';
    smokingGroup.visible = show && activity === 'smoking';
    drinkingGroup.visible = show && activity === 'drinking';
    eatingGroup.visible = show && activity === 'eating';
  };

  const setGlowIntensity = (activity: NpcAmbientActivity | 'none', glow01: number) => {
    if (activity === 'smoking') {
      cigEmberMat.emissiveIntensity = 0.4 + glow01 * 1.4;
    } else if (activity === 'phone') {
      phoneScreenMat.emissiveIntensity = 0.45 + glow01 * 0.75;
    }
  };

  return {
    phoneGroup,
    phoneScreenMat,
    handbagGroup,
    smokingGroup,
    cigEmberMat,
    cigTipAnchor,
    drinkingGroup,
    eatingGroup,
    setActiveProp,
    setGlowIntensity,
  };
}

/**
 * Builds a gruesome PS2-style flesh & bone stump cap for a severed neck, shoulder, or thigh.
 */
export function buildSeverStumpCap(
  THREE: typeof ThreeTypes,
  radius: number,
  facingUp = false
): ThreeTypes.Group {
  const g = new THREE.Group();
  const fleshMat = new THREE.MeshLambertMaterial({ color: '#7f1d1d' });
  const wetMeatMat = new THREE.MeshLambertMaterial({ color: '#991b1b' });
  const boneMat = new THREE.MeshLambertMaterial({ color: '#f1f5f9' });

  const dir = facingUp ? 1 : -1;
  const meat = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.96, radius * 1.04, 0.036, 9),
    fleshMat
  );
  meat.position.y = dir * 0.01;
  g.add(meat);

  const innerRing = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.68, radius * 0.74, 0.042, 8),
    wetMeatMat
  );
  innerRing.position.y = dir * 0.014;
  g.add(innerRing);

  const bone = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.28, radius * 0.32, 0.068, 7),
    boneMat
  );
  bone.position.y = dir * 0.028;
  bone.rotation.z = 0.08;
  g.add(bone);

  return g;
}

/**
 * Builds a physics-tumbled severed head, arm, or leg chunk matching the victim NPC's
 * skin/clothing/hair palette so dismemberment looks authentic in gameplay.
 */
export function buildDetachedLimbChunk(
  THREE: typeof ThreeTypes,
  part: 'head' | 'left_arm' | 'right_arm' | 'left_leg' | 'right_leg',
  appearance: NpcGoreAppearance
): ThreeTypes.Group {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshLambertMaterial({ color: appearance.skinColor });
  const hairMat = new THREE.MeshLambertMaterial({ color: appearance.hairColor });
  const shirtMat = new THREE.MeshLambertMaterial({ color: appearance.shirtColor });
  const pantsMat = new THREE.MeshLambertMaterial({ color: appearance.pantsColor });
  const shoeMat = new THREE.MeshLambertMaterial({ color: appearance.shoeColor });

  if (part === 'head') {
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.08, 8), skinMat);
    neck.position.y = -0.07;
    g.add(neck);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.122, 10, 8), skinMat);
    skull.scale.set(0.88, 1.14, 0.98);
    skull.position.y = 0.045;
    g.add(skull);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.128, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    hair.scale.set(0.9, 1.12, 1.01);
    hair.position.set(0, 0.052, -0.004);
    g.add(hair);

    const stump = buildSeverStumpCap(THREE, 0.062, false);
    stump.position.y = -0.105;
    g.add(stump);
    return g;
  }

  if (part === 'left_arm' || part === 'right_arm') {
    const s = appearance.isFemale ? 0.85 : 1;
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.064 * s, 0.052 * s, 0.19, 8), shirtMat);
    upper.position.y = 0.1;
    g.add(upper);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.048 * s, 0.036 * s, 0.21, 8), skinMat);
    forearm.position.y = -0.095;
    g.add(forearm);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.04 * s, 0.085, 0.07 * s), skinMat);
    hand.position.y = -0.235;
    g.add(hand);

    const stump = buildSeverStumpCap(THREE, 0.058 * s, true);
    stump.position.y = 0.195;
    g.add(stump);
    return g;
  }

  // left_leg or right_leg
  const s = appearance.isFemale ? 0.88 : 1;
  const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.094 * s, 0.08 * s, 0.27, 8), pantsMat);
  thigh.position.y = 0.21;
  g.add(thigh);

  const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.078 * s, 0.068 * s, 0.34, 8), pantsMat);
  shin.position.y = -0.09;
  g.add(shin);

  const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.098 * s, 0.085, 0.225), shoeMat);
  shoe.position.set(0, -0.295, 0.044);
  g.add(shoe);

  const stump = buildSeverStumpCap(THREE, 0.088 * s, true);
  stump.position.y = 0.345;
  g.add(stump);
  return g;
}
