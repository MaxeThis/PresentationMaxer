// The head of a wall-mounted dental X-ray set, for the X-ray slides: a moulded housing in a yoke, with its angle scale, and an open
// cylinder in front with the lead-lined bore and the collimator's slot down inside it. The front of the cylinder is at z = `near`
// and faces -z; the beam comes out along -z. Millimetres.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const BORE = 15.2; // the inside of the open cylinder

function picture(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

export function tubeHead(renderer, near) {
  const g = new THREE.Group(), pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), 0.03).texture; pm.dispose();
  const mat = (o) => new THREE.MeshPhysicalMaterial({ envMap: env, envMapIntensity: 0.55, ...o });
  // moulded plastic has a fine grain to it, which is most of what keeps it from looking drawn
  const grain = picture(256, 256, (c, w, h) => { const d = c.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 118 + Math.random() * 20; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); }); grain.colorSpace = THREE.NoColorSpace; grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(5, 5);
  const shell = mat({ color: 0xe6e7e4, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.35, bumpMap: grain, bumpScale: 0.35 }), grey = mat({ color: 0x9da3aa, roughness: 0.45, bumpMap: grain, bumpScale: 0.3 }), dark = mat({ color: 0x1c1f24, roughness: 0.55 }), steel = mat({ color: 0xb9bec4, roughness: 0.24, metalness: 0.95, envMapIntensity: 1 }), lead = mat({ color: 0x3b3f45, roughness: 0.62, metalness: 0.5, side: THREE.BackSide }), orange = mat({ color: 0xff8c28, roughness: 0.4, clearcoat: 0.4 });
  const put = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  // a shape turned about the beam: points are [radius, distance behind the front rim]
  const turned = (pts, m, n = 96) => { const geo = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), n); geo.rotateX(Math.PI / 2); return put(geo, m, 0, 0, near); };
  const arc = (r, z, a0, a1, k, n = 6) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [r + Math.cos(a) * k, z + Math.sin(a) * k]; });

  // the open cylinder: round its rim, along the outside, and down the bore
  const R = 18, rim = (R - BORE) / 2;
  turned([...arc(R - rim, rim, -Math.PI, 0, rim, 14), [R, 32], [R + 0.5, 33]], shell);
  turned([[BORE, rim], [BORE, 25]], lead); turned([[BORE + 0.02, 1.4], [BORE + 0.02, 2.4]], steel);                      // the lining, and the bright edge of it
  { const disc = put(new THREE.CircleGeometry(BORE, 64), mat({ color: 0x24272c, roughness: 0.55, metalness: 0.6 }), 0, 0, near + 24.6); disc.rotation.y = Math.PI; // the end of the bore, and the round window the beam comes through
    turned([[4.4, 24.5], [4.6, 23.9], [5.4, 23.9], [5.8, 24.5]], steel);
    const lit = put(new THREE.CircleGeometry(13, 48), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, map: picture(128, 128, (c) => { const q = c.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,226,176,1)'); q.addColorStop(0.24, 'rgba(255,190,110,.85)'); q.addColorStop(0.42, 'rgba(255,140,50,.28)'); q.addColorStop(1, 'rgba(255,120,30,0)'); c.fillStyle = q; c.fillRect(0, 0, 128, 128); }) }), 0, 0, near + 23.7); lit.rotation.y = Math.PI; lit.raycast = () => {}; }
  const lamp = new THREE.PointLight(0xffa850, 45, 24, 1.6); lamp.position.set(0, 0, near + 17); g.add(lamp);
  turned([[R, 10.6], [R + 0.28, 10.8], [R + 0.28, 12.2], [R, 12.4]], orange);                                               // a band round it, clear of the rim
  turned([[R, 31], [R + 1.6, 31.6], [R + 2.4, 33], [R + 2.4, 36.4], [R + 1.5, 37.4]], grey);                              // the collar it screws into
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, o = put(new THREE.BoxGeometry(0.75, 0.9, 3.4), grey, Math.cos(a) * (R + 2.5), Math.sin(a) * (R + 2.5), near + 34.7); o.rotation.z = a; }
  turned([[R + 1.5, 37], [R + 2.2, 38], [R + 2, 41], [R - 2, 45], [R - 5, 47]], shell);                                         // the housing's nose

  // the housing, in two halves with a seam
  const front = g.children.length, hz = near + 58, W = 54, H = 43, D = 38; put(new RoundedBoxGeometry(W, H, D, 12, 15), shell, 0, 0, hz); 
  { const a = W / 2 + 0.12, b = H / 2 + 0.12, r = 15, q = new THREE.Shape(); q.moveTo(-a + r, -b); q.lineTo(a - r, -b); q.absarc(a - r, -b + r, r, -Math.PI / 2, 0); q.lineTo(a, b - r); q.absarc(a - r, b - r, r, 0, Math.PI / 2); q.lineTo(-a + r, b); q.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); q.lineTo(-a, -b + r); q.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5); put(new THREE.ExtrudeGeometry(q, { depth: 0.7, bevelEnabled: false, curveSegments: 20 }), dark, 0, 0, hz + 3); }
  put(new RoundedBoxGeometry(W - 14, H - 13, 4, 8, 1.9), grey, 0, 0, hz + D / 2 + 0.2);                                   // its back plate
  for (let i = -4; i <= 4; i++) put(new RoundedBoxGeometry(24, 1.1, 1, 3, 0.45), dark, 0, i * 2.7, hz + D / 2 + 2);        // and the vents in it
  const plate = put(new THREE.PlaneGeometry(17, 8.5), mat({ roughness: 0.4, map: picture(512, 256, (c) => {
    c.fillStyle = '#f7f7f4'; c.fillRect(0, 0, 512, 256); c.fillStyle = '#ffd21f'; c.beginPath(); c.moveTo(118, 34); c.lineTo(214, 206); c.lineTo(22, 206); c.closePath(); c.fill(); c.lineWidth = 10; c.lineJoin = 'round'; c.strokeStyle = '#111'; c.stroke();
    c.fillStyle = '#111'; c.beginPath(); c.arc(118, 146, 9, 0, 7); c.fill(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + Math.PI / 3 + (i * 2 * Math.PI) / 3; c.beginPath(); c.arc(118, 146, 42, a - 0.52, a + 0.52); c.arc(118, 146, 16, a + 0.52, a - 0.52, true); c.closePath(); c.fill(); }
    c.font = '700 54px Arial'; c.fillText('X-RAY', 246, 96); c.font = '600 30px Arial'; c.fillStyle = '#444'; c.fillText('70 kV   7 mA', 246, 148); c.fillText('FFD 300 mm', 246, 190); }) }), 0, H / 2 + 0.12, hz - 4); plate.rotation.x = -Math.PI / 2;

  // the yoke that carries it, with the scale its angle is read from, and the arm that goes off to the wall
  const scale = mat({ roughness: 0.4, map: picture(512, 512, (c) => { c.fillStyle = '#23262c'; c.fillRect(0, 0, 512, 512); c.translate(256, 256); c.strokeStyle = c.fillStyle = '#f2f2ee'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 34px Arial';
    for (let d = 0; d < 360; d += 5) { const big = d % 30 === 0; c.save(); c.rotate((d * Math.PI) / 180); c.lineWidth = big ? 7 : 3; c.beginPath(); c.moveTo(0, -238); c.lineTo(0, big ? -204 : -220); c.stroke(); if (big) c.fillText(String(d > 180 ? 360 - d : d), 0, -178); c.restore(); } c.fillStyle = '#9da3aa'; c.beginPath(); c.arc(0, 0, 128, 0, 7); c.fill(); }) });
  for (const s of [-1, 1]) {
    const x = s * (W / 2 + 2.3); const hub = put(new THREE.CylinderGeometry(10.5, 11, 3.6, 64), [grey, scale, scale], x, 0, hz); hub.rotation.z = (-s * Math.PI) / 2;
    const cap = put(new THREE.CylinderGeometry(4.6, 5.2, 2.2, 40), shell, x + s * 2.6, 0, hz); cap.rotation.z = (-s * Math.PI) / 2; const bolt = put(new THREE.CylinderGeometry(2, 2, 1, 6), steel, x + s * 4, 0, hz); bolt.rotation.z = Math.PI / 2;
  }
  { const w = W / 2 + 3.2, top = 33, path = new THREE.CurvePath(); const v = (x, y) => new THREE.Vector3(x, y, hz); path.add(new THREE.LineCurve3(v(-w, 3), v(-w, top - 12))); path.add(new THREE.QuadraticBezierCurve3(v(-w, top - 12), v(-w, top), v(-w + 12, top))); path.add(new THREE.LineCurve3(v(-w + 12, top), v(w - 12, top))); path.add(new THREE.QuadraticBezierCurve3(v(w - 12, top), v(w, top), v(w, top - 12))); path.add(new THREE.LineCurve3(v(w, top - 12), v(w, 3)));
    const flat = new THREE.TubeGeometry(path, 120, 2.1, 20); { const p = flat.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, hz + (p.getZ(i) - hz) * 2.6); } flat.computeVertexNormals(); put(flat, shell); // (a band, wider than it is thick)
    const post = put(new THREE.CylinderGeometry(6.4, 7.2, 10, 48), grey, 0, top + 6, hz); void post; put(new THREE.CylinderGeometry(6.9, 6.9, 1.2, 48), dark, 0, top + 3.2, hz);
    const elbow = put(new THREE.SphereGeometry(8.2, 48, 32), shell, 0, top + 15, hz); void elbow; const arm = put(new THREE.CapsuleGeometry(6.4, 150, 12, 40), shell, 0, top + 48, hz + 72); arm.rotation.x = 1.16; arm.name = 'arm'; }
  // a cable looped from the housing to the arm
  put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[12, 8, D / 2], [16, 14, D / 2 + 16], [13, 32, D / 2 + 26], [6, 46, D / 2 + 20]].map(([x, y, z]) => new THREE.Vector3(x, y, hz + z))), 60, 1.5, 14), dark);
  // all behind the cylinder is drawn a size smaller, about the middle of the joint, so that the set does not hide the film
  { const k = 0.72, at = near + 42; for (const o of g.children.slice(front)) { o.position.set(o.position.x * k, o.position.y * k, at + (o.position.z - at) * k); if (o.geometry.type === 'TubeGeometry') { o.geometry.translate(0, 0, -at); o.geometry.scale(k, k, k); o.geometry.translate(0, 0, at); o.position.set(0, 0, 0); } else o.scale.setScalar(k); } }
  g.userData.free = () => { env.dispose(); g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); };
  return g;
}
