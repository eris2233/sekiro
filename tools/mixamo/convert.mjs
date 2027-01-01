import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import fs from 'fs';
import path from 'path';

const FPS = 30;
const KEYS = ['torsoX','torsoZ','headX','shRx','shRy','shRz','elRx','blade','shLx','shLy','shLz','elLx','thR','knR','thL','knL','hipY'];
const V = (x,y,z) => new THREE.Vector3(x,y,z);

// 自检：three Euler XYZ 对 (0,-1,0) 的变换是否等于推导公式
{
  const a=0.4,b=-0.3; const v=V(0,-1,0).applyEuler(new THREE.Euler(a,0,b,'XYZ'));
  const f=V(Math.sin(b), -Math.cos(b)*Math.cos(a), Math.cos(b)*Math.sin(a));
  console.log('euler check diff', v.distanceTo(f).toFixed(6));
}

function loadClip(file){
  const buf = fs.readFileSync(file);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const obj = new FBXLoader().parse(ab, '');
  return obj;
}

function sample(obj, file){
  const clip = obj.animations[0];
  const mixer = new THREE.AnimationMixer(obj);
  const act = mixer.clipAction(clip); act.play();
  const dur = clip.duration;
  const N = Math.min(240, Math.round(dur*FPS) + 1);
  const get = (n) => obj.getObjectByName('mixamorig'+n);
  const P = {};
  const names = ['Hips','Spine2','Neck','Head','RightArm','RightForeArm','RightHand','RightHandMiddle1','LeftArm','LeftForeArm','LeftHand','RightUpLeg','RightLeg','RightFoot','LeftUpLeg','LeftLeg','LeftFoot','RightFoot','RightToeBase','RightHandIndex1'];
  for (const n of names){ const o = get(n); if(!o){ console.log('MISSING', n, 'in', file); } P[n] = o; }
  const rows = [], handPos = [], tips = [];
  let prevBlade = null;
  for (let i=0;i<N;i++){
    const t = Math.min(dur, i/FPS);
    mixer.setTime(t);
    obj.updateMatrixWorld(true);
    const p = {};
    for (const n in P){ p[n] = P[n] ? P[n].getWorldPosition(V(0,0,0)) : V(0,0,0); }
    // 躯干
    const up = p.Spine2.clone().sub(p.Hips);
    const len = up.length(); up.divideScalar(len||1);
    let tz = Math.asin(THREE.MathUtils.clamp(-up.x, -1, 1));
    let tx = Math.atan2(up.z, up.y);
    // 头
    const hd = p.Head.clone().sub(p.Neck);
    let hx = Math.atan2(hd.z, hd.y) - tx;
    hx = THREE.MathUtils.clamp(hx, -0.7, 0.7);
    // 手臂
    const Rt = new THREE.Quaternion().setFromEuler(new THREE.Euler(tx, 0, tz, 'XYZ'));
    const RtInv = Rt.clone().invert();
    function arm(S,E,W){
      const u = p[E].clone().sub(p[S]).normalize().applyQuaternion(RtInv);
      const f = p[W].clone().sub(p[E]).normalize().applyQuaternion(RtInv);
      const dot = THREE.MathUtils.clamp(u.dot(f), -1, 1);
      const e = -Math.acos(dot);                         // 屈肘为负
      const t = f.clone().addScaledVector(u, -dot);      // 弯曲平面内的垂直分量
      let Zw;
      if (t.length() < 1e-4){ Zw = V(0,0,1).applyQuaternion(RtInv); t.normalize ? 0 : 0; }
      else { t.normalize(); Zw = t; }
      const Yw = u.clone().negate();
      const Xw = new THREE.Vector3().crossVectors(Yw, Zw);
      if (Xw.length() < 1e-4){ Xw.set(1,0,0); } else Xw.normalize();
      const Z2 = new THREE.Vector3().crossVectors(Xw, Yw).normalize();
      const m = new THREE.Matrix4().makeBasis(Xw, Yw, Z2);
      const q = new THREE.Quaternion().setFromRotationMatrix(m);
      const eu = new THREE.Euler().setFromQuaternion(q, 'XYZ');
      return [eu.x, THREE.MathUtils.clamp(eu.y, -1.9, 1.9), eu.z, THREE.MathUtils.clamp(e, -2.6, 0.15)];
    }
    const r = arm('RightArm','RightForeArm','RightHand');
    const l = arm('LeftArm','LeftForeArm','LeftHand');
    // 腿
    function leg(UP, LO, FO){
      const d1 = p[LO].clone().sub(p[UP]); const d2 = p[FO].clone().sub(p[LO]);
      const th = Math.atan2(-d1.z, -d1.y);
      const sh = Math.atan2(-d2.z, -d2.y);
      return [THREE.MathUtils.clamp(th, -2.0, 1.2), THREE.MathUtils.clamp(sh - th, 0.0, 2.7)];
    }
    const lr = leg('RightUpLeg','RightLeg','RightFoot');
    const ll = leg('LeftUpLeg','LeftLeg','LeftFoot');
    // 刀向：右手 → 中指根（握拳伸出方向）
    let wd = p.RightHandMiddle1.clone().sub(p.RightHand);
    if (wd.length() < 2) wd = p.RightHand.clone().sub(p.RightForeArm);
    wd.normalize();
    let alpha = Math.atan2(wd.z, wd.y);              // 0=上, π/2=前
    let blade = alpha - tx;
    if (prevBlade !== null){ while (blade - prevBlade > Math.PI) blade -= Math.PI*2; while (blade - prevBlade < -Math.PI) blade += Math.PI*2; }
    prevBlade = blade;
    p.torsoX = tx; p.torsoZ = tz; p.headX = hx;
    p.shRx = r[0]; p.shRy = r[1]; p.shRz = r[2]; p.elRx = r[3];
    p.shLx = l[0]; p.shLy = l[1]; p.shLz = l[2]; p.elLx = l[3];
    p.blade = blade; p.hipY = 0;
    rows.push({
      torsoX:+tx.toFixed(3), torsoZ:+tz.toFixed(3), headX:+hx.toFixed(3),
      shRx:+r[0].toFixed(3), shRy:+r[1].toFixed(3), shRz:+r[2].toFixed(3), elRx:+r[3].toFixed(3), blade:+blade.toFixed(3),
      shLx:+l[0].toFixed(3), shLy:+l[1].toFixed(3), shLz:+l[2].toFixed(3), elLx:+l[3].toFixed(3),
      thR:+lr[0].toFixed(3), knR:+lr[1].toFixed(3), thL:+ll[0].toFixed(3), knL:+ll[1].toFixed(3), hipY:0
    });
    handPos.push(p.RightHand.clone());
    tips.push(p.RightHandMiddle1.clone());
    if (i === 0){
      p._dbg = {
        toeR: p.RightToeBase.toArray().map(v=>+v.toFixed(1)),
        footR: p.RightFoot.toArray().map(v=>+v.toFixed(1)),
        hips: p.Hips.toArray().map(v=>+v.toFixed(1)),
        head: p.Head.toArray().map(v=>+v.toFixed(1)),
        handR: p.RightHand.toArray().map(v=>+v.toFixed(1)),
        armLenR: +(p.RightForeArm.distanceTo(p.RightArm)).toFixed(1),
        foreLenR: +(p.RightHand.distanceTo(p.RightForeArm)).toFixed(1),
        thighLen: +(p.RightLeg.distanceTo(p.RightUpLeg)).toFixed(1),
        shinLen: +(p.RightFoot.distanceTo(p.RightLeg)).toFixed(1),
        blade0: +alpha.toFixed(2)
      };
    }
  }
  // 出刀帧：刀尖（右手/指尖）速度峰值
  let peak = 0, peakI = 0; const sp = [];
  for (let i=1;i<N-1;i++){
    const s = handPos[i+1].distanceTo(handPos[i-1]) * FPS; sp.push(s);
    if (s > peak){ peak = s; peakI = i; }
  }
  const topAll = sp.map((v,i)=>[i+1, Math.round(v)]).filter(x=>x[0] >= 2 && x[0] <= N-4).sort((a,b)=>b[1]-a[1]);
  const top = topAll.slice(0,5);
  if (topAll.length){ peakI = topAll[0][0]; peak = topAll[0][1]; }
  const ta = Math.max(0,(peakI-1)/FPS), tb = Math.min(dur,(peakI+3)/FPS);
  return {dur:+dur.toFixed(3), n:N, peakI, peakSpeed:+peak.toFixed(0), ta:+ta.toFixed(3), tb:+tb.toFixed(3), rows, spTop:top};
}

