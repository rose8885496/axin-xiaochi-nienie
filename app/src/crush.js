'use strict';

// 破坏模式核心（预备版）：报废判定 + 碎片弹飞落地。
// 纯逻辑部分（createCrushTracker / rubIntensity）不依赖 DOM/THREE，可在 node 里单测；
// 碎片系统 createDebris 只在浏览器里用 THREE 构造。
// 坐标约定与现有六款一致：+z 朝镜头/离开桌面，重力往 -z 落，桌面是 z=floorZ 的平面。

// ---- 报废判定：裂壳/压碎/爆浆累积伤害，捏到 1.0 就报废，报废后不自动恢复 ----
const STAGE_AT = [0.30, 0.65, 1.0]; // 三段报废阈值：裂壳 -> 爆浆 -> 揉烂(报废)
function stageOf(damage, wrecked) {
  if (wrecked || damage >= STAGE_AT[2]) return 3;
  if (damage >= STAGE_AT[1]) return 2;
  if (damage >= STAGE_AT[0]) return 1;
  return 0;
}
function createCrushTracker() {
  let damage = 0, wrecked = false, mul = 1, lastSquishAt = -1e9, stage = 0;
  const finish = justWrecked => {
    const ns = stageOf(damage, wrecked);
    const stageUp = ns > stage ? ns : 0;
    stage = ns;
    return { damage, wrecked, justWrecked, stage, stageUp };
  };
  return {
    get damage() { return damage; },
    get wrecked() { return wrecked; },
    get stage() { return stage; },
    setMul(m) { mul = (typeof m === 'number' && m > 0) ? m : 1; },
    reset() { damage = 0; wrecked = false; stage = 0; lastSquishAt = -1e9; },
    // ev: {cracks, crush, juice, squish} 一帧内模型报上来的事件；now: 毫秒时间戳。
    // 单帧贡献封顶：一次爆浆裂开几十条缝也只算一档，不会一捏就报废；
    // 要连着捏爆两三下、或裂开后接着揉，才走到报废——这正是「摧毁」的节奏。
    addEvents(ev, now) {
      if (wrecked) return { damage: 1, wrecked: true, justWrecked: false, stage: 3, stageUp: 0 };
      let d = 0;
      d += Math.min(Math.max(ev.cracks || 0, 0), 8) * 0.011;   // 裂缝：每条 0.011，单帧最多 8 条
      d += Math.min(Math.max(ev.crush || 0, 0), 4) * 0.062;    // 压碎一片壳：0.062，单帧最多 4 片
      d += Math.min(Math.max(ev.juice || 0, 0), 2) * 0.11;     // 爆浆一股：0.11，单帧最多 2 股
      // 裂开以后接着揉软芯（squish）也能慢慢揉到报废，300ms 最多算一次，防按住不动刷满。
      if ((ev.squish || 0) > 0 && damage > 0.3 && now - lastSquishAt > 300) {
        d += 0.008; lastSquishAt = now;
      }
      damage = Math.min(1, damage + d * mul);
      const justWrecked = damage >= 1;
      if (justWrecked) wrecked = true;
      return finish(justWrecked);
    },
    // 双手抓爆一下：直接推进一档量级伤害（窗口内翻倍由调用方传 amount）。
    // 段间可停：抓爆只推进到下一段附近，不自动播完三段，用户控节奏。
    addBurst(amount) {
      if (wrecked) return { damage: 1, wrecked: true, justWrecked: false, stage: 3, stageUp: 0 };
      damage = Math.min(1, damage + Math.max(0, amount || 0) * mul);
      const justWrecked = damage >= 1;
      if (justWrecked) wrecked = true;
      return finish(justWrecked);
    },
    // 裂壳后持续揉搓（沙沙声那段）缓慢推进报废：intensity 0~1.4，约 0.028/秒封顶量级。
    addRub(dt, intensity) {
      if (wrecked || damage <= 0.3 || !(dt > 0) || !(intensity > 0)) {
        return { damage, wrecked, justWrecked: false, stage, stageUp: 0 };
      }
      damage = Math.min(1, damage + 0.028 * Math.min(intensity, 1.4) * dt * mul);
      const justWrecked = damage >= 1;
      if (justWrecked) wrecked = true;
      return finish(justWrecked);
    }
  };
}

