'use strict';

// 小笼包侧躺时褶子收口向上倾斜 32 度，贴着桌面的一侧稍平（形状沿用原版）。
function shapeTomato(x, y, z) {
  const angle = Math.atan2(z, x);
  const radius = 0.93 * (1 + 0.03 * Math.cos(5 * angle) * (1 - y*y));
  const height = (y >= 0 ? 0.8*y : 0.66*y) - 0.09*Math.exp(-(1-y)/0.035) + 0.05*Math.exp(-(1+y)/0.05);
  const tilt = 32 * Math.PI / 180;
  const depth = height*Math.sin(tilt) + z*radius*Math.cos(tilt);
  return [x*radius, height*Math.cos(tilt) - z*radius*Math.sin(tilt), depth < -0.72 ? -0.72 + (depth+0.72)*0.35 : depth];
}

// 爆浆小笼包：米白面皮，顶部褶子收口，撒一点葱花
function drawTomato(g,W,H){
  const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#FBF3E2');gr.addColorStop(0.35,'#F7EAD2');gr.addColorStop(0.7,'#F1DCBB');gr.addColorStop(1,'#E7CDA3');
  g.fillStyle=gr;g.fillRect(0,0,W,H);
  // 面皮褶子：竖向明暗条纹，越靠近顶部收口越密
  for(let k=0;k<28;k++){const x=k/28*W,lg=g.createLinearGradient(x-46,0,x+46,0);
    lg.addColorStop(0,'rgba(190,150,95,0)');lg.addColorStop(0.5,'rgba(190,150,95,0.20)');lg.addColorStop(1,'rgba(190,150,95,0)');g.fillStyle=lg;g.fillRect(x-46,0,92,H*0.72);}
  for(let k=0;k<28;k++){const x=(k+0.5)/28*W;g.strokeStyle='rgba(170,128,72,0.28)';g.lineWidth=3;
    g.beginPath();g.moveTo(x,10);g.lineTo(x+12,H*0.30);g.lineTo(x+4,H*0.62);g.stroke();}
  // 顶部收口小揪揪
  const knot=g.createLinearGradient(0,0,0,H*0.16);knot.addColorStop(0,'#E9D2A8');knot.addColorStop(1,'rgba(233,210,168,0)');
  g.fillStyle=knot;g.fillRect(0,0,W,H*0.16);
  g.fillStyle='#D9B87E';g.fillRect(0,0,W,20);
  // 葱花点缀
  let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  g.fillStyle='#5E9A4E';
  for(let k=0;k<90;k++){const x=rnd()*W,y=H*0.10+rnd()*H*0.55;g.fillRect(x-7,y-2.5,14,5);}
  // 蒸汽水光斑
  g.fillStyle='rgba(255,255,255,0.35)';
  for(let k=0;k<40;k++){const x=rnd()*W,y=rnd()*H*0.8;g.beginPath();g.ellipse(x,y,10+rnd()*22,5+rnd()*9,rnd()*3,0,6.29);g.fill();}
}
