// Universal Animation Library (Quaternius, CC0) → 本游戏程序化骨架姿态轨道
// 用法：把 UAL 的 Godot 版 GLB 放到本目录（或改 GLB 路径），npm i three@0.150.1 后 node convert.mjs
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import fs from 'fs';

const GLB = process.env.UAL_GLB || 'Animation Library[Standard]/Godot/AnimationLibrary_Godot_Standard.glb';
const FPS = 30;
const KEYS = ['torsoX','torsoZ','headX','shRx','shRy','shRz','elRx','blade','shLx','shLy','shLz','elLx','thR','knR','thL','knL','hipY'];
const V = (x,y,z) => new THREE.Vector3(x,y,z);

const buf = fs.readFileSync(GLB);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

new GLTFLoader().parse(ab, '', (gltf) => {
  const scene = gltf.scene;
  const g = n => scene.getObjectByName(n);
  const P = {
    hips:g('DEF-hips'), spine:g('DEF-spine003'), neck:g('DEF-neck'), head:g('DEF-head'),
    shR:g('DEF-upper_armR'), elR:g('DEF-forearmR'), wrR:g('DEF-handR'), midR:g('DEF-f_middle01R'),
    shL:g('DEF-upper_armL'), elL:g('DEF-forearmL'), wrL:g('DEF-handL'), midL:g('DEF-f_middle01L'),
    hipR:g('DEF-thighR'), knR:g('DEF-shinR'), ftR:g('DEF-footR'), toeR:g('DEF-toeR'),
    hipL:g('DEF-thighL'), knL:g('DEF-shinL'), ftL:g('DEF-footL'), toeL:g('DEF-toeL')
  };
  const mixer = new THREE.AnimationMixer(scene);
  let cur = null;

  function sample(name){
    const clip = gltf.animations.find(a => a.name === name);
    if (!clip) throw new Error('clip not found: ' + name);
    if (cur) cur.stop();
    cur = mixer.clipAction(clip); cur.reset().play();
    const dur = clip.duration;
    const N = Math.min(300, Math.round(dur*FPS) + 1);
    const rows = [];
    let prevBlade = null;
    const wp = o => o.getWorldPosition(V(0,0,0));
    for (let i=0;i<N;i++){
      const t = Math.min(dur, i/FPS);
      mixer.setTime(t);
      scene.updateMatrixWorld(true);
      const p = {};
      for (const k in P) p[k] = wp(P[k]);
      const up = p.spine.clone().sub(p.hips).normalize();
      const tz = Math.asin(THREE.MathUtils.clamp(-up.x, -1, 1));
      const tx = Math.atan2(up.z, up.y);
      const hd = p.head.clone().sub(p.neck);
      // 头骨在 Rigify 静置姿态相对躯干约有 0.12 的前倾基线，减掉后与游戏骨架（0=直立）对齐
      let hx = THREE.MathUtils.clamp(Math.atan2(hd.z, hd.y) - tx - 0.12, -0.7, 0.7);
      const Rt = new THREE.Quaternion().setFromEuler(new THREE.Euler(tx, 0, tz, 'XYZ'));
      const RtInv = Rt.clone().invert();
      function arm(S,E,Wr){
        const u = p[E].clone().sub(p[S]).normalize().applyQuaternion(RtInv);
        const f = p[Wr].clone().sub(p[E]).normalize().applyQuaternion(RtInv);
        const dot = THREE.MathUtils.clamp(u.dot(f), -1, 1);
        const e = -Math.acos(dot);
        const t2 = f.clone().addScaledVector(u, -dot);
        let Zw;
        if (t2.length() < 1e-4){ Zw = V(0,0,1).applyQuaternion(RtInv); }
        else { t2.normalize(); Zw = t2; }
        const Yw = u.clone().negate();
        const Xw = new THREE.Vector3().crossVectors(Yw, Zw);
        if (Xw.length() < 1e-4) Xw.set(1,0,0); else Xw.normalize();
        const Z2 = new THREE.Vector3().crossVectors(Xw, Yw).normalize();
        const m = new THREE.Matrix4().makeBasis(Xw, Yw, Z2);
        const eu = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromRotationMatrix(m), 'XYZ');
        return [THREE.MathUtils.clamp(eu.x, -3.14, 3.14), THREE.MathUtils.clamp(eu.y, -1.9, 1.9), THREE.MathUtils.clamp(eu.z, -3.14, 3.14), THREE.MathUtils.clamp(e, -2.6, 0.15)];
      }
      const r = arm('shR','elR','wrR');
      const l = arm('shL','elL','wrL');
      function leg(UP, LO, FT){
        const d1 = p[LO].clone().sub(p[UP]);
        const d2 = p[FT].clone().sub(p[LO]);
        const th = Math.atan2(-d1.z, -d1.y);
        const sh = Math.atan2(-d2.z, -d2.y);
        return [THREE.MathUtils.clamp(th, -2.0, 1.2), THREE.MathUtils.clamp(sh - th, 0.0, 2.7)];
      }
      const lr = leg('hipR','knR','ftR');
      const ll = leg('hipL','knL','ftL');
      let wd = p.midR.clone().sub(p.wrR);
      if (wd.length() < 1e-4) wd = p.wrR.clone().sub(p.elR);
      wd.normalize();
      let blade = Math.atan2(wd.z, wd.y) - tx;
      if (prevBlade !== null){ while (blade - prevBlade > Math.PI) blade -= Math.PI*2; while (blade - prevBlade < -Math.PI) blade += Math.PI*2; }
      prevBlade = blade;
      rows.push([tx,tz,hx, r[0],r[1],r[2],r[3],blade, l[0],l[1],l[2],l[3], lr[0],lr[1], ll[0],ll[1], 0]);
    }
    return { fps:FPS, n:N, dur:+dur.toFixed(3), d: rows.map(row => row.map(v => Math.round(v*1000))) };
  }

  const JOBS = {
    swordIdle: 'Sword_Idle',
    walk:      'Walk_Loop',
    jog:       'Jog_Fwd_Loop',
    atk1:      'Sword_Attack',
    atk2:      'Sword_Attack_RM',
    hitChest:  'Hit_Chest',
    hitHead:   'Hit_Head',
    death:     'Death01',
    jumpStart: 'Jump_Start',
    jumpLoop:  'Jump_Loop',
    jumpLand:  'Jump_Land',
    roll:      'Roll'
  };
  const out = {};
  for (const k in JOBS){
    try{
      const c = sample(JOBS[k]);
      out[k] = c;
      const f0 = c.d[0].map(v=>(v/1000).toFixed(2));
      console.log(k.padEnd(10), JOBS[k].padEnd(16), 'dur', String(c.dur).padEnd(6), 'n', c.n, 'f0:', f0.join(' '));
    }catch(e){ console.log('ERR', k, e.message); }
  }
  let js = 'window.UAL_TRACKS={keys:' + JSON.stringify(KEYS) + ',clips:{';
  js += Object.keys(out).map(n => n + ':{fps:' + out[n].fps + ',n:' + out[n].n + ',dur:' + out[n].dur + ',d:' + JSON.stringify(out[n].d) + '}').join(',');
  js += '}};';
  fs.writeFileSync('ual_tracks.js', js);
  console.log('ual_tracks.js bytes', js.length);
}, e => console.log('LOAD ERR', e.message));