// ---- 揉搓强度：按得越深、挪得越快、压入越快，沙沙声越密越大 ----
// p: 按压深度 0~1；speed: 按压点移动速度（世界单位/秒）；dpRate: 深度变化率（/秒）。
// 没裂开（damage<=0.1 且未报废）时不揉——完整壳只有敲壳/咔嚓，没有碎壳沙沙。
function rubIntensity(p, speed, dpRate, damage, wrecked) {
  if (!(p > 0.18)) return 0;
  if (!wrecked && !(damage > 0.1)) return 0;
  let v = p * (0.22 + Math.min(speed || 0, 2.5) * 0.85 + Math.min(Math.abs(dpRate || 0), 3) * 0.30);
  if (damage > 0.35 || wrecked) v = Math.max(v, 0.20 * p); // 裂透了按住不动也有细沙沙
  return Math.max(0, Math.min(1.4, v));
}

// ---- 蓄力脆响窗口 + 连击（纯逻辑，可单测）----
// 按下开始蓄力，0.6~0.9s 是脆响窗口（条变红），窗口内抓爆碎片/爆浆翻倍。
const CHARGE_WIN = [0.6, 0.9];
function chargeState(startMs, nowMs) {
  if (!(startMs > 0) || nowMs < startMs) return { t: 0, inWindow: false, frac: 0 };
  const t = (nowMs - startMs) / 1000;
  return { t, inWindow: t >= CHARGE_WIN[0] && t <= CHARGE_WIN[1],
           frac: Math.min(1, t / CHARGE_WIN[1]) };
}
// 连击：2.4s 内接着抓爆/捏碎下一颗，连击 +1；超时归零重数。
function createComboTracker(windowMs = 2400) {
  let combo = 0, lastAt = -1e9;
  return {
    get combo() { return combo; },
    hit(nowMs) {
      combo = (nowMs - lastAt <= windowMs) ? combo + 1 : 1;
      lastAt = nowMs;
      return combo;
    },
    peek(nowMs) { return (nowMs - lastAt <= windowMs) ? combo : 0; },
    reset() { combo = 0; lastAt = -1e9; }
  };
}

