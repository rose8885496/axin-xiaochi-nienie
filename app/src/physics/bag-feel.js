'use strict';

/* ---------- 塑料袋手感：六款共用 ----------
   两段阻力：浅压先压袋里的空气（形变小），压过空气层后陡增到本体（深压）。
   覆盖袋面（藕片/茶叶蛋/奶糖糖纸外自封袋）：贴体膜 + 四边热封 + 袋角三角折 +
   自封条 + 空气鼓包 + 按压放射褶皱 + 松开波纹回弹 + 双手外拉拉长绷紧。
   软体四款（小笼包/五花肉/酒酿圆子 + 奶糖本体）走 soft-body 原 bag 路径，
   只共用这里的两段曲线与碎片围堵。 */

// p: 原始按压 0~1。0~0.35 是空气段（最多给 0.16 形变），之后陡增，p=1 时正好 1。
function bagPressCurve(p) {
  p = Math.max(0, Math.min(1, p || 0));
  const AIR = 0.35, AIR_OUT = 0.16;
  if (p <= AIR) { const t = p / AIR; return AIR_OUT * t * t * (3 - 2 * t); }
  const t = (p - AIR) / (1 - AIR);
  return AIR_OUT + (1 - AIR_OUT) * Math.pow(t, 1.35);
}
// 双手外拉：袋面横向拉长比例（stretch 0~1 -> scale 1~1.22），本体大小不变。
function bagStretchScale(stretch) {
  return 1 + 0.22 * Math.max(0, Math.min(1, stretch || 0));
}
// 碎片/爆珠围堵：只能待在袋内（四边热封以内、袋面以下、桌面以上），撞边反弹衰减。
// p/v 是 {x,y,z}，bounds={x,y0,y1,floor,ceil}，r 是碎片半径。返回是否撞了边。
function bagContainPoint(p, v, bounds, r) {
  if (!bounds) return false;
  r = r || 0;
  let hit = false;
  if (p.x < -bounds.x + r) { p.x = -bounds.x + r; if (v.x < 0) v.x *= -0.3; hit = true; }
  else if (p.x > bounds.x - r) { p.x = bounds.x - r; if (v.x > 0) v.x *= -0.3; hit = true; }
  if (p.y < bounds.y0 + r) { p.y = bounds.y0 + r; if (v.y < 0) v.y *= -0.3; hit = true; }
  else if (p.y > bounds.y1 - r) { p.y = bounds.y1 - r; if (v.y > 0) v.y *= -0.3; hit = true; }
  if (typeof bounds.ceil === 'number' && p.z > bounds.ceil - r) {
    p.z = bounds.ceil - r; if (v.z > 0) v.z *= -0.3; hit = true;
  }
  if (typeof bounds.floor === 'number' && p.z < bounds.floor + r) {
    p.z = bounds.floor + r; if (v.z < 0) v.z *= -0.15; hit = true;
  }
  return hit;
}

const BAG_SEAL = 0.15; // 热封边宽（世界单位），四边一致

