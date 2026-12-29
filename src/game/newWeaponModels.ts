/**
 * Detailed PS2-era low-poly 3D procedural weapon model builders for:
 *   - Combat Bowie Knife (`buildKnifeMesh`)
 *   - Colt Python .357 Magnum Revolver (`buildRevolverMesh`)
 *   - Remington 700 / M40 Bolt-Action Sniper Rifle (`buildSniperRifleMesh`)
 *   - RPG-7 Rocket Launcher + PG-7V Warhead (`buildRpgMesh` & `buildRpgRocketProjectileMesh`)
 *
 * Matches the exact visual art style of `CitySandbox.jsx`:
 *   - 128×128 pixelated canvas textures finalized with `finalizePS2Texture`
 *   - `MeshLambertMaterial` / `MeshPhongMaterial` with crisp specular edges
 *   - Extruded beveled shapes, faceted low-poly cylinders, dark bore cavities
 *   - Articulated moving parts (rotating fluted cylinder, swing-out crane, exposed hammer,
 *     bolt lift/pull handle, removable PG-7V warhead, glowing muzzle flashes & slash ribbon).
 */

import * as THREE from 'three';
import {
  SNIPER_RIGHT_SOCKET_LOCAL,
  SNIPER_LEFT_SOCKET_LOCAL,
  SNIPER_BOLT_BASE_Z,
  RPG_RIGHT_SOCKET_LOCAL,
  RPG_LEFT_SOCKET_LOCAL,
  RPG_WARHEAD_SEATED_Z,
} from './newWeaponAnim';

type FinalizeTexFn = (canvas: HTMLCanvasElement) => THREE.CanvasTexture;

function makeWoodTex(finalizeTex: FinalizeTexFn, base: string, grainDark: string, grainLight: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 3) {
    const wave = Math.sin(y * 0.14) * 5;
    ctx.fillStyle = y % 6 === 0 ? grainDark : grainLight;
    ctx.fillRect(0, y, 128, 1.8);
    ctx.strokeStyle = grainDark;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(64, y + wave * 0.4, 128, y);
    ctx.stroke();
  }
  return finalizeTex(canvas);
}

function makeCheckeredGripTex(finalizeTex: FinalizeTexFn, base: string, lineColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 1.6;
  for (let i = -128; i < 256; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + 128, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
  }
  return finalizeTex(canvas);
}

function makeBrushedMetalTex(finalizeTex: FinalizeTexFn, base: string, hi: string, lo: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    ctx.fillStyle = (y * 13) % 5 < 2 ? hi : lo;
    ctx.fillRect(0, y, 128, 1);
  }
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = i % 2 === 0 ? hi : lo;
    ctx.fillRect((i * 37) % 128, (i * 71) % 128, 2, 1);
  }
  return finalizeTex(canvas);
}

function makeOliveMetalTex(finalizeTex: FinalizeTexFn): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4c573c';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 580; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(215,220,170,0.06)' : 'rgba(18,22,12,0.12)';
    ctx.fillRect((i * 53) % 128, (i * 29) % 128, 3, 2);
  }
  // Subtle PS2 stencil bands & wear scratches
  ctx.fillStyle = '#363f2a';
  ctx.fillRect(0, 26, 128, 6);
  ctx.fillRect(0, 96, 128, 6);
  ctx.fillStyle = 'rgba(220, 198, 92, 0.35)';
  ctx.fillRect(10, 56, 36, 4);
  return finalizeTex(canvas);
}

function createFlashBurst(radius: number, length: number, outerHex: string, coreHex: string): THREE.Group {
  const flashMesh = new THREE.Group();
  const outerMat = new THREE.MeshBasicMaterial({
    color: outerHex,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: coreHex,
    transparent: true,
    opacity: 0.98,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let p = 0; p < 4; p++) {
    const petal = new THREE.Mesh(new THREE.PlaneGeometry(radius * 1.4, length), outerMat);
    petal.position.z = length * 0.45;
    petal.rotation.x = Math.PI / 2;
    petal.rotation.y = (p * Math.PI) / 4;
    flashMesh.add(petal);
  }
  const starA = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.1, radius * 1.7), outerMat);
  starA.position.z = 0.03;
  const starB = new THREE.Mesh(new THREE.PlaneGeometry(radius * 1.9, radius * 1.5), outerMat);
  starB.position.z = 0.03;
  starB.rotation.z = Math.PI / 4;
  const core = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.55, 8, 6), coreMat);
  core.position.z = 0.04;
  flashMesh.add(starA, starB, core);
  flashMesh.visible = false;
  return flashMesh;
}

