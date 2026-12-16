'use strict';
/*
 * 撕奶茶封口膜 — 阿信小吃摊捏捏 v3 解压专区
 * 玩法灵感来自 CatsJuice/sticker-forge（MIT，见 LICENSE / THIRD_PARTY_NOTICES.md）：
 * 抓边拖撕、卷起露背面、撕拉声随拖速变化。
 * 本页为原创轻量 Canvas 2D 实现（未包含上游代码），零依赖、零外链，
 * 触屏用 Pointer Events + setPointerCapture + touch-action:none。
 */
(function () {
  var canvas = document.getElementById('stage');
  var ctx = canvas.getContext('2d');
  var hintEl = document.getElementById('hint');
  var barEl = document.getElementById('progressBar');
  var progressTextEl = document.getElementById('progressText');
  var donePanel = document.getElementById('donePanel');
  var loadingEl = document.getElementById('loading');

  var W = 0, H = 0, DPR = 1;
  var cx = 0, cy = 0, R = 100; // 封口膜圆心与半径（CSS 像素）

  // ---- 撕膜状态 ----
  // 抓取点 A 在膜边缘上，手指拖到 D；折线是 A-D 的垂直平分线，
  // 已撕部分沿折线翻折（镜像）露背面，剩余部分还贴在杯口。
  var state = 'idle'; // idle | dragging | springback | completing | done
  var anchor = null;  // A
  var drag = null;    // D（当前翻折后的抓取点位置）
  var activePointerId = null;
  var peelFrac = 0;
  var flapAlpha = 1;
  var anim = null;    // {from,to,t0,dur,next}
  var everGrabbed = false;
  var grabOffset = { x: 0, y: 0 }; // 热区内抓取时手指与膜边锚点的差，避免一抓就跳撕
  var lastMoveAt = 0, lastDragPos = null, dragSpeed = 0;

  // ================= 封口膜贴图（程序绘制，1024） =================
  var TEX = 1024;
  var tex = document.createElement('canvas');
  tex.width = TEX; tex.height = TEX;
  (function paintFilm() {
    var g = tex.getContext('2d');
    var c = TEX / 2;
    var grad = g.createRadialGradient(c - 140, c - 180, 80, c, c, c);
    grad.addColorStop(0, '#fff8ea');
    grad.addColorStop(0.55, '#ffe9c9');
    grad.addColorStop(1, '#ffd9a8');
    g.fillStyle = grad;
    g.beginPath(); g.arc(c, c, c, 0, Math.PI * 2); g.fill();

    // 波点
    g.fillStyle = 'rgba(255,150,110,0.35)';
    for (var y = 60; y < TEX; y += 92) {
      for (var x = 60; x < TEX; x += 92) {
        var ox = ((y / 92) % 2) * 46;
        g.beginPath(); g.arc(x + ox, y, 13, 0, Math.PI * 2); g.fill();
      }
    }
    // 外圈齿边感（封口压纹）
    g.strokeStyle = '#ff8a5c'; g.lineWidth = 26;
    g.beginPath(); g.arc(c, c, c - 34, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 6; g.setLineDash([4, 26]);
    g.beginPath(); g.arc(c, c, c - 34, 0, Math.PI * 2); g.stroke();
    g.setLineDash([]);
    g.strokeStyle = '#e56b3d'; g.lineWidth = 5;
    g.beginPath(); g.arc(c, c, c - 66, 0, Math.PI * 2); g.stroke();

    // 中央徽章
    g.fillStyle = '#ff7a59';
    g.beginPath(); g.arc(c, c - 30, 300, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff8ea'; g.lineWidth = 10;
    g.beginPath(); g.arc(c, c - 30, 272, 0, Math.PI * 2); g.stroke();

    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff8ea';
    g.font = '900 138px "PingFang SC","Microsoft YaHei",sans-serif';
    g.fillText('阿信', c, c - 168);
    g.fillText('小吃摊', c, c - 22);
    g.font = '700 58px "PingFang SC","Microsoft YaHei",sans-serif';
    g.fillText('珍珠奶茶 · 现做现封', c, c + 96);

    // 一排珍珠
    for (var i = -3; i <= 3; i++) {
      var px = c + i * 86, py = c + 330 - Math.abs(i) * 10;
      g.fillStyle = '#4a2c17';
      g.beginPath(); g.arc(px, py, 34, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.beginPath(); g.arc(px - 11, py - 12, 10, 0, Math.PI * 2); g.fill();
    }
    // 边缘小字提示（撕的时候能看到方向感）
    g.fillStyle = 'rgba(165,84,40,0.9)';
    g.font = '700 40px "PingFang SC","Microsoft YaHei",sans-serif';
    g.fillText('抓 边 撕 开', c, 118);
    g.fillText('抓 边 撕 开', c, TEX - 118);
  })();

  // 珍珠位置（茶面用，相对圆心、半径归一化，固定种子避免闪烁）
  var pearls = [];
  (function () {
    var seed = 42;
    function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
    for (var i = 0; i < 46; i++) {
      var a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.86;
      pearls.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, s: 0.055 + rnd() * 0.045 });
    }
  })();

  // ================= 声音（Web Audio 合成撕拉声） =================
  var audio = null, soundOn = true;
  function ensureAudio() {
    if (audio || !soundOn) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    var ac = new AC();
    var len = ac.sampleRate;
    var buf = ac.createBuffer(1, len, ac.sampleRate);
    var data = buf.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) { // 粉红ish噪声，撕膜更像
      var white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      data[i] = last * 2.4;
    }
    var src = ac.createBufferSource();
    src.buffer = buf; src.loop = true;
    var filter = ac.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 1600; filter.Q.value = 0.7;
    var gain = ac.createGain(); gain.gain.value = 0;
    src.connect(filter); filter.connect(gain); gain.connect(ac.destination);
    src.start();
    audio = { ac: ac, filter: filter, gain: gain };
  }
  function peelSound(speed, fracDelta) {
    if (!audio || !soundOn) return;
    var t = audio.ac.currentTime;
    var level = Math.min(0.32, speed * 0.00045 + Math.abs(fracDelta) * 2.2);
    audio.gain.gain.cancelScheduledValues(t);
    audio.gain.gain.setTargetAtTime(level, t, 0.03);
    audio.filter.frequency.setTargetAtTime(1100 + Math.min(2600, speed * 2.2), t, 0.05);
    // 随机噼啪：黏胶一格一格松开的感觉
    if (speed > 60 && Math.random() < 0.35) crackle();
  }
  function quietPeel() {
    if (!audio) return;
    audio.gain.gain.setTargetAtTime(0, audio.ac.currentTime, 0.08);
  }
  function crackle() {
    if (!audio || !soundOn) return;
    var ac = audio.ac, t = ac.currentTime;
    var osc = ac.createOscillator(), g = ac.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2400 + Math.random() * 2200, t);
    g.gain.setValueAtTime(0.045, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
    osc.connect(g); g.connect(ac.destination);
    osc.start(t); osc.stop(t + 0.04);
  }
  function popSound() {
    if (!audio || !soundOn) return;
    var ac = audio.ac, t = ac.currentTime;
    [660, 990].forEach(function (f, i) {
      var osc = ac.createOscillator(), g = ac.createGain();
      osc.type = 'sine'; osc.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.16, t + i * 0.11 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.11 + 0.34);
      osc.connect(g); g.connect(ac.destination);
      osc.start(t + i * 0.11); osc.stop(t + i * 0.11 + 0.4);
    });
  }

  // ================= 几何 =================
  function fold() {
    // 返回折线中点 M 与法向 n（A→D 方向）；无撕动时 null
    if (!anchor || !drag) return null;
    var dx = drag.x - anchor.x, dy = drag.y - anchor.y;
    var len = Math.hypot(dx, dy);
    if (len < 2) return null;
    return {
      mx: (anchor.x + drag.x) / 2, my: (anchor.y + drag.y) / 2,
      nx: dx / len, ny: dy / len, len: len
    };
  }
  function computeFrac(f) {
    if (!f) return 0;
    var s = ((f.mx - cx) * f.nx + (f.my - cy) * f.ny) / R; // -1..1
    if (s <= -1) return 0;
    if (s >= 1) return 1;
    // 圆在 s 以下的面积占比
    return (Math.acos(-s) + s * Math.sqrt(1 - s * s)) / Math.PI;
  }
  function halfPlanePath(f, keepNegativeSide) {
    // 大矩形覆盖折线一侧（negative: (x-M)·n<0 已撕侧；positive: 还贴着的一侧）
    var sign = keepNegativeSide ? -1 : 1;
    var tx = -f.ny, ty = f.nx, L = R * 4;
    ctx.beginPath();
    ctx.moveTo(f.mx + tx * L, f.my + ty * L);
    ctx.lineTo(f.mx - tx * L, f.my - ty * L);
    ctx.lineTo(f.mx - tx * L + f.nx * L * sign, f.my - ty * L + f.ny * L * sign);
    ctx.lineTo(f.mx + tx * L + f.nx * L * sign, f.my + ty * L + f.ny * L * sign);
    ctx.closePath();
  }

  // ================= 绘制 =================
  function drawBackground() {
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#fff6e3');
    grad.addColorStop(0.62, '#ffe8c4');
    grad.addColorStop(1, '#ffd9a8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // 桌面
    ctx.fillStyle = 'rgba(190,120,60,0.20)';
    ctx.fillRect(0, cy + R * 1.58, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + R * 1.62, R * 1.05, R * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    // 散落小珍珠装饰
    ctx.fillStyle = 'rgba(74,44,23,0.16)';
    var spots = [[0.08, 0.24], [0.92, 0.2], [0.12, 0.78], [0.9, 0.82], [0.2, 0.12], [0.82, 0.66]];
    for (var i = 0; i < spots.length; i++) {
      ctx.beginPath();
      ctx.arc(W * spots[i][0], H * spots[i][1], 9 + (i % 3) * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCupBody() {
    var topY = cy + R * 0.18, botY = cy + R * 1.58;
    var topHalf = R * 0.88, botHalf = R * 0.64;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - topHalf, topY);
    ctx.lineTo(cx - botHalf, botY - R * 0.12);
    ctx.quadraticCurveTo(cx - botHalf, botY, cx - botHalf + R * 0.14, botY);
    ctx.lineTo(cx + botHalf - R * 0.14, botY);
    ctx.quadraticCurveTo(cx + botHalf, botY, cx + botHalf, botY - R * 0.12);
    ctx.lineTo(cx + topHalf, topY);
    ctx.closePath();
    var grad = ctx.createLinearGradient(0, topY, 0, botY);
    grad.addColorStop(0, '#f2c184');
    grad.addColorStop(0.45, '#e09a52');
    grad.addColorStop(1, '#b96f2e');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.clip();
    // 杯底珍珠层
    ctx.fillStyle = 'rgba(58,32,14,0.92)';
    for (var i = 0; i < 26; i++) {
      var px = cx - botHalf + (i % 9) * (botHalf * 2 / 8) + ((i / 9 | 0) % 2) * 12;
      var py = botY - 14 - (i / 9 | 0) * R * 0.11;
      ctx.beginPath(); ctx.arc(px, py, R * 0.075, 0, Math.PI * 2); ctx.fill();
    }
    // 高光
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(cx - topHalf * 0.72, topY, R * 0.16, botY - topY);
    // 杯身字
    ctx.fillStyle = 'rgba(255,248,234,0.95)';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 ' + Math.round(R * 0.30) + 'px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('阿信小吃摊', cx, cy + R * 0.86);
    ctx.font = '700 ' + Math.round(R * 0.15) + 'px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('珍 珠 奶 茶', cx, cy + R * 1.14);
    ctx.restore();
    ctx.strokeStyle = 'rgba(74,44,23,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - topHalf, topY);
    ctx.lineTo(cx - botHalf, botY - R * 0.12);
    ctx.quadraticCurveTo(cx - botHalf, botY, cx - botHalf + R * 0.14, botY);
    ctx.lineTo(cx + botHalf - R * 0.14, botY);
    ctx.quadraticCurveTo(cx + botHalf, botY, cx + botHalf, botY - R * 0.12);
    ctx.lineTo(cx + topHalf, topY);
    ctx.stroke();
  }

  function drawTea(f) {
    // 茶面（整圆先画，膜盖住未撕部分）
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    var grad = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R);
    grad.addColorStop(0, '#f7cf96');
    grad.addColorStop(0.6, '#e3a55e');
    grad.addColorStop(1, '#c47c36');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    // 奶盖旋纹
    ctx.strokeStyle = 'rgba(255,246,224,0.55)';
    ctx.lineWidth = R * 0.07; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.55, 0.4, 2.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.32, 3.4, 5.6); ctx.stroke();
    // 冰块
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    [[-0.45, -0.3, 0.3], [0.4, 0.42, -0.4], [0.55, -0.45, 0.9]].forEach(function (b) {
      ctx.save();
      ctx.translate(cx + b[0] * R, cy + b[1] * R);
      ctx.rotate(b[2]);
      var s = R * 0.24;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-s / 2, -s / 2, s, s, s * 0.25); else ctx.rect(-s / 2, -s / 2, s, s);
      ctx.fill();
      ctx.restore();
    });
    // 珍珠
    for (var i = 0; i < pearls.length; i++) {
      var p = pearls[i];
      ctx.fillStyle = '#3a2010';
      ctx.beginPath(); ctx.arc(cx + p.x * R, cy + p.y * R, p.s * R, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.arc(cx + p.x * R - p.s * R * 0.35, cy + p.y * R - p.s * R * 0.4, p.s * R * 0.32, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // 吸管：只在已撕开区域露出
    if (f && peelFrac > 0.04) {
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
      halfPlanePath(f, true); ctx.clip();
      ctx.translate(cx, cy);
      ctx.rotate(-0.42);
      ctx.fillStyle = '#ff7a59';
      var sw = R * 0.15;
      ctx.fillRect(-sw / 2, -R * 1.25, sw, R * 1.45);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (var y = -R * 1.25; y < R * 0.2; y += R * 0.22) ctx.fillRect(-sw / 2, y, sw, R * 0.09);
      ctx.restore();
    }
    if (state === 'done') {
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(-0.42);
      ctx.fillStyle = '#ff7a59';
      var sw2 = R * 0.15;
      ctx.fillRect(-sw2 / 2, -R * 1.3, sw2, R * 1.5);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (var y2 = -R * 1.3; y2 < R * 0.2; y2 += R * 0.22) ctx.fillRect(-sw2 / 2, y2, sw2, R * 0.09);
      ctx.restore();
    }
  }

  function drawRemainingFilm(f) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    if (f) { halfPlanePath(f, false); ctx.clip(); }
    ctx.drawImage(tex, cx - R, cy - R, R * 2, R * 2);
    // 膜面光泽
    var sheen = ctx.createLinearGradient(cx - R, cy - R, cx + R * 0.4, cy + R);
    sheen.addColorStop(0, 'rgba(255,255,255,0.34)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    ctx.restore();
    // 杯口圈
    ctx.strokeStyle = 'rgba(74,44,23,0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    // 折线处黏胶亮边
    if (f && peelFrac > 0.005 && peelFrac < 0.995) {
      var tx = -f.ny, ty = f.nx;
      // 折线与圆的交点半弦长
      var sDist = (f.mx - cx) * f.nx + (f.my - cy) * f.ny;
      var half = Math.sqrt(Math.max(0, R * R - sDist * sDist));
      var footX = cx + f.nx * sDist, footY = cy + f.ny * sDist;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(footX + tx * half, footY + ty * half);
      ctx.lineTo(footX - tx * half, footY - ty * half);
      ctx.stroke();
      // 折线下方阴影（卷起的膜投在茶面上）
      ctx.strokeStyle = 'rgba(74,44,23,0.20)';
      ctx.lineWidth = R * 0.09;
      ctx.beginPath();
      ctx.moveTo(footX + tx * half - f.nx * R * 0.05, footY + ty * half - f.ny * R * 0.05);
      ctx.lineTo(footX - tx * half - f.nx * R * 0.05, footY - ty * half - f.ny * R * 0.05);
      ctx.stroke();
    }
  }

  function drawFlap(f) {
    if (!f || peelFrac <= 0.002 || flapAlpha <= 0) return;
    // 反射变换：把已撕区域沿折线翻过去，露背面
    var nx = f.nx, ny = f.ny;
    var a = 1 - 2 * nx * nx, b = -2 * nx * ny, c2 = -2 * nx * ny, d = 1 - 2 * ny * ny;
    var mdotn = f.mx * nx + f.my * ny;
    var e = 2 * mdotn * nx, ff = 2 * mdotn * ny;
    var rcx = a * cx + c2 * cy + e, rcy = b * cx + d * cy + ff; // 反射后的圆心

    ctx.save();
    ctx.globalAlpha = flapAlpha;
    // 翻起的膜在茶面/背景上的投影
    ctx.save();
    ctx.translate(10, 16);
    ctx.beginPath(); ctx.arc(rcx, rcy, R, 0, Math.PI * 2); ctx.clip();
    halfPlanePath(f, false); ctx.clip();
    ctx.fillStyle = 'rgba(74,44,23,0.20)';
    ctx.fillRect(rcx - R, rcy - R, R * 2, R * 2);
    ctx.restore();

    // 膜背面：镜像贴图 + 奶白胶面
    ctx.beginPath(); ctx.arc(rcx, rcy, R, 0, Math.PI * 2); ctx.clip();
    halfPlanePath(f, false); ctx.clip();
    ctx.fillStyle = '#fff6e6';
    ctx.fillRect(rcx - R, rcy - R, R * 2, R * 2);
    ctx.save();
    ctx.transform(a, b, c2, d, e, ff);
    ctx.globalAlpha = flapAlpha * 0.5;
    ctx.drawImage(tex, cx - R, cy - R, R * 2, R * 2);
    ctx.restore();
    // 卷曲光影：靠折线亮、远端暗
    var grad = ctx.createLinearGradient(f.mx, f.my, f.mx + nx * R * 1.6, f.my + ny * R * 1.6);
    grad.addColorStop(0, 'rgba(255,255,255,0.75)');
    grad.addColorStop(0.18, 'rgba(255,255,255,0.05)');
    grad.addColorStop(1, 'rgba(160,95,45,0.30)');
    ctx.fillStyle = grad;
    ctx.fillRect(rcx - R, rcy - R, R * 2, R * 2);
    ctx.restore();

    // 抓取点小圆点（手指捏住的地方）
    if (state === 'dragging' && drag) {
      ctx.save();
      ctx.globalAlpha = flapAlpha;
      ctx.fillStyle = '#ff7a59';
      ctx.strokeStyle = '#fff8ea'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(drag.x, drag.y, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  function drawHintTab(now) {
    if (everGrabbed || state !== 'idle') return;
    var pulse = 0.5 + 0.5 * Math.sin(now / 420);
    // 边缘一圈呼吸光，示意整圈都能抓
    ctx.save();
    ctx.strokeStyle = 'rgba(255,122,89,' + (0.35 + pulse * 0.4) + ')';
    ctx.lineWidth = 10 + pulse * 6;
    ctx.beginPath(); ctx.arc(cx, cy, R + 8, 0, Math.PI * 2); ctx.stroke();
    // 右下角翘起的小角 + 手指点
    var ang = Math.PI * 0.28;
    var hx = cx + Math.cos(ang) * R, hy = cy + Math.sin(ang) * R;
    var lift = 14 + pulse * 16;
    ctx.fillStyle = '#fff6e6';
    ctx.strokeStyle = '#e56b3d'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hx - 52, hy + 6);
    ctx.quadraticCurveTo(hx + lift, hy + lift, hx + 6, hy - 52);
    ctx.quadraticCurveTo(hx - 14, hy - 14, hx - 52, hy + 6);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,122,89,0.9)';
    ctx.beginPath(); ctx.arc(hx + lift * 0.7, hy + lift * 0.7, 20 + pulse * 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff8ea';
    ctx.font = '700 22px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('抓', hx + lift * 0.7, hy + lift * 0.7 + 1);
    ctx.restore();
  }

  function render(now) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawBackground();
    drawCupBody();
    var f = fold();
    peelFrac = computeFrac(f);
    drawTea(f);
    if (state !== 'done') {
      drawRemainingFilm(f);
      drawFlap(f);
    }
    drawHintTab(now || performance.now());
    updateHud();
  }

  var lastHudPct = -1;
  function updateHud() {
    var pct = state === 'done' ? 100 : Math.round(peelFrac * 100);
    if (pct === lastHudPct) return;
    lastHudPct = pct;
    barEl.style.width = pct + '%';
    progressTextEl.textContent = pct === 0 ? '还没撕开' : (pct >= 100 ? '全撕开啦' : '撕开 ' + pct + '%');
  }

  // ================= 动画 =================
  var rafId = null;
  function loop(now) {
    rafId = requestAnimationFrame(loop);
    if (anim) {
      var t = Math.min(1, (now - anim.t0) / anim.dur);
      var ease = anim.ease ? anim.ease(t) : t;
      drag = {
        x: anim.from.x + (anim.to.x - anim.from.x) * ease,
        y: anim.from.y + (anim.to.y - anim.from.y) * ease
      };
      if (anim.fade) flapAlpha = 1 - t;
      if (t >= 1) {
        var next = anim.next;
        anim = null;
        if (next) next();
      }
    }
    render(now);
  }
  function startLoop() { if (rafId === null) rafId = requestAnimationFrame(loop); }

  function springBack() {
    state = 'springback';
    quietPeel();
    var from = { x: drag.x, y: drag.y };
    var to = { x: anchor.x, y: anchor.y };
    anim = {
      from: from, to: to, t0: performance.now(), dur: 460,
      ease: function (t) { // 带一点回弹
        var c1 = 1.4, c3 = c1 + 1;
        return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
      },
      next: function () {
        state = 'idle'; anchor = null; drag = null; flapAlpha = 1;
        hintEl.textContent = '差一点，抓边一口气撕过去';
      }
    };
  }

  function completePeel() {
    state = 'completing';
    var f = fold();
    var dirx = f ? f.nx : 0, diry = f ? f.ny : -1;
    var from = { x: drag.x, y: drag.y };
    var to = { x: drag.x + dirx * R * 2.4, y: drag.y + diry * R * 2.4 - R * 0.5 };
    anim = {
      from: from, to: to, t0: performance.now(), dur: 560, fade: true,
      ease: function (t) { return 1 - Math.pow(1 - t, 3); },
      next: function () {
        state = 'done'; flapAlpha = 1;
        quietPeel(); popSound();
        if (navigator.vibrate) navigator.vibrate(35);
        hintEl.textContent = '撕开啦！';
        donePanel.hidden = false;
        lastHudPct = -1;
      }
    };
  }

  function reset() {
    state = 'idle';
    anchor = null; drag = null; anim = null;
    peelFrac = 0; flapAlpha = 1; activePointerId = null;
    donePanel.hidden = true;
    hintEl.textContent = '抓住封口膜边缘一圈，往中间拖';
    lastHudPct = -1;
    quietPeel();
  }

  // ================= 触屏 / 鼠标（Pointer Events） =================
  function posOf(e) {
    var rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (state !== 'idle' || activePointerId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var p = posOf(e);
    var dist = Math.hypot(p.x - cx, p.y - cy);
    // 大热区：边缘一圈，往外放宽 72px、往里到 0.42R，手指好抓
    if (dist > R + 72 || dist < R * 0.42) return;
    e.preventDefault();
    ensureAudio();
    if (audio && audio.ac.state === 'suspended') audio.ac.resume();
    var ang = Math.atan2(p.y - cy, p.x - cx);
    anchor = { x: cx + Math.cos(ang) * R, y: cy + Math.sin(ang) * R };
    drag = { x: anchor.x, y: anchor.y };
    grabOffset = { x: anchor.x - p.x, y: anchor.y - p.y };
    activePointerId = e.pointerId;
    state = 'dragging';
    everGrabbed = true;
    lastMoveAt = performance.now();
    lastDragPos = p;
    dragSpeed = 0;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 老 Safari 兜底：靠 pointermove 继续 */ }
    canvas.classList.add('grabbing');
    hintEl.textContent = '慢慢撕，听撕拉声…';
  });

  canvas.addEventListener('pointermove', function (e) {
    if (state !== 'dragging' || e.pointerId !== activePointerId) return;
    e.preventDefault();
    var p = posOf(e);
    var now = performance.now();
    var dt = Math.max(1, now - lastMoveAt);
    var moved = lastDragPos ? Math.hypot(p.x - lastDragPos.x, p.y - lastDragPos.y) : 0;
    dragSpeed = dragSpeed * 0.55 + (moved / dt * 1000) * 0.45;
    var prevFrac = peelFrac;
    drag = { x: p.x + grabOffset.x, y: p.y + grabOffset.y };
    // 往杯外拽不算撕：把拖点钳在抓取点切线以内，只能往里/横着撕
    var radialX = (anchor.x - cx) / R, radialY = (anchor.y - cy) / R;
    var outward = (drag.x - anchor.x) * radialX + (drag.y - anchor.y) * radialY;
    if (outward > 0) {
      drag.x -= radialX * outward;
      drag.y -= radialY * outward;
    }
    peelFrac = computeFrac(fold());
    peelSound(dragSpeed, peelFrac - prevFrac);
    lastMoveAt = now;
    lastDragPos = p;
    if (peelFrac >= 0.94) { // 撕到底自动完成
      activePointerId = null;
      canvas.classList.remove('grabbing');
      completePeel();
    }
  });

  function endDrag(e) {
    if (state !== 'dragging' || e.pointerId !== activePointerId) return;
    e.preventDefault();
    activePointerId = null;
    canvas.classList.remove('grabbing');
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* 已释放 */ }
    peelFrac = computeFrac(fold());
    if (peelFrac >= 0.72) completePeel();
    else if (peelFrac > 0.015) springBack();
    else { state = 'idle'; anchor = null; drag = null; quietPeel(); }
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  // ================= 按钮（iPad 点按兜底：pointerup + click 去重） =================
  function bindTap(el, fn) {
    var last = 0;
    function run(e) {
      var now = Date.now();
      if (now - last < 700) return;
      last = now;
      fn(e);
    }
    el.addEventListener('pointerup', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      run(e);
    });
    el.addEventListener('click', run);
  }
  bindTap(document.getElementById('againBtn'), reset);
  bindTap(document.getElementById('resetBtn'), reset);
  var soundBtn = document.getElementById('soundBtn');
  bindTap(soundBtn, function () {
    soundOn = !soundOn;
    soundBtn.textContent = soundOn ? '声音 开' : '声音 关';
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    if (!soundOn) quietPeel();
    else ensureAudio();
  });

  // ================= 尺寸 / 横竖屏 =================
  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    var topPad = H < 560 ? 84 : 118;
    var bottomPad = H < 560 ? 84 : 118;
    var availH = Math.max(280, H - topPad - bottomPad);
    R = Math.max(110, Math.min(W * 0.44, availH * 0.355));
    cx = W / 2;
    cy = topPad + availH * 0.365;
    if (state === 'idle') { anchor = null; drag = null; }
    lastHudPct = -1;
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 60); });

  resize();
  render(performance.now());
  startLoop();
  loadingEl.hidden = true;
})();