// 覆盖袋面。cfg: {x:半宽, y0,y1:上下边, floor:桌面z, label:印字, zip:是否自封条,
//   airGap:膜与本体间隙, dentDepth:按压时膜额外陷下去的深度（本体表面不反映凹陷时用）}
function createBagOverlay(THREE, cfg) {
  const BX = cfg.x, BY0 = cfg.y0, BY1 = cfg.y1, FLOOR = cfg.floor || 0;
  const airGap = cfg.airGap ?? 0.055, dentDepth = cfg.dentDepth || 0;
  const GX = 56, GY = 50; // 更细的膜网格：褶皱高光随捏压实时走，不是一张静态贴图
  const group = new THREE.Group();
  group.renderOrder = 6;

  // 标签贴图：下半截印名字 + 底边小字（和软体袋 drawLabel 同一种包装语言）
  const labelCv = document.createElement('canvas'); labelCv.width = labelCv.height = 512;
  {
    const g = labelCv.getContext('2d');
    const F = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
    const asp = (2 * BX) / (BY1 - BY0);
    g.save(); g.translate(256, 512 * 0.72); g.scale(1 / asp, 1);
    g.font = '600 34px ' + F;
    const t = cfg.label || '', tw = g.measureText(t).width, bw = tw + 44, bh = 56;
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath(); if (g.roundRect) g.roundRect(-bw / 2, -bh / 2, bw, bh, 10); else g.rect(-bw / 2, -bh / 2, bw, bh); g.fill();
    g.fillStyle = '#2B1D1A'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 1);
    g.fillStyle = '#D8303A'; g.fillRect(-bw / 2 + 14, bh / 2 - 9, bw - 28, 3);
    g.restore();
    g.save(); g.translate(256, 512 * 0.945); g.scale(1 / asp, 1);
    g.font = '500 18px ' + F; g.fillStyle = 'rgba(60,40,35,0.5)';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('阿信小吃摊 · 捏捏解压', 0, 0); g.restore();
  }
  const labelTex = new THREE.CanvasTexture(labelCv); labelTex.colorSpace = THREE.SRGBColorSpace;

  const uniforms = {
    uMap: { value: labelTex },
    uTime: { value: 0 },
    uTension: { value: 0 },                       // 双手外拉绷紧 0~1
    uPress: { value: [new THREE.Vector4(0.5, 0.5, 0, 0.22), new THREE.Vector4(0.5, 0.5, 0, 0.22),
                       new THREE.Vector4(0.5, 0.5, 0, 0.22), new THREE.Vector4(0.5, 0.5, 0, 0.22)] },
    uRipple: { value: new THREE.Vector4(0.5, 0.5, 9, 0) }, // uv, age, amp
    uAspect: { value: (2 * BX) / (BY1 - BY0) }
  };
  const filmMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms,
    vertexShader: `
      attribute float lift;
      varying vec2 vUv; varying vec3 vN; varying vec3 vEye; varying float vLift;
      void main(){
        vUv = uv; vLift = lift;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalMatrix * normal; vEye = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uTime; uniform float uTension; uniform float uAspect;
      uniform vec4 uPress[4]; uniform vec4 uRipple;
      varying vec2 vUv; varying vec3 vN; varying vec3 vEye; varying float vLift;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float ridge(vec2 p){ return 1.0 - abs(2.0*vnoise(p)-1.0); }
      void main(){
        vec3 n = normalize(vN), v = normalize(vEye);
        if (dot(n, v) < 0.0) n = -n;
        float fres = pow(1.0 - max(0.0, dot(n, v)), 2.4);
        vec2 q = vUv * vec2(uAspect, 1.0) * 3.0;
        float flat0 = 1.0 - smoothstep(0.02, 0.16, vLift);   // 平躺处褶多，贴本体处光滑
        float pressAmt = 0.0; for (int i=0;i<4;i++) pressAmt = max(pressAmt, uPress[i].z);
        float wr = (pow(ridge(q*vec2(0.9,2.2) + pressAmt*0.35), 5.0) + 0.7*pow(ridge(q*vec2(2.6,1.2)+3.7), 7.0)) * (0.75 + 1.15*pressAmt);
        // 空气鼓包：几团圆润高光，绷紧时被拉长变淡
        float bubble = 0.0;
        bubble += exp(-pow(length((vUv-vec2(0.30,0.68))*vec2(uAspect,1.0))/0.30, 2.0));
        bubble += 0.8*exp(-pow(length((vUv-vec2(0.72,0.36))*vec2(uAspect,1.0))/0.26, 2.0));
        bubble += 0.6*exp(-pow(length((vUv-vec2(0.55,0.82))*vec2(uAspect,1.0))/0.20, 2.0));
        bubble *= (0.35 + 0.65*flat0) * (1.0 - 0.55*uTension);
        // 按压点：放射褶皱 + 一圈贴合环
        float radial = 0.0, ring = 0.0;
        for (int i = 0; i < 4; i++) {
          vec4 pr = uPress[i]; if (pr.z <= 0.001) continue;
          vec2 d = (vUv - pr.xy) * vec2(uAspect, 1.0);
          float dist = length(d); float ang = atan(d.y, d.x);
          float rays = pow(abs(sin(ang*13.0 + dist*9.0 + float(i)*1.7)), 3.0);
          radial += pr.z * rays * exp(-dist*4.2) * smoothstep(0.02, 0.10, dist);
          ring += pr.z * exp(-pow((dist - pr.w)/0.045, 2.0));
        }
        // 松开波纹：从松开点扩散的亮环
        float ripple = 0.0;
        if (uRipple.w > 0.001 && uRipple.z < 1.2) {
          float dist = length((vUv - uRipple.xy) * vec2(uAspect, 1.0));
          ripple = uRipple.w * exp(-dist*2.6) * exp(-uRipple.z*3.2)
                 * (0.5 + 0.5*sin(dist*46.0 - uRipple.z*26.0));
        }
        // 热封边四边：发白 + 压纹斜线；袋角三角折：对角折线
        vec2 bd = min(vUv, 1.0 - vUv);
        float edgeD = min(bd.x*uAspect, bd.y);
        float seal = 1.0 - smoothstep(0.030, 0.052, edgeD);
        float hatch = 0.5 + 0.5*sin((vUv.x*uAspect + vUv.y) * 560.0); // 热封压纹更细更密
        float corner = 0.0;
        vec2 c1 = vec2(bd.x*uAspect, bd.y);
        corner = exp(-pow((c1.x + c1.y - 0.16)/0.012, 2.0)) * step(c1.x, 0.17) * step(c1.y, 0.17);
        // 绷紧：横向细纹 + 整体变透变亮
        float streak = uTension * (0.5 + 0.5*sin(vUv.y*260.0 + vnoise(q*2.0)*6.0));
        vec4 tx = texture2D(uMap, vUv);
        float alpha = 0.020 + fres*mix(0.10,0.22,flat0) + wr*0.16*flat0
          + bubble*0.17 + radial*0.58 + ring*0.34 + ripple*0.38
          + seal*(0.34 + 0.20*hatch) + corner*0.38 + streak*0.10 + uTension*0.05;
        vec3 col = mix(vec3(1.0), tx.rgb, smoothstep(0.0, 0.04, tx.a));
        alpha = clamp(alpha + tx.a*0.92, 0.0, 0.97);
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }`
  });

  // 膜网格：高度场，每帧按本体表面 + 空气间隙重写
  const geo = new THREE.BufferGeometry();
  {
    const uv = new Float32Array(GX * GY * 2), idx = [];
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
      const k = j * GX + i; uv[2*k] = i/(GX-1); uv[2*k+1] = j/(GY-1);
    }
    for (let j = 0; j < GY-1; j++) for (let i = 0; i < GX-1; i++) {
      const a = j*GX+i, b = a+1, c = a+GX, d = c+1; idx.push(a,b,d, a,d,c);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(GX*GY*3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(GX*GY*3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('lift', new THREE.BufferAttribute(new Float32Array(GX*GY), 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
  }
  const film = new THREE.Mesh(geo, filmMat);
  film.renderOrder = 6; film.frustumCulled = false;
  group.add(film);

  // 四边热封条 + 袋角三角折 + 自封条（zip）
  const sealCv = document.createElement('canvas'); sealCv.width = 256; sealCv.height = 32;
  {
    const g = sealCv.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(0,0,256,32);
    g.fillStyle = 'rgba(255,255,255,0.95)';
    for (let x = 0; x < 256; x += 4) g.fillRect(x, 3, 1.6, 26);
  }
  const sealTex = new THREE.CanvasTexture(sealCv);
  sealTex.wrapS = THREE.RepeatWrapping;
  const sealMat = new THREE.MeshPhysicalMaterial({ color:'#ffffff', map:sealTex, transparent:true,
    depthWrite:false, roughness:0.35, clearcoat:0.6, side:THREE.DoubleSide, opacity:0.85 });
  const W = 2*BX, H = BY1-BY0, cy = (BY0+BY1)/2, sealZ = FLOOR + 0.010;
  function sealStrip(len, x, y, rotZ) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, BAG_SEAL), sealMat);
    m.position.set(x, y, sealZ); m.rotation.z = rotZ; m.renderOrder = 7;
    group.add(m); return m;
  }
  sealStrip(W, 0, BY1 - BAG_SEAL/2, 0);
  sealStrip(W, 0, BY0 + BAG_SEAL/2, 0);
  sealStrip(H, -BX + BAG_SEAL/2, cy, Math.PI/2);
  sealStrip(H, BX - BAG_SEAL/2, cy, Math.PI/2);
  // 袋角三角折：角上小三角，折线朝内
  for (const sx of [-1,1]) for (const sy of [-1,1]) {
    const s = 0.30, x0 = sx*BX, y0 = sy > 0 ? BY1 : BY0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      x0, y0, sealZ+0.002, x0 - sx*s, y0, sealZ+0.002, x0, y0 - sy*s, sealZ+0.002], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0,0, 1,0, 0,1], 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, sealMat); m.renderOrder = 7; group.add(m);
  }
  if (cfg.zip) {
    // 自封条：上封口内侧两道蓝线（奶糖糖纸外再套自封袋）
    const zipCv = document.createElement('canvas'); zipCv.width = 256; zipCv.height = 32;
    const g = zipCv.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0,0,256,32);
    g.fillStyle = 'rgba(46,109,180,0.85)'; g.fillRect(0, 9, 256, 4); g.fillRect(0, 19, 256, 4);
    const zipTex = new THREE.CanvasTexture(zipCv); zipTex.wrapS = THREE.RepeatWrapping; zipTex.repeat.set(3,1);
    const zip = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, 0.09),
      new THREE.MeshPhysicalMaterial({ map:zipTex, transparent:true, depthWrite:false,
        roughness:0.3, clearcoat:0.7, side:THREE.DoubleSide, opacity:0.9 }));
    zip.position.set(0, BY1 - BAG_SEAL - 0.055, sealZ + 0.004); zip.renderOrder = 7;
    group.add(zip);
  }

  let prevPress = 0, lastPressUv = [0.5, 0.5], rippleAge = 9, rippleAmp = 0, stretchNow = 0;
  const edgeShape = (x, y) => {
    const d = Math.min(BX - Math.abs(x), y - BY0, BY1 - y);
    return d <= 0 ? 0 : Math.sqrt(Math.min(1, d / 0.22));
  };

  // surfaceFn(x,y) -> 本体表面 z（没有本体处返回 floor）。fingers: 可迭代的按压点。
  function update(dt, fingers, surfaceFn, stretch) {
    uniforms.uTime.value += dt;
    stretchNow += ((stretch || 0) - stretchNow) * (1 - Math.exp(-dt * 7));
    const sx = bagStretchScale(stretchNow);
    group.scale.x = sx;
    uniforms.uTension.value = Math.max(0, Math.min(1, stretchNow));

    const presses = [];
    let pressSum = 0;
    for (const f of fingers || []) {
      if (typeof f.sqx !== 'number' || !(f.p > 0.01)) continue;
      const lx = f.sqx / sx; // 世界坐标 -> 袋内坐标（袋被拉长时膜跟着走）
      presses.push({ x: lx, y: f.sqy, p: f.p });
      pressSum += f.p;
      lastPressUv = [(lx + BX) / W, (f.sqy - BY0) / H];
    }
    // 松开：压强骤降 -> 波纹回弹
    if (prevPress > 0.35 && pressSum < prevPress - 0.35) {
      rippleAge = 0; rippleAmp = Math.min(1, prevPress);
      uniforms.uRipple.value.set(lastPressUv[0], lastPressUv[1], 0, rippleAmp);
    }
    prevPress = pressSum;
    if (rippleAge < 1.2) {
      rippleAge += dt;
      uniforms.uRipple.value.z = rippleAge;
      uniforms.uRipple.value.w = rippleAmp * Math.exp(-rippleAge * 2.2);
    }
    for (let i = 0; i < 4; i++) {
      const u = uniforms.uPress.value[i], pr = presses[i];
      if (pr) u.set((pr.x + BX) / W, (pr.y - BY0) / H, Math.min(1, pr.p), 0.20 + 0.10 * pr.p);
      else u.z = 0;
    }

    const pos = geo.attributes.position.array, lift = geo.attributes.lift.array;
    const pressAvg = Math.min(1, pressSum);
    for (let j = 0; j < GY; j++) {
      const y = BY0 + H * j / (GY - 1);
      for (let i = 0; i < GX; i++) {
        const x = -BX + W * i / (GX - 1), k = j * GX + i;
        const shape = edgeShape(x, y);
        const surf = Math.max(FLOOR, surfaceFn ? surfaceFn(x, y) : FLOOR);
        // 空气间隙：没按时鼓着；按压处贴合本体（间隙->0），远处空气被挤过去鼓得更高
        let near = 0;
        for (const pr of presses) {
          const d2 = (x - pr.x) ** 2 + (y - pr.y) ** 2;
          near = Math.max(near, pr.p * Math.exp(-d2 / 0.16));
        }
        const gap = airGap * shape * (1 - 0.92 * Math.min(1, near))
                   + 0.155 * pressAvg * shape * (1 - Math.min(1, near * 1.6))
                  * (1 - 0.5 * uniforms.uTension.value);
        let z = Math.max(FLOOR + 0.006, surf + gap - dentDepth * near);
        // 按压放射褶皱的几何起伏：膜在指尖周围一圈圈皱起来，高光跟着动
        for (const pr of presses) {
          const d = Math.hypot(x - pr.x, y - pr.y);
          if (d > 0.03 && d < 0.85) z += 0.016 * pr.p * Math.sin(Math.atan2(y-pr.y, x-pr.x)*13 + d*9)
            * Math.exp(-d*3.4) * shape;
        }
        // 波纹回弹的几何起伏
        if (rippleAge < 1.2 && rippleAmp > 0) {
          const rx = (lastPressUv[0] - 0.5) * W, ry = BY0 + lastPressUv[1] * H;
          const d = Math.hypot(x - rx, y - ry);
          z += 0.030 * rippleAmp * Math.sin(d * 20 - rippleAge * 24)
             * Math.exp(-d * 2.2) * Math.exp(-rippleAge * 3.0) * shape;
        }
        pos[3*k] = x; pos[3*k+1] = y; pos[3*k+2] = z;
        lift[k] = z - FLOOR;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.lift.needsUpdate = true;
    geo.computeVertexNormals();
    return pressSum > 0 || rippleAge < 1.2 || Math.abs((stretch || 0) - stretchNow) > 0.004;
  }
  function reset() {
    prevPress = 0; rippleAge = 9; rippleAmp = 0; stretchNow = 0;
    group.scale.x = 1; uniforms.uTension.value = 0; uniforms.uRipple.value.w = 0;
    for (const u of uniforms.uPress.value) u.z = 0;
  }
  return {
    group, film, update, reset,
    get bounds() { return { x: BX * bagStretchScale(stretchNow), y0: BY0, y1: BY1, floor: FLOOR }; },
    get stretch() { return stretchNow; }
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { bagPressCurve, bagStretchScale, bagContainPoint, BAG_SEAL };
}