// ============================================================================
// 1. COMBAT BOWIE KNIFE (`knife`)
// ============================================================================
export function buildKnifeMesh(finalizeTex: FinalizeTexFn) {
  const root = new THREE.Group();

  const gripTex = makeCheckeredGripTex(finalizeTex, '#47301e', '#24140a');
  const bladeTex = makeBrushedMetalTex(finalizeTex, '#c8d2dc', 'rgba(255,255,255,0.22)', 'rgba(55,65,78,0.12)');

  const gripMat = new THREE.MeshLambertMaterial({ color: '#5c3c24', map: gripTex });
  const guardMat = new THREE.MeshPhongMaterial({ color: '#b5924a', specular: '#f5dc99', shininess: 55 });
  const bladeMat = new THREE.MeshPhongMaterial({
    color: '#d4dce6',
    map: bladeTex,
    specular: '#ffffff',
    shininess: 92,
    side: THREE.DoubleSide,
  });
  const spineMat = new THREE.MeshPhongMaterial({ color: '#45505e', specular: '#94a3b8', shininess: 40 });
  const rubberRingMat = new THREE.MeshLambertMaterial({ color: '#1b1d22' });

  // Pommel cap with lanyard hole boss
  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.022, 10), guardMat);
  pommel.rotation.x = Math.PI / 2;
  pommel.position.set(0, 0, -0.09);
  root.add(pommel);

  // Stacked leather / checkered handle with tactical ridges
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.118, 10), gripMat);
  handle.rotation.x = Math.PI / 2;
  handle.scale.set(0.82, 1, 1.18);
  handle.position.set(0, 0, -0.022);
  root.add(handle);

  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0135, 0.0022, 6, 10), rubberRingMat);
    ring.position.set(0, 0, -0.056 + i * 0.024);
    root.add(ring);
  }

  // Double brass crossguard (classic USMC / GTA Vice City combat knife silhouette)
  const crossguard = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.072, 0.014), guardMat);
  crossguard.position.set(0, 0.002, 0.044);
  root.add(crossguard);
  const guardTopFin = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.018, 0.018), guardMat);
  guardTopFin.position.set(0, 0.036, 0.048);
  guardTopFin.rotation.x = 0.25;
  root.add(guardTopFin);

  // Extruded clip-point Bowie blade
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.017); // ricasso bottom
  bladeShape.lineTo(0.185, -0.016); // belly start
  bladeShape.quadraticCurveTo(0.245, -0.012, 0.285, 0.007); // razor tip!
  bladeShape.lineTo(0.215, 0.022); // iconic clip point notch
  bladeShape.lineTo(0, 0.021); // spine
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.0045,
    bevelEnabled: true,
    bevelThickness: 0.0018,
    bevelSize: 0.0012,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0, -0.00225);
  bladeGeo.rotateY(-Math.PI / 2); // blade extends along +Z
  bladeGeo.computeVertexNormals();
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.set(0, 0, 0.05);
  root.add(blade);

  // Blood fuller groove & dark serrated spine notches
  const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.006, 0.14), spineMat);
  fuller.position.set(0, 0.007, 0.145);
  root.add(fuller);
  for (let s = 0; s < 5; s++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.0075, 0.004, 0.008), spineMat);
    tooth.position.set(0, 0.021, 0.072 + s * 0.014);
    root.add(tooth);
  }

  // Silver glint blade edge highlight strip
  const edgeStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.0018, 0.003, 0.205),
    new THREE.MeshBasicMaterial({ color: '#f1f5f9' })
  );
  edgeStrip.position.set(0, -0.016, 0.155);
  root.add(edgeStrip);

  // Dynamic metallic slash trail ribbon (hidden until swung)
  const swingRibbonMat = new THREE.MeshBasicMaterial({
    color: '#e2e8f0',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const swingRibbon = new THREE.Mesh(new THREE.RingGeometry(0.09, 0.34, 16, 1, -0.9, 1.8), swingRibbonMat);
  swingRibbon.rotation.y = Math.PI / 2;
  swingRibbon.position.set(0, 0, 0.14);
  swingRibbon.visible = false;
  root.add(swingRibbon);

  return { root, swingRibbon, swingRibbonMat };
}

// ============================================================================
// 2. COLT PYTHON .357 REVOLVER (`revolver`)
// ============================================================================
export function buildRevolverMesh(finalizeTex: FinalizeTexFn) {
  const root = new THREE.Group();

  const chromeTex = makeBrushedMetalTex(finalizeTex, '#c4cdd6', 'rgba(255,255,255,0.22)', 'rgba(65,75,88,0.12)');
  const walnutTex = makeCheckeredGripTex(finalizeTex, '#6b3819', '#2b1205');

  const chromeMat = new THREE.MeshPhongMaterial({
    color: '#d4dce4',
    map: chromeTex,
    specular: '#ffffff',
    shininess: 96,
    side: THREE.DoubleSide,
  });
  const darkChromeMat = new THREE.MeshPhongMaterial({
    color: '#6b7280',
    specular: '#cbd5e1',
    shininess: 68,
  });
  const walnutMat = new THREE.MeshLambertMaterial({ color: '#7a411d', map: walnutTex });
  const brassMat = new THREE.MeshPhongMaterial({ color: '#eab308', specular: '#fef08a', shininess: 70 });
  const darkBoreMat = new THREE.MeshBasicMaterial({ color: '#07090d' });
  const redRampMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });

  // Classic curved checkered walnut grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.108, 0.044), walnutMat);
  grip.position.set(0, -0.046, -0.048);
  grip.rotation.x = -0.36;
  root.add(grip);

  // Brass Colt medallion emblems on both sides
  [-0.0155, 0.0155].forEach((mx) => {
    const med = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.002, 8), brassMat);
    med.rotation.z = Math.PI / 2;
    med.position.set(mx, -0.035, -0.044);
    root.add(med);
  });

  // Backstrap & butt cap
  const backstrap = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.105, 0.012), chromeMat);
  backstrap.position.set(0, -0.043, -0.068);
  backstrap.rotation.x = -0.36;
  root.add(backstrap);

  // Frame window surrounding the cylinder
  const frameRear = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.056, 0.042), chromeMat);
  frameRear.position.set(0, 0.022, -0.016);
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.012, 0.088), chromeMat);
  frameTop.position.set(0, 0.05, 0.026);
  const frameBottom = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.012, 0.088), chromeMat);
  frameBottom.position.set(0, -0.008, 0.026);
  const frameFront = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.062, 0.018), chromeMat);
  frameFront.position.set(0, 0.022, 0.068);
  root.add(frameRear, frameTop, frameBottom, frameFront);

  // Trigger guard & articulated trigger
  const guardBottom = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.005, 0.046), chromeMat);
  guardBottom.position.set(0, -0.038, 0.008);
  const guardFront = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.032, 0.005), chromeMat);
  guardFront.position.set(0, -0.022, 0.03);
  const triggerPivot = new THREE.Group();
  triggerPivot.position.set(0, -0.008, 0.006);
  const trigBlade = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.02, 0.006), darkChromeMat);
  trigBlade.position.set(0, -0.01, 0.004);
  trigBlade.rotation.x = -0.22;
  triggerPivot.add(trigBlade);
  root.add(guardBottom, guardFront, triggerPivot);

  // Exposed articulated hammer
  const hammerPivot = new THREE.Group();
  hammerPivot.position.set(0, 0.032, -0.038);
  const hammerBody = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.028, 0.016), darkChromeMat);
  hammerBody.position.set(0, 0.01, -0.008);
  const hammerSpur = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.007, 0.02), darkChromeMat);
  hammerSpur.position.set(0, 0.022, -0.019);
  hammerSpur.rotation.x = -0.35;
  hammerPivot.add(hammerBody, hammerSpur);
  root.add(hammerPivot);

  // Rear adjustable notch sight
  const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.01, 0.02), darkChromeMat);
  rearSight.position.set(0, 0.058, -0.012);
  root.add(rearSight);

  // SWING-OUT CRANE PIVOT + ROTATING FLUTED 6-ROUND CYLINDER!
  const cranePivot = new THREE.Group();
  cranePivot.position.set(0.018, 0.006, 0.034); // hinges out to character left (+X)
  root.add(cranePivot);

  const craneArm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.016, 0.018), darkChromeMat);
  craneArm.position.set(-0.009, 0.002, 0.026);
  cranePivot.add(craneArm);

  const cylinderPivot = new THREE.Group();
  cylinderPivot.position.set(-0.018, 0.016, -0.002);
  cranePivot.add(cylinderPivot);

  const cylBody = new THREE.Mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.054, 12), chromeMat);
  cylBody.rotation.x = Math.PI / 2;
  cylinderPivot.add(cylBody);

  // 6 flutes + 6 visible brass .357 cartridge rims + bullet tips
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const flute = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.0048, 0.038, 6), darkChromeMat);
    flute.rotation.x = Math.PI / 2;
    flute.position.set(Math.sin(a + Math.PI / 6) * 0.0205, Math.cos(a + Math.PI / 6) * 0.0205, 0.003);
    cylinderPivot.add(flute);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.004, 8), brassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(Math.sin(a) * 0.0125, Math.cos(a) * 0.0125, -0.028);
    cylinderPivot.add(rim);

    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.0044, 0.0044, 0.005, 6), darkBoreMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(Math.sin(a) * 0.0125, Math.cos(a) * 0.0125, 0.0265);
    cylinderPivot.add(nose);
  }

  // Speedloader prop (appears beside swung-out cylinder during reload!)
  const speedloader = new THREE.Group();
  const slKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.022, 10), darkChromeMat);
  slKnob.rotation.x = Math.PI / 2;
  slKnob.position.z = -0.016;
  speedloader.add(slKnob);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const round = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.028, 6), brassMat);
    round.rotation.x = Math.PI / 2;
    round.position.set(Math.sin(a) * 0.0125, Math.cos(a) * 0.0125, 0.006);
    speedloader.add(round);
  }
  speedloader.visible = false;
  cranePivot.add(speedloader);

  // Cylinder & crane IK sockets for 3rd-person speedloader/ejector hand contact
  const ejectorRodSocket = new THREE.Object3D();
  ejectorRodSocket.position.set(-0.018, 0.008, 0.072);
  const cylinderSideSocket = new THREE.Object3D();
  cylinderSideSocket.position.set(-0.024, 0.018, 0.004);
  const cylinderRearSocket = new THREE.Object3D();
  cylinderRearSocket.position.set(0, 0, -0.044);
  cranePivot.add(ejectorRodSocket, cylinderSideSocket);
  cylinderPivot.add(cylinderRearSocket);

  // Iconic long 6-inch Colt Python barrel with FULL UNDERLUG + VENTILATED TOP RIB
  const barrelLen = 0.215;
  const barrelCenterZ = 0.076 + barrelLen * 0.5;
  const mainBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0118, 0.0125, barrelLen, 10), chromeMat);
  mainBarrel.rotation.x = Math.PI / 2;
  mainBarrel.position.set(0, 0.036, barrelCenterZ);
  root.add(mainBarrel);

  // Full-length underlug housing ejector rod
  const underlug = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.02, barrelLen - 0.006), chromeMat);
  underlug.position.set(0, 0.019, barrelCenterZ - 0.003);
  const ejectorRod = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, barrelLen * 0.65, 8), darkChromeMat);
  ejectorRod.rotation.x = Math.PI / 2;
  ejectorRod.position.set(0, 0.012, 0.13);
  root.add(underlug, ejectorRod);

  // Ventilated top rib (3 pillars + top rail)
  const ribRail = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.0045, barrelLen - 0.01), chromeMat);
  ribRail.position.set(0, 0.052, barrelCenterZ - 0.003);
  root.add(ribRail);
  for (let v = 0; v < 3; v++) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.01, 0.016), chromeMat);
    pillar.position.set(0, 0.047, 0.105 + v * 0.068);
    root.add(pillar);
  }

  // Red-ramp front sight blade & deep dark bore muzzle crown
  const frontBlade = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.014, 0.02), chromeMat);
  frontBlade.position.set(0, 0.059, 0.272);
  const redInsert = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.009, 0.004), redRampMat);
  redInsert.position.set(0, 0.06, 0.262);
  const muzzleBore = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.008, 8), darkBoreMat);
  muzzleBore.rotation.x = Math.PI / 2;
  muzzleBore.position.set(0, 0.036, 0.289);
  root.add(frontBlade, redInsert, muzzleBore);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.036, 0.296);
  const ejectionPortPoint = new THREE.Object3D();
  ejectionPortPoint.position.set(0.038, 0.022, 0.024);
  root.add(muzzlePoint, ejectionPortPoint);

  // Big bright .357 magnum flash!
  const flashMesh = createFlashBurst(0.11, 0.28, '#ffae33', '#fffbeb');
  flashMesh.position.copy(muzzlePoint.position);
  root.add(flashMesh);

  const flashLight = new THREE.PointLight(0xffb84d, 0, 9.5, 1.7);
  flashLight.position.set(0, 0.04, 0.36);
  root.add(flashLight);

  return {
    root,
    cranePivot,
    cylinderPivot,
    hammerPivot,
    triggerPivot,
    speedloader,
    ejectorRodSocket,
    cylinderSideSocket,
    cylinderRearSocket,
    muzzlePoint,
    ejectionPortPoint,
    flashMesh,
    flashLight,
  };
}

