'use strict';

// 爆浆小笼包：包体立在蒸笼上，轴朝上（z），不再是侧躺的圆球。
// 扁圆包身、顶部 18 道褶子向中心收口、中间小揪揪，底部坐平。
function shapeTomato(x, y, z) {
  const ang = Math.atan2(y, x);
  const rxy = Math.hypot(x, y);
  // 高度：z 从 -1（底）到 1（顶），映射成扁包高
  const t = (z + 1) / 2;
  let height = -0.52 + 1.18 * Math.pow(t, 0.92);
  // 包身轮廓：底部最宽、腰部微收、顶部向收口聚拢
  let profile = 1.06 * (0.82 + 0.30 * Math.sin(Math.PI * Math.min(t * 1.12, 1)));
  if (t > 0.78) profile *= 1 - 0.55 * Math.pow((t - 0.78) / 0.22, 1.6);
  // 褶子：越靠近顶部越深的放射状凹槽
  const pleatDepth = 0.055 * Math.pow(Math.max(0, t - 0.35) / 0.65, 1.5);
  profile *= 1 - pleatDepth * (0.5 + 0.5 * Math.cos(18 * ang));
  height -= pleatDepth * 0.55 * (0.5 + 0.5 * Math.cos(18 * ang)) * rxy;
  // 顶部小揪揪：中心一小团面结
  if (t > 0.9) {
    const knot = Math.exp(-(rxy * rxy) / 0.012);
    height += 0.10 * knot * ((t - 0.9) / 0.1);
    profile *= 1 - 0.35 * knot;
  }
  // 底部坐平
  if (height < -0.50) height = -0.50 + (height + 0.50) * 0.25;
  return [x * profile, y * profile * 0.96, height];
}

// 爆浆小笼包贴图：u 是绕包一周，v 是从底到顶（见 clay-surface 的 uvAxis）
function drawTomato(g, W, H) {
  // 面皮：哑光米白，带一点蒸汽润泽，不发亮发白
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#E8D3AC');      // 顶部收口（v=1 在画布顶部）
  gr.addColorStop(0.18, '#F2E2C4');
  gr.addColorStop(0.55, '#F5E8CE');
  gr.addColorStop(0.85, '#EFDDBB');
  gr.addColorStop(1, '#E2C99C');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // 面皮细纹：揉面留下的浅色斑驳
  for (let k = 0; k < 900; k++) {
    const x = rnd() * W, y = rnd() * H, r = 4 + rnd() * 16;
    g.fillStyle = rnd() < 0.5 ? 'rgba(214,182,128,0.16)' : 'rgba(255,248,232,0.20)';
    g.beginPath(); g.ellipse(x, y, r, r * 0.55, rnd() * 3, 0, 6.29); g.fill();
  }
  // 18 道褶子：从顶部收口向下放射的明暗线，越往下越淡
  for (let k = 0; k < 18; k++) {
    const x = k / 18 * W;
    const lg = g.createLinearGradient(x - 34, 0, x + 34, 0);
    lg.addColorStop(0, 'rgba(176,138,84,0)');
    lg.addColorStop(0.5, 'rgba(176,138,84,0.42)');
    lg.addColorStop(1, 'rgba(176,138,84,0)');
    g.fillStyle = lg; g.fillRect(x - 34, 0, 68, H * 0.62);
    g.strokeStyle = 'rgba(150,112,62,0.55)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(x, 6);
    g.lineTo(x + 16, H * 0.30); g.lineTo(x + 8, H * 0.58); g.stroke();
    // 褶子旁的高光棱
    g.strokeStyle = 'rgba(255,250,238,0.55)'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(x + W / 36, 10);
    g.lineTo(x + W / 36 + 14, H * 0.30); g.lineTo(x + W / 36 + 6, H * 0.55); g.stroke();
  }
  // 顶部收口面结：深一号的旋涡感
  const knot = g.createLinearGradient(0, 0, 0, H * 0.13);
  knot.addColorStop(0, '#C9A468'); knot.addColorStop(0.6, '#DEC08E'); knot.addColorStop(1, 'rgba(222,192,142,0)');
  g.fillStyle = knot; g.fillRect(0, 0, W, H * 0.13);
  g.strokeStyle = 'rgba(140,102,54,0.6)'; g.lineWidth = 3;
  for (let k = 0; k < 18; k++) {
    const x = (k + 0.5) / 18 * W;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 26, H * 0.11); g.stroke();
  }
  // 葱花只点在收口附近，少量
  g.fillStyle = '#4E8A3E';
  for (let k = 0; k < 46; k++) {
    const x = rnd() * W, y = H * 0.02 + rnd() * H * 0.20;
    g.save(); g.translate(x, y); g.rotate(rnd() * 3); g.fillRect(-8, -2.5, 16, 5); g.restore();
  }
  // 底部一圈垫纸/蒸笼影：浅褐横纹
  g.fillStyle = 'rgba(196,158,102,0.55)'; g.fillRect(0, H * 0.94, W, H * 0.06);
  g.fillStyle = 'rgba(160,122,70,0.5)';
  for (let x = 0; x < W; x += 26) g.fillRect(x, H * 0.94, 3, H * 0.06);
}
