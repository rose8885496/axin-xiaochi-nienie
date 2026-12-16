'use strict';

// 脆皮五花肉：一整块厚切五花，不再是方格板。
// 顶面是带烤泡的焦糖脆皮（微隆起、不平整），四周圆角收边，
// 侧面留足厚度给肥瘦层纹（贴图左条 + 按高度的 UV，见 clay-surface）。
function makeChocolateMold(){
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const pitch=0.82,halfW=1.5*pitch,halfH=pitch,backZ=-0.34;
  // 均匀细网格，顶面高度全靠 topHeight 塑形，没有格子槽
  const stops=[0,0.06,0.13,0.21,0.30,0.40,0.50,0.60,0.70,0.79,0.87,0.94];
  function axis(count){
    const a=[];
    for(let cell=0;cell<count;cell++)for(const t of stops)a.push((cell+t-count/2)*pitch);
    a.push(count/2*pitch);return a;
  }
  // 脆皮烤泡：几个大小不一的隆起 + 细密凹凸
  const bubbles=[[-0.72,0.34,0.30,0.030],[-0.18,-0.30,0.36,0.038],[0.42,0.28,0.32,0.034],
    [0.86,-0.34,0.27,0.027],[0.05,0.52,0.24,0.024],[-0.95,-0.42,0.24,0.022],[0.68,0.02,0.20,0.020]];
  function topHeight(x,y){
    const ex=Math.abs(x)/halfW,ey=Math.abs(y)/halfH;
    const edge=Math.max(ex,ey);
    // 中间厚、向四边圆润收下去，像一块肉的顶面
    let z=0.20-0.10*Math.pow(edge,3.2)-0.05*Math.pow(ex*ey,2);
    for(const [bx,by,br,bh] of bubbles){
      const d2=((x-bx)/br)**2+((y-by)/(br*0.78))**2;
      z+=bh*Math.exp(-d2*1.6);
    }
    z+=0.006*Math.sin(x*17.0+y*6.0)*Math.sin(y*15.0-x*4.0);
    // 贴边一圈脆皮微微翘起
    z+=0.018*Math.exp(-(((edge-0.93)/0.05)**2));
    return z;
  }
  const xs=axis(3),ys=axis(2),nx=xs.length-1,ny=ys.length-1,stride=xs.length;
  const v=[],f=[],frontNormals=[],uv=[];
  function quad(a,b,c,d,flip){
    if(flip)f.push([a,b,d],[b,c,d]);else f.push([a,b,c],[a,c,d]);
  }
  // 外轮廓大圆角 + 轻微不规则，像切下来的一块肉
  for(const y of ys)for(const x of xs){
    const r=0.20,cx=clamp(x,-halfW+r,halfW-r),cy=clamp(y,-halfH+r,halfH-r);
    const dx=x-cx,dy=y-cy,k=r/Math.max(r,Math.hypot(dx,dy));
    const ang=Math.atan2(y,x),wob=1+0.012*Math.sin(5*ang+1.3)+0.008*Math.sin(9*ang);
    const px=(cx+dx*k)*wob,py=(cy+dy*k)*wob;
    v.push([px,py,topHeight(x,y)]);
    // 顶面 UV 避开贴图左条（左条留给侧面层纹）
    uv.push([0.10+0.90*(0.5+x/(3*pitch)),0.5+y/(2*pitch)]);
    if(Math.abs(x)<halfW-1e-6&&Math.abs(y)<halfH-1e-6){
      const e=0.002,nx=topHeight(x-e,y)-topHeight(x+e,y),ny=topHeight(x,y-e)-topHeight(x,y+e),nz=2*e;
      const len=Math.hypot(nx,ny,nz);frontNormals.push([nx/len,ny/len,nz/len]);
    }else{
      const len=Math.hypot(dx,dy)||1;
      frontNormals.push([0.6*dx/len,0.6*dy/len,0.8]);
    }
  }
  const back=v.length;
  for(let i=0;i<back;i++){
    v.push([v[i][0]*0.985,v[i][1]*0.98,backZ]);
    uv.push([0.045,0]); // 底面取层纹条最下端（肥肉色）
  }
  for(let row=0;row<ny;row++)for(let col=0;col<nx;col++){
    const a=row*stride+col,b=a+1,d=a+stride,c=d+1,flip=(row+col)%2;
    quad(a,b,c,d,flip);quad(back+a,back+d,back+c,back+b,flip);
  }
  const rim=[];
  for(let x=0;x<nx;x++)rim.push(x);
  for(let y=0;y<ny;y++)rim.push(y*stride+nx);
  for(let x=nx;x>0;x--)rim.push(ny*stride+x);
  for(let y=ny;y>0;y--)rim.push(y*stride);
  // 侧面分四层台阶，UV 的 v 按高度走，层纹横向贯通
  let upper=rim;
  for(const z of [-0.02,-0.13,-0.24,backZ]){
    const lower=rim.map(i=>{
      if(z===backZ)return i+back;
      const shrink=1-0.006*(0.20-z);
      const idx=v.push([v[i][0]*shrink,v[i][1]*shrink,z])-1;
      uv.push([0.045,clamp((z-backZ)/0.56,0,1)]);
      return idx;
    });
    for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length;quad(upper[i],lower[i],lower[j],upper[j],false);
    }
    upper=lower;
  }
  // 葱花芝麻落点：以整块肉为单位定位（fromLeft 0~3、fromTop 0~2）
  function frontAnchor(fromLeft,fromTop){
    const x=(fromLeft-1.5)*pitch,y=(1-fromTop)*pitch;
    const col=clamp(xs.findIndex(t=>t>=x)-1,0,nx-1),row=clamp(ys.findIndex(t=>t>=y)-1,0,ny-1);
    const tx=(x-xs[col])/(xs[col+1]-xs[col]),ty=(y-ys[row])/(ys[row+1]-ys[row]);
    const first=4*(row*nx+col);
    if((row+col)%2)return tx+ty<=1?{face:first,weights:[1-tx-ty,tx,ty]}:{face:first+1,weights:[1-ty,tx+ty-1,1-tx]};
    return ty<=tx?{face:first,weights:[1-tx,tx-ty,ty]}:{face:first+1,weights:[1-ty,tx,ty-tx]};
  }
  return {v,f,frontNormals,frontAnchor,pitch,uv};
}