export function buildRevolverSpeedloaderMesh() {
  const darkChromeMat = new THREE.MeshPhongMaterial({
    color: '#475569',
    specular: '#cbd5e1',
    shininess: 72,
  });
  const brassMat = new THREE.MeshPhongMaterial({
    color: '#eab308',
    specular: '#fef08a',
    shininess: 78,
  });
  const copperMat = new THREE.MeshPhongMaterial({
    color: '#b45309',
    specular: '#fde68a',
    shininess: 65,
  });
  const speedloader = new THREE.Group();
  const slKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.024, 10), darkChromeMat);
  slKnob.rotation.x = Math.PI / 2;
  slKnob.position.z = -0.017;
  speedloader.add(slKnob);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const round = new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.0046, 0.026, 6), brassMat);
    round.rotation.x = Math.PI / 2;
    round.position.set(Math.sin(a) * 0.0125, Math.cos(a) * 0.0125, 0.004);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0044, 0.009, 6), copperMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0, 0.017);
    round.add(tip);
    speedloader.add(round);
  }
  return speedloader;
}

// ============================================================================
// 3. REMINGTON 700 / M40 BOLT-ACTION SNIPER RIFLE (`sniper`)
// ============================================================================
export function buildSniperRifleMesh(finalizeTex: FinalizeTexFn) {
  const root = new THREE.Group();

  const woodTex = makeWoodTex(finalizeTex, '#6f4222', 'rgba(34,15,6,0.38)', 'rgba(182,118,62,0.22)');
  const bluedTex = makeBrushedMetalTex(finalizeTex, '#242933', 'rgba(255,255,255,0.08)', 'rgba(5,7,11,0.18)');

  const stockMat = new THREE.MeshLambertMaterial({ color: '#7b4925', map: woodTex, side: THREE.DoubleSide });
  const barrelMat = new THREE.MeshPhongMaterial({ color: '#272d38', map: bluedTex, specular: '#718096', shininess: 48 });
  const scopeMat = new THREE.MeshPhongMaterial({ color: '#1b2028', specular: '#64748b', shininess: 56 });
  const boltChromeMat = new THREE.MeshPhongMaterial({ color: '#c4cdd6', specular: '#ffffff', shininess: 88 });
  const lensMat = new THREE.MeshPhongMaterial({ color: '#2a6f97', emissive: '#0c2d48', emissiveIntensity: 0.45, specular: '#e0f2fe', shininess: 110 });
  const rubberMat = new THREE.MeshLambertMaterial({ color: '#14171c' });
  const darkBoreMat = new THREE.MeshBasicMaterial({ color: '#050608' });

  // Sculpted Monte Carlo walnut rifle stock (cheek riser + pistol curve + long forend)
  const stockShape = new THREE.Shape();
  stockShape.moveTo(-0.36, -0.095); // butt bottom
  stockShape.lineTo(-0.36, 0.012);  // butt top
  stockShape.lineTo(-0.22, 0.032);  // raised Monte Carlo cheek pad
  stockShape.lineTo(-0.11, 0.012);  // wrist drop
  stockShape.lineTo(0.02, -0.02);   // palm swell
  stockShape.lineTo(0.06, -0.012);  // receiver bottom
  stockShape.lineTo(0.46, -0.008);  // long slender forend tip
  stockShape.lineTo(0.46, 0.026);   // barrel channel top
  stockShape.lineTo(0.02, 0.028);   // action bed
  stockShape.lineTo(-0.08, -0.038); // underside grip arc
  stockShape.lineTo(-0.16, -0.062);
  stockShape.lineTo(-0.36, -0.095);
  const stockGeo = new THREE.ExtrudeGeometry(stockShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.0045,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  stockGeo.translate(0, 0, -0.018);
  stockGeo.rotateY(-Math.PI / 2); // +Z forward!
  stockGeo.computeVertexNormals();
  root.add(new THREE.Mesh(stockGeo, stockMat));

  // Rubber recoil buttpad
  const buttpad = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.112, 0.018), rubberMat);
  buttpad.position.set(0, -0.042, -0.368);
  root.add(buttpad);

  // Trigger guard & articulated trigger
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.006, 0.056), barrelMat);
  guard.position.set(0, -0.038, 0.045);
  const triggerPivot = new THREE.Group();
  triggerPivot.position.set(0, -0.01, 0.042);
  const trig = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.022, 0.006), boltChromeMat);
  trig.position.set(0, -0.011, 0);
  trig.rotation.x = -0.22;
  triggerPivot.add(trig);
  root.add(guard, triggerPivot);

  // Detachable bottom box magazine (drops slightly on reload)
  const magPivot = new THREE.Group();
  magPivot.position.set(0, -0.012, 0.125);
  const magBox = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.042, 0.072), barrelMat);
  magBox.position.set(0, -0.018, 0);
  magPivot.add(magBox);
  root.add(magPivot);

  // Cylindrical Remington 700 receiver ring + open ejection port
  const receiver = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0185, 0.215, 10), barrelMat);
  receiver.rotation.x = Math.PI / 2;
  receiver.position.set(0, 0.038, 0.115);
  root.add(receiver);

  const ejPort = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.068), darkBoreMat);
  ejPort.position.set(-0.015, 0.044, 0.13);
  root.add(ejPort);

  // ARTICULATED BOLT ASSEMBLY (lifts up, slides rearward, locks down!)
  const boltSlideGroup = new THREE.Group();
  boltSlideGroup.position.set(0, 0.038, SNIPER_BOLT_BASE_Z);
  root.add(boltSlideGroup);

  const boltRotatePivot = new THREE.Group();
  boltSlideGroup.add(boltRotatePivot);
  const boltBody = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.135, 8), boltChromeMat);
  boltBody.rotation.x = Math.PI / 2;
  boltRotatePivot.add(boltBody);
  const boltHandleStem = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.007, 0.009), boltChromeMat);
  boltHandleStem.position.set(-0.02, -0.004, -0.022);
  boltHandleStem.rotation.z = 0.28;
  const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 8, 6), boltChromeMat);
  boltKnob.position.set(-0.038, -0.012, -0.022);
  const boltKnobSocket = new THREE.Object3D();
  boltKnobSocket.position.set(-0.042, -0.012, -0.022);
  boltRotatePivot.add(boltHandleStem, boltKnob, boltKnobSocket);

  // Long heavy free-floating tapered barrel + muzzle crown
  const barrelLen = 0.64;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0098, 0.0145, barrelLen, 10), barrelMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.038, 0.21 + barrelLen * 0.5);
  root.add(barrel);

  const muzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.013, 0.045, 10), barrelMat);
  muzzleBrake.rotation.x = Math.PI / 2;
  muzzleBrake.position.set(0, 0.038, 0.862);
  const muzzleBore = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.008, 8), darkBoreMat);
  muzzleBore.rotation.x = Math.PI / 2;
  muzzleBore.position.set(0, 0.038, 0.885);
  root.add(muzzleBrake, muzzleBore);

  // Picatinny rail + dual scope rings + LARGE TELESCOPIC OPTICAL SCOPE!
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.008, 0.195), scopeMat);
  rail.position.set(0, 0.058, 0.125);
  root.add(rail);
  [0.068, 0.184].forEach((rz) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.016, 10), scopeMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.082, rz);
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.016), scopeMat);
    mount.position.set(0, 0.066, rz);
    root.add(ring, mount);
  });

  const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.22, 10), scopeMat);
  scopeTube.rotation.x = Math.PI / 2;
  scopeTube.position.set(0, 0.082, 0.125);
  const scopeEyepiece = new THREE.Mesh(new THREE.CylinderGeometry(0.0225, 0.017, 0.065, 12), scopeMat);
  scopeEyepiece.rotation.x = Math.PI / 2;
  scopeEyepiece.position.set(0, 0.082, -0.006);
  const scopeObjective = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.0175, 0.095, 12), scopeMat);
  scopeObjective.rotation.x = Math.PI / 2;
  scopeObjective.position.set(0, 0.082, 0.27);
  const frontLens = new THREE.Mesh(new THREE.CircleGeometry(0.024, 12), lensMat);
  frontLens.position.set(0, 0.082, 0.318);
  const rearLens = new THREE.Mesh(new THREE.CircleGeometry(0.019, 12), lensMat);
  rearLens.rotation.y = Math.PI;
  rearLens.position.set(0, 0.082, -0.039);
  const turretTop = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.018, 8), scopeMat);
  turretTop.position.set(0, 0.102, 0.126);
  const turretSide = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.018, 8), scopeMat);
  turretSide.rotation.z = Math.PI / 2;
  turretSide.position.set(-0.02, 0.082, 0.126);
  root.add(scopeTube, scopeEyepiece, scopeObjective, frontLens, rearLens, turretTop, turretSide);

  // Sockets for exact 2-hand grip IK + magazine swap
  const rightWristSocket = new THREE.Object3D();
  rightWristSocket.position.set(SNIPER_RIGHT_SOCKET_LOCAL[0], SNIPER_RIGHT_SOCKET_LOCAL[1], SNIPER_RIGHT_SOCKET_LOCAL[2]);
  const leftHandguardSocket = new THREE.Object3D();
  leftHandguardSocket.position.set(SNIPER_LEFT_SOCKET_LOCAL[0], SNIPER_LEFT_SOCKET_LOCAL[1], SNIPER_LEFT_SOCKET_LOCAL[2]);
  const magWellSocket = new THREE.Object3D();
  magWellSocket.position.set(0, -0.035, 0.125);
  const ejectionPortPoint = new THREE.Object3D();
  ejectionPortPoint.position.set(-0.028, 0.048, 0.13);
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.038, 0.896);
  root.add(rightWristSocket, leftHandguardSocket, magWellSocket, ejectionPortPoint, muzzlePoint);

  const flashMesh = createFlashBurst(0.11, 0.34, '#ffab36', '#fffbeb');
  flashMesh.position.copy(muzzlePoint.position);
  root.add(flashMesh);

  const flashLight = new THREE.PointLight(0xffb84d, 0, 10, 1.6);
  flashLight.position.set(0, 0.04, 0.96);
  root.add(flashLight);

  return {
    root,
    boltSlideGroup,
    boltRotatePivot,
    boltKnobSocket,
    magPivot,
    magWellSocket,
    triggerPivot,
    rightWristSocket,
    leftHandguardSocket,
    ejectionPortPoint,
    muzzlePoint,
    flashMesh,
    flashLight,
  };
}