const JOBS = {
  gsSlash:   {file:'clips/Great_Sword_Slash.fbx'},
  gsSlash2:  {file:'clips/Great_Sword_Slash_2.fbx'},
  gsSlash3:  {file:'clips/Great_Sword_Slash_3.fbx'},
  gsSlash4:  {file:'clips/Great_Sword_Slash_4.fbx'},
  gsSlash5:  {file:'clips/Great_Sword_Slash_5.fbx'},
  gsSpin:    {file:'clips/Great_Sword_High_Spin_Attack.fbx'},
  gsLeap:    {file:'clips/Great_Sword_Jump_Attack.fbx'},
  gsIdle:    {file:'clips/Great_Sword_Idle.fbx'},
  gsWalk:    {file:'clips/Great_Sword_Walk.fbx'},
  gsBlock:   {file:'clips/Great_Sword_Blocking_2.fbx'},
  gsBlockIn: {file:'clips/Great_Sword_Blocking.fbx'},
  gsImpact:  {file:'clips/Great_Sword_Impact_2.fbx'},
  ssCross:   {file:'clips/Sword_And_Shield_Slash_3.fbx'}
};

const out = {};
for (const name in JOBS){
  const file = JOBS[name].file;
  if (!fs.existsSync(file)){ console.log('SKIP missing', file); continue; }
  try{
    const obj = loadClip(file);
    const r = sample(obj, file);
    out[name] = { fps: FPS, n: r.n, dur: r.dur, ta: r.ta, tb: r.tb, peakI: r.peakI, d: r.rows.map(row => KEYS.map(k => Math.round(row[k]*1000))) };
    console.log(name.padEnd(10), file.split('/').pop().padEnd(34), 'dur', String(r.dur).padEnd(6), 'n', String(r.n).padEnd(4), 'peakIdx', String(r.peakI).padEnd(4), 'peakSpeed', String(r.peakSpeed).padEnd(5), 'ta/tb', r.ta, r.tb, '| speedTop:', r.spTop.map(x=>x[0]+':'+x[1]).join(' '));
  }catch(e){ console.log('ERR', name, e.message); }
}
fs.writeFileSync('tracks.json', JSON.stringify({keys:KEYS, clips:out}));
// JS 片段
let js = 'window.MIX_TRACKS={keys:' + JSON.stringify(KEYS) + ',clips:{';
js += Object.keys(out).map(n => n + ':{fps:' + out[n].fps + ',n:' + out[n].n + ',dur:' + out[n].dur + ',ta:' + out[n].ta + ',tb:' + out[n].tb + ',d:' + JSON.stringify(out[n].d) + '}').join(',');
js += '}};';
fs.writeFileSync('mix_tracks.js', js);
console.log('tracks.js bytes', js.length);