function drawChocolate(g,W,H){
  // 脆皮五花肉顶面：焦糖棕红脆皮，烤泡、焦斑、裂纹
  const skin=g.createLinearGradient(0,0,W,H);
  skin.addColorStop(0,'#B25A28');skin.addColorStop(0.4,'#9C471E');skin.addColorStop(0.72,'#AD5525');skin.addColorStop(1,'#8A3B18');
  g.fillStyle=skin;g.fillRect(0,0,W,H);
  let seed=13;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(let k=0;k<3400;k++){const x=rnd()*W,y=rnd()*H,r=2+rnd()*10;
    g.fillStyle=rnd()<0.5?'rgba(255,190,120,0.22)':'rgba(66,26,9,0.24)';
    g.beginPath();g.ellipse(x,y,r,r*0.72,rnd()*3,0,6.29);g.fill();}
  for(let k=0;k<520;k++){const x=rnd()*W,y=rnd()*H; // 脆皮小泡
    g.fillStyle=rnd()<0.6?'rgba(255,224,176,0.55)':'rgba(90,36,12,0.5)';
    g.beginPath();g.ellipse(x,y,1.6+rnd()*3.2,1.6+rnd()*3.2,0,0,6.29);g.fill();}
  // 脆皮裂纹：深色细折线
  g.strokeStyle='rgba(60,22,7,0.45)';g.lineWidth=2.4;
  for(let k=0;k<46;k++){let x=rnd()*W,y=rnd()*H;g.beginPath();g.moveTo(x,y);
    for(let s=0;s<5;s++){x+=(rnd()-0.5)*130;y+=(rnd()-0.5)*70;g.lineTo(x,y);}g.stroke();}
  // 左条：侧面肥瘦层纹（UV v 由下往上：肥-瘦-肥-瘦-脆皮）
  const stripW=W*0.09;
  const bands=[[0.00,'#F6E8D4'],[0.16,'#F2DCC4'],[0.30,'#C96A58'],[0.46,'#E8A58E'],
    [0.58,'#F7EBD8'],[0.72,'#B9543F'],[0.86,'#E0A184'],[0.94,'#9C471E'],[1.01,'#7E3714']];
  for(let px=0;px<stripW;px+=4){
    const wob=Math.sin(px*0.11)*0.012+Math.sin(px*0.031+2)*0.016;
    for(let b=0;b<bands.length-1;b++){
      const y0=(1-(bands[b+1][0]+wob))*H,y1=(1-(bands[b][0]+wob))*H;
      g.fillStyle=bands[b][1];g.fillRect(px,y0,4,y1-y0+1);
    }
  }
  for(let k=0;k<900;k++){const x=rnd()*stripW,y=rnd()*H;
    g.fillStyle=rnd()<0.5?'rgba(255,250,240,0.35)':'rgba(120,50,30,0.28)';
    g.beginPath();g.ellipse(x,y,1+rnd()*3,1+rnd()*2,0,0,6.29);g.fill();}
}