// ============================================================================
// 4. RPG-7 ROCKET LAUNCHER + PG-7V WARHEAD (`rpg`)
// ============================================================================
function buildPg7WarheadSubmesh(oliveMat: THREE.Material, darkSteelMat: THREE.Material, brassMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  // Stabilizer tail shaft
  const tailShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.18, 10), darkSteelMat);
  tailShaft.rotation.x = Math.PI / 2;
  tailShaft.position.z = -0.05;
  // Conical rear warhead shoulder
  const backCone = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.021, 0.115, 12), oliveMat);
  backCone.rotation.x = Math.PI / 2;
  backCone.position.z = 0.07;
  // Fat olive-green HEAT belly band with yellow/brass stencil stripe
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.068, 12), oliveMat);
  body.rotation.x = Math.PI / 2;
  body.position.z = 0.16;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.0472, 0.0472, 0.014, 12), brassMat);
  stripe.rotation.x = Math.PI / 2;
  stripe.position.z = 0.17;
  // Ogive front nose cone tapering to steel piezo detonator cap
  const frontCone = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.046, 0.155, 12), oliveMat);
  frontCone.rotation.x = Math.PI / 2;
  frontCone.position.z = 0.27;
  const noseTip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.013, 0.048, 8), darkSteelMat);
  noseTip.rotation.x = Math.PI / 2;
  noseTip.position.z = 0.365;
  g.add(tailShaft, backCone, body, stripe, frontCone, noseTip);
  return g;
}