// ---- 碎片弹飞落地：单个 InstancedMesh（合并网格），上限 84 片，iPhone 可跑 ----
// 裂壳时碎片脱离本体弹飞、翻滚、落在桌面/盘面（或本体塌陷处）留住不消失；
// 「再来一个」/换款时 clear() 全清。接近上限时最旧的已落碎片先淡出腾位，超限环形复用最旧槽位。
const DEBRIS_MAX = 84;
function createDebris(THREE) {
  const rand = (a, b) => a + Math.random() * (b - a);
  // 不规则六边形薄片（有厚度），和本体碎片同一种语言，但这是能飞出去的那种。
  const geo = (() => {
    const sh = new THREE.Shape(), n = 6;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + rand(-0.3, 0.3), r = rand(0.65, 1.05);
      i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.32, bevelEnabled: false });
    g.translate(0, 0, -0.16); g.computeVertexNormals();
    return g;
  })();
  const mesh = new THREE.InstancedMesh(geo,
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 }), DEBRIS_MAX);
  mesh.castShadow = true; mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  const colA = new THREE.Color(), colB = new THREE.Color(), colJ = new THREE.Color(), tmpC = new THREE.Color();
  const items = [];
  for (let k = 0; k < DEBRIS_MAX; k++) {
    items.push({ on: false, settled: false });
    mesh.setMatrixAt(k, zeroM); mesh.setColorAt(k, colA.set('#ffffff'));
  }
  let next = 0, seq = 0, floorZ = 0, domeH = 0.3, domeR = 1.0, bagBounds = null; // 六款全有袋：碎片只在袋内飞淌
  const GRAV = 7.2; // 往桌面落的重力（世界单位/秒²），比真重力慢一点，飞得看得清

  function landZ(x, y, th) {
    const r = Math.hypot(x, y);
    const dome = domeH * Math.max(0, 1 - (r / domeR) * (r / domeR));
    return floorZ + dome + th * 0.5;
  }
  function writeMatrix(k, it) {
    dummy.position.copy(it.p); dummy.quaternion.copy(it.q);
    dummy.scale.set(it.s * it.sx, it.s * it.sy, it.s);
    dummy.updateMatrix(); mesh.setMatrixAt(k, dummy.matrix);
  }
  return {
    mesh,
    get max() { return DEBRIS_MAX; },
    get activeCount() { return items.reduce((a, it) => a + (it.on ? 1 : 0), 0); },
    get settledCount() { return items.reduce((a, it) => a + (it.on && it.settled ? 1 : 0), 0); },
    get movingCount() { return items.reduce((a, it) => a + (it.on && (!it.settled || it.flatT < 1) ? 1 : 0), 0); },
    attach(scene) { scene.add(mesh); },
    configure(cfg) {
      if (typeof cfg.floorZ === 'number') floorZ = cfg.floorZ;
      if (typeof cfg.domeH === 'number') domeH = cfg.domeH;
      if (typeof cfg.domeR === 'number' && cfg.domeR > 0) domeR = cfg.domeR;
      bagBounds = cfg.bounds || null;
    },
    // 从 (x,y,z) 弹出一批碎片：colors=[壳色1,壳色2]，juiceColor 可选（爆浆时混几片汁色）。
    spawnBurst(o) {
      const count = Math.max(0, Math.min(Math.round(o.count || 0), DEBRIS_MAX));
      const power = o.power || 1;
      colA.set(o.colors && o.colors[0] || '#E8D9BE');
      colB.set(o.colors && o.colors[1] || o.colors && o.colors[0] || '#E8D9BE');
      const hasJuice = !!o.juiceColor;
      if (hasJuice) colJ.set(o.juiceColor);
      const coreCol = new THREE.Color(o.coreColor || o.colors && o.colors[1] || '#FFF3DE'); // 碎片边缘/翻面露内芯色
      const juiceRatio = hasJuice ? (o.juiceRatio ?? 0.3) : 0;
      for (let i = 0; i < count; i++) {
        const k = next; next = (next + 1) % DEBRIS_MAX;
        // 出射方向：从本体中心往外 + 随机散开，往上（+z）弹起
        let dx = o.x + rand(-0.35, 0.35), dy = o.y + rand(-0.35, 0.35);
        const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
        const a = rand(0, Math.PI * 2), spread = rand(0.25, 0.85);
        const vx = (dx * rand(0.7, 1.5) + Math.cos(a) * spread) * power;
        const vy = (dy * rand(0.7, 1.5) + Math.sin(a) * spread) * power;
        const vz = rand(1.4, 3.2) * power; // 深扒参数 vz 1.4~3.2
        const tier = Math.random(); // 大小三档混：小渣多、大片少
        const s = (tier < 0.5 ? rand(0.04, 0.07) : tier < 0.82 ? rand(0.07, 0.11) : rand(0.11, 0.17)) * (o.sizeMul || 1);
        items[k] = {
          on: true, settled: false, flatT: 0, born: ++seq, fading: false, fadeT: 0,
          p: new THREE.Vector3(o.x + rand(-0.08, 0.08), o.y + rand(-0.08, 0.08), o.z + rand(0, 0.05)),
          v: new THREE.Vector3(vx, vy, vz),
          q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(0, 6), rand(0, 6), rand(0, 6))),
          spin: new THREE.Vector3(rand(-11, 11), rand(-11, 11), rand(-11, 11)),
          s, sx: rand(0.75, 1.2), sy: rand(0.65, 1.05), th: s * 0.32,
          flatQ: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(-0.16, 0.16), rand(-0.16, 0.16), rand(0, 6.28)))
        };
        tmpC.copy(colA).lerp(colB, Math.random());
        if (Math.random() < 0.35) tmpC.lerp(coreCol, rand(0.35, 0.75)); // 约三成碎片带内芯色
        if (Math.random() < juiceRatio) tmpC.copy(colJ).lerp(colB, rand(0, 0.25));
        mesh.setColorAt(k, tmpC);
        writeMatrix(k, items[k]);
      }
      if (count) { mesh.instanceColor.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true; }
      return count;
    },
    // 推进一帧；返回 {landed, landK} 供主程序放落地哒声。
    update(dt) {
      let landed = 0, landK = 0, dirty = false;
      const step = Math.min(dt, 0.05);
      // 接近上限（>72）：最旧的已落碎片开始淡出（缩小），腾位给新爆发，不硬消失。
      let active = 0; for (const it of items) if (it.on && !it.fading) active++;
      if (active > 72) {
        let oldest = null;
        for (const it of items) if (it.on && it.settled && !it.fading && (!oldest || it.born < oldest.born)) oldest = it;
        if (oldest) { oldest.fading = true; oldest.fadeT = 0; }
      }
      for (let k = 0; k < DEBRIS_MAX; k++) {
        const it = items[k];
        if (!it.on) continue;
        if (it.fading) {
          it.fadeT += step / 0.6;
          if (it.fadeT >= 1) { items[k] = { on: false, settled: false }; mesh.setMatrixAt(k, zeroM); }
          else { const sc = 1 - it.fadeT; dummy.position.copy(it.p); dummy.quaternion.copy(it.q);
            dummy.scale.set(it.s * it.sx * sc, it.s * it.sy * sc, it.s * sc);
            dummy.updateMatrix(); mesh.setMatrixAt(k, dummy.matrix); }
          dirty = true; continue;
        }
        if (it.settled) {
          if (it.flatT < 1) { // 落稳后慢慢躺平，留一地
            it.flatT = Math.min(1, it.flatT + step * 5);
            it.q.slerp(it.flatQ, 1 - Math.exp(-step * 7));
            writeMatrix(k, it); dirty = true;
          }
          continue;
        }
        it.v.z -= GRAV * step;
        it.p.addScaledVector(it.v, step);
        if (bagBounds && typeof bagContainPoint === 'function') {
          // 袋内围堵：撞热封边/袋面反弹衰减，不穿袋（ceil 是袋面高度）
          bagContainPoint(it.p, it.v, bagBounds, it.s * 0.6);
        } else {
          const rr = Math.hypot(it.p.x, it.p.y);
          if (rr > 2.35) { // 别飞出画面/盘子
            const nx = it.p.x / rr, ny = it.p.y / rr;
            it.p.x = nx * 2.35; it.p.y = ny * 2.35;
            const vn = it.v.x * nx + it.v.y * ny;
            if (vn > 0) { it.v.x -= 1.4 * vn * nx; it.v.y -= 1.4 * vn * ny; }
          }
        }
        const lz = landZ(it.p.x, it.p.y, it.th);
        if (it.p.z <= lz && it.v.z < 0) {
          it.p.z = lz;
          if (Math.abs(it.v.z) > 1.15) { // 弹一下再落，哒一声
            landed++; landK = Math.max(landK, Math.min(1, Math.abs(it.v.z) / 3));
            it.v.z *= -0.32; it.v.x *= 0.55; it.v.y *= 0.55; it.spin.multiplyScalar(0.45);
          } else {
            it.settled = true; it.v.set(0, 0, 0); it.spin.set(0, 0, 0);
            landed++; landK = Math.max(landK, 0.35);
          }
        }
        if (!it.settled) {
          const e = new THREE.Euler(it.spin.x * step, it.spin.y * step, it.spin.z * step);
          it.q.premultiply(new THREE.Quaternion().setFromEuler(e));
        }
        writeMatrix(k, it); dirty = true;
      }
      if (dirty) mesh.instanceMatrix.needsUpdate = true;
      return { landed, landK };
    },
    clear() {
      for (let k = 0; k < DEBRIS_MAX; k++) { items[k] = { on: false, settled: false }; mesh.setMatrixAt(k, zeroM); }
      next = 0; seq = 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createCrushTracker, rubIntensity, DEBRIS_MAX, STAGE_AT, stageOf, CHARGE_WIN, chargeState, createComboTracker };
}
