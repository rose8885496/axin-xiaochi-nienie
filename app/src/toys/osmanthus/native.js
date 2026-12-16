'use strict';

// 酒酿圆子（原生版）：和其余五款共用主场景软体物理/脆壳/音效震动。
// 不再用 iframe + 4.43MB GLB + 第二个 WebGL2 上下文——那条路径在 iPhone 上
// 一直「加载中」（layout 消息不回），iPad 上双上下文+大 FBO 更容易被回收。
// 造型：一袋酒酿，袋面隆起四颗圆子的鼓包，捏下去脆壳裂开、酒酿汁爆出。
function shapeOsmanthus(x, y, z) {
  const t = (z + 1) / 2;                       // 0 袋底 → 1 袋面
  let height = -0.46 + 0.92 * Math.pow(t, 0.9);
  // 袋身轮廓：中间鼓、上下收，像装满酒酿的软袋
  const profile = 1.16 * (0.86 + 0.22 * Math.sin(Math.PI * Math.min(t * 1.08, 1)));
  const px = x * profile, py = y * profile * 0.92;
  // 四颗圆子在袋面顶起的鼓包
  if (z > 0) {
    let bump = 0;
    for (const [cx, cy] of [[-0.44, -0.34], [0.44, -0.34], [-0.44, 0.34], [0.44, 0.34]]) {
      const d2 = (px - cx) * (px - cx) + (py - cy) * (py - cy);
      bump += Math.exp(-d2 / 0.085);
    }
    height += 0.15 * Math.min(bump, 1.15) * z;
  }
  if (height < -0.44) height = -0.44 + (height + 0.44) * 0.25;   // 袋底坐平
  return [px, py, height];
}

// 贴图：u 绕袋一周，v 从袋底到袋面（uvAxis=2，画布顶部是袋面）
function drawOsmanthus(g, W, H) {
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#F6E3B4');      // 袋面米酒乳白偏黄
  gr.addColorStop(0.45, '#F0D493');
  gr.addColorStop(1, '#E3B96A');      // 袋底酒酿沉淀
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // 米粒：乳白小椭圆浮在酒酿里
  for (let k = 0; k < 700; k++) {
    g.fillStyle = rnd() < 0.6 ? 'rgba(255,250,235,0.55)' : 'rgba(222,186,116,0.5)';
    g.beginPath();
    g.ellipse(rnd() * W, rnd() * H, 3 + rnd() * 7, 2 + rnd() * 4, rnd() * 3, 0, 6.29);
    g.fill();
  }
  // 四颗粉白圆子：绕袋一周等距，贴在袋面上半部，带柔和高光和底部阴影
  for (let k = 0; k < 4; k++) {
    const cx = (k + 0.5) / 4 * W, cy = H * 0.30, r = W * 0.105;
    const ball = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.15, cx, cy, r);
    ball.addColorStop(0, '#FFFEF8');
    ball.addColorStop(0.55, '#FFF6E6');
    ball.addColorStop(0.88, '#F3DFC0');
    ball.addColorStop(1, 'rgba(227,192,138,0)');
    g.fillStyle = ball;
    g.beginPath(); g.ellipse(cx, cy, r, r * 0.92, 0, 0, 6.29); g.fill();
    // 圆子表面的粉色糯米光泽
    g.fillStyle = 'rgba(255,214,196,0.35)';
    g.beginPath(); g.ellipse(cx - r * 0.25, cy - r * 0.3, r * 0.42, r * 0.3, -0.5, 0, 6.29); g.fill();
  }
  // 枸杞红点 + 桂花碎
  for (let k = 0; k < 26; k++) {
    const x = rnd() * W, y = H * 0.12 + rnd() * H * 0.7;
    g.fillStyle = '#C23A24';
    g.beginPath(); g.ellipse(x, y, 7 + rnd() * 5, 4.5 + rnd() * 3, rnd() * 3, 0, 6.29); g.fill();
    g.fillStyle = 'rgba(255,180,150,0.6)';
    g.beginPath(); g.ellipse(x - 2, y - 1.5, 3, 1.8, 0, 0, 6.29); g.fill();
  }
  g.fillStyle = 'rgba(196,138,52,0.65)';
  for (let k = 0; k < 160; k++) {
    g.save(); g.translate(rnd() * W, rnd() * H); g.rotate(rnd() * 3);
    g.fillRect(-3, -1.2, 6, 2.4); g.restore();
  }
  // 湿润光泽
  const sheen = g.createLinearGradient(0, 0, W, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.14)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sheen; g.fillRect(0, 0, W, H);
}