export function buildRpgMesh(finalizeTex: FinalizeTexFn) {
  const root = new THREE.Group();

  const oliveTex = makeOliveMetalTex(finalizeTex);
  const heatWoodTex = makeWoodTex(finalizeTex, '#8e5122', 'rgba(42,18,6,0.4)', 'rgba(210,136,68,0.22)');

  const steelMat = new THREE.MeshPhongMaterial({ color: '#4d5b48', map: oliveTex, specular: '#8c9982', shininess: 32 });
  const darkSteelMat = new THREE.MeshPhongMaterial({ color: '#2b3036', specular: '#738294', shininess: 36 });
  const woodHeatMat = new THREE.MeshLambertMaterial({ color: '#b86e30', map: heatWoodTex });
  const warheadMat = new THREE.MeshLambertMaterial({ color: '#5c783c' });
  const brassMat = new THREE.MeshPhongMaterial({ color: '#eab308', specular: '#fef08a', shininess: 60 });
  const lensMat = new THREE.MeshPhongMaterial({ color: '#38bdf8', emissive: '#0c4a6e', emissiveIntensity: 0.4, shininess: 100 });
  const darkBoreMat = new THREE.MeshBasicMaterial({ color: '#050608' });

  // Main tubular steel launcher body
  const rearTube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.38, 12), steelMat);
  rearTube.rotation.x = Math.PI / 2;
  rearTube.position.set(0, 0, -0.24);
  const frontTube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.46, 12), steelMat);
  frontTube.rotation.x = Math.PI / 2;
  frontTube.position.set(0, 0, 0.32);
  root.add(rearTube, frontTube);

  // Iconic ribbed wooden shoulder heat-shield wrap in center
  const heatShield = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.28, 12), woodHeatMat);
  heatShield.rotation.x = Math.PI / 2;
  heatShield.position.set(0, 0, 0.04);
  root.add(heatShield);
  for (let r = 0; r < 5; r++) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.0365, 0.0032, 6, 12), darkSteelMat);
    band.position.set(0, 0, -0.075 + r * 0.058);
    root.add(band);
  }

  // Flared rear venturi exhaust cone (backblast bell!)
  const venturiCone = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.064, 0.16, 12), darkSteelMat);
  venturiCone.rotation.x = Math.PI / 2;
  venturiCone.position.set(0, 0, -0.49);
  const venturiLip = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.006, 6, 12), darkSteelMat);
  venturiLip.position.set(0, 0, -0.568);
  const rearBore = new THREE.Mesh(new THREE.CircleGeometry(0.058, 10), darkBoreMat);
  rearBore.rotation.y = Math.PI;
  rearBore.position.set(0, 0, -0.564);
  root.add(venturiCone, venturiLip, rearBore);

  // Muzzle reinforcement ring & dark bore
  const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.0055, 6, 12), darkSteelMat);
  muzzleRing.position.set(0, 0, 0.545);
  const muzzleBore = new THREE.Mesh(new THREE.CircleGeometry(0.023, 10), darkBoreMat);
  muzzleBore.position.set(0, 0, 0.548);
  root.add(muzzleRing, muzzleBore);

  // Front trigger pistol grip + guard + auxiliary forward grip
  const gripF = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.108, 0.042), woodHeatMat);
  gripF.position.set(0, -0.072, 0.088);
  gripF.rotation.x = -0.22;
  const triggerPivot = new THREE.Group();
  triggerPivot.position.set(0, -0.032, 0.118);
  const trig = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.022, 0.007), brassMat);
  trig.position.set(0, -0.012, 0);
  triggerPivot.add(trig);
  const gripAux = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.095, 0.036), darkSteelMat);
  gripAux.position.set(0, -0.068, 0.278);
  gripAux.rotation.x = 0.08;
  root.add(gripF, triggerPivot, gripAux);

  // Iconic flip-up iron front ladder sight + side-mounted PGO-7 optical sight
  const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.068, 0.008), darkSteelMat);
  frontSight.position.set(0, 0.056, 0.44);
  const sightBracket = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.045, 0.048), darkSteelMat);
  sightBracket.position.set(0.032, 0.018, 0.13);
  const opticBody = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.125, 10), darkSteelMat);
  opticBody.rotation.x = Math.PI / 2;
  opticBody.position.set(0.052, 0.042, 0.13);
  const opticLens = new THREE.Mesh(new THREE.CircleGeometry(0.013, 10), lensMat);
  opticLens.position.set(0.052, 0.042, 0.194);
  root.add(frontSight, sightBracket, opticBody, opticLens);

  // Removable / animated PG-7V olive warhead sticking out the front muzzle!
  const warheadMesh = buildPg7WarheadSubmesh(warheadMat, darkSteelMat, brassMat);
  warheadMesh.position.set(0, 0, RPG_WARHEAD_SEATED_Z);
  const warheadGripSocket = new THREE.Object3D();
  warheadGripSocket.position.set(0.02, -0.022, 0.175);
  warheadMesh.add(warheadGripSocket);
  root.add(warheadMesh);

  const rightWristSocket = new THREE.Object3D();
  rightWristSocket.position.set(RPG_RIGHT_SOCKET_LOCAL[0], RPG_RIGHT_SOCKET_LOCAL[1], RPG_RIGHT_SOCKET_LOCAL[2]);
  const leftHandguardSocket = new THREE.Object3D();
  leftHandguardSocket.position.set(RPG_LEFT_SOCKET_LOCAL[0], RPG_LEFT_SOCKET_LOCAL[1], RPG_LEFT_SOCKET_LOCAL[2]);
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0, 0.64);
  const backblastPoint = new THREE.Object3D();
  backblastPoint.position.set(0, 0, -0.62);
  root.add(rightWristSocket, leftHandguardSocket, muzzlePoint, backblastPoint);

  const flashMesh = createFlashBurst(0.2, 0.52, '#ff7b1c', '#fff7cc');
  flashMesh.position.copy(muzzlePoint.position);
  root.add(flashMesh);

  const backblastFlash = createFlashBurst(0.26, 0.68, '#ff9838', '#ffe49c');
  backblastFlash.position.copy(backblastPoint.position);
  backblastFlash.rotation.y = Math.PI;
  root.add(backblastFlash);

  const flashLight = new THREE.PointLight(0xff8c2b, 0, 14, 1.5);
  flashLight.position.set(0, 0.05, 0.72);
  root.add(flashLight);

  return {
    root,
    warheadMesh,
    warheadGripSocket,
    triggerPivot,
    rightWristSocket,
    leftHandguardSocket,
    muzzlePoint,
    backblastPoint,
    flashMesh,
    backblastFlash,
    flashLight,
  };
}

/** Flying PG-7V rocket projectile with glowing orange-white exhaust flame cone! */
export function buildRpgRocketProjectileMesh() {
  const g = new THREE.Group();
  const oliveMat = new THREE.MeshLambertMaterial({ color: '#4d6136' });
  const darkSteelMat = new THREE.MeshPhongMaterial({ color: '#22262b', shininess: 35 });
  const brassMat = new THREE.MeshPhongMaterial({ color: '#eab308', shininess: 60 });
  const warhead = buildPg7WarheadSubmesh(oliveMat, darkSteelMat, brassMat);
  warhead.scale.setScalar(1.35);
  g.add(warhead);

  // Stabilizing tail fins deployed in flight
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.075, 0.085), darkSteelMat);
    fin.position.set(0, 0, -0.2);
    fin.rotation.z = (i * Math.PI) / 2;
    g.add(fin);
  }

  // Glowing additive exhaust jet cone trailing behind
  const jetMat = new THREE.MeshBasicMaterial({
    color: '#ff9d2e',
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const jetCone = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.42, 8), jetMat);
  jetCone.rotation.x = -Math.PI / 2;
  jetCone.position.set(0, 0, -0.44);
  const coreCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.036, 0.24, 6),
    new THREE.MeshBasicMaterial({ color: '#fffbeb', blending: THREE.AdditiveBlending, depthWrite: false })
  );
  coreCone.rotation.x = -Math.PI / 2;
  coreCone.position.set(0, 0, -0.34);
  g.add(jetCone, coreCone);
  g.userData.jetCone = jetCone;
  return g;
}
