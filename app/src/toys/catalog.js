'use strict';

// 阿信小吃摊捏捏：街边小吃版款式配置（基于 AhoStudio/cuipi-nienie，MIT）
// 内部 id 沿用原版（tomato/chocolate/apple/egg/seal/osmanthus），只换外观与文案。

function snackShape(kind) {
  // Each snack gets a distinct silhouette. Texture is only surface detail.
  return (x,y,z) => {
    const r=Math.hypot(x,y), a=Math.atan2(y,x), edge=Math.sqrt(Math.max(0,1-z*z));
    let X=x,Y=y,Z=z;
    if(kind==='dumpling'){
      X=x*1.30; Y=y*0.78+0.20*(1-x*x);
      Z=z*0.34+0.20*Math.pow(Math.abs(x),2.2)+0.055*Math.cos(a*12)*edge;
    } else if(kind==='pineapple'){
      const q=0.88+0.22*Math.max(0,z)-0.10*Math.max(0,-z);
      X=x*1.12*q; Y=y*1.02*q; Z=z*0.48+0.10*Math.max(0,1-r)*Math.max(0,z+0.1);
    } else if(kind==='yolk'){
      X=x*0.94; Y=y*0.94; Z=z*0.78-0.10*Math.exp(-r*r*22)*Math.max(0,z);
    } else if(kind==='mochi'){
      const p=0.72;
      X=Math.sign(x)*Math.pow(Math.abs(x),p)*0.92;
      Y=Math.sign(y)*Math.pow(Math.abs(y),p)*0.92;
      Z=Math.sign(z)*Math.pow(Math.abs(z),0.82)*0.70;
      const q=1-0.10*Math.max(0,z); X*=q; Y*=q;
    } else if(kind==='chicken'){
      // Drumstick silhouette: a plump thigh tapering into a narrow bone end.
      const thigh=0.10+0.92*Math.exp(-Math.pow((x+0.34)/0.52,2));
      const shaft=0.10+0.08*Math.exp(-Math.pow((x-0.67)/0.22,2));
      const boneHead=Math.exp(-Math.pow((x-0.91)/0.095,2));
      X=x*1.18-0.05*Math.exp(-Math.pow((x+0.30)/0.36,2));
      const cross=thigh*(1-Math.max(0,x)*0.30)+shaft*Math.max(0,x);
      Y=y*cross+Math.sign(y||1)*0.075*boneHead;
      Z=z*cross+0.035*Math.sin(x*3)+0.035*boneHead;
    } else if(kind==='milk'){
      const p=0.48;
      X=Math.sign(x)*Math.pow(Math.abs(x),p)*0.88;
      Y=Math.sign(y)*Math.pow(Math.abs(y),p)*0.66;
      Z=Math.sign(z)*Math.pow(Math.abs(z),p)*0.52;
    } else if(kind==='peach'){
      const q=1+0.13*Math.max(0,z)-0.10*Math.max(0,-z);
      X=x*0.98*q; Y=y*0.94*q;
      Z=z*0.78-0.10*Math.exp(-x*x*42)*Math.max(0,z)+0.06*Math.max(0,-z);
    } else if(kind==='jelly'){
      const rim=Math.exp(-Math.pow((z+0.58)/0.16,2)),q=0.88+0.16*rim-0.08*Math.max(0,z);
      X=x*q; Y=y*q; Z=z*0.58;
    } else if(kind==='croissant'){
      X=x*1.22; Y=y*0.58+0.30*(1-x*x);
      Z=z*0.48+0.30*Math.pow(Math.abs(x),1.7);
    } else if(kind==='burger'){
      const layer=Math.exp(-Math.pow((z-0.02)/0.16,2)),q=0.90+0.17*layer+0.10*Math.max(0,z);
      X=x*1.12*q; Y=y*0.98*q; Z=z*0.58+0.035*Math.cos(a*18)*edge;
    } else if(kind==='donut'){
      // Closed sphere topology cannot create a true through-hole; make the ring depression obvious.
      const q=0.40+0.60*r; X=x*1.08*q; Y=y*1.08*q; Z=z*0.30-0.48*Math.exp(-r*r*20);
    } else if(kind==='mango'){
      const q=0.76+0.30*(x+1)/2; X=x*1.12; Y=y*0.84*q; Z=z*0.56+0.13*x+0.06*Math.sin(x*Math.PI);
    }
    return [X,Y,Z];
  };
}
function drawSnack(kind, base, accent, detail) {
  return (g,W,H) => {
    const grad=g.createLinearGradient(0,0,W,H);
    grad.addColorStop(0,detail);grad.addColorStop(.48,base);grad.addColorStop(1,accent);
    g.fillStyle=grad;g.fillRect(0,0,W,H);
    let seed=kind.length*173+29;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    for(let i=0;i<1500;i++){const x=rnd()*W,y=rnd()*H,r=1+rnd()*10;
      g.fillStyle=rnd()<.5?'rgba(255,246,220,.13)':'rgba(74,37,20,.075)';
      g.beginPath();g.ellipse(x,y,r,r*(.35+rnd()*.5),rnd()*3,0,Math.PI*2);g.fill();}
    if(kind==='dumpling'){
      for(let k=0;k<22;k++){const x=k/22*W;g.strokeStyle='rgba(130,75,39,.32)';g.lineWidth=5;g.beginPath();g.moveTo(x,0);g.quadraticCurveTo(x+W*.025,H*.2,x+W*.018,H*.48);g.stroke();}
      g.fillStyle='rgba(255,250,232,.65)';g.beginPath();g.ellipse(W*.5,H*.08,W*.08,H*.045,0,0,7);g.fill();
    } else if(kind==='pineapple'){
      g.strokeStyle='rgba(116,72,31,.38)';g.lineWidth=5;
      for(let y=-H;y<H*2;y+=54){g.beginPath();g.moveTo(0,y);g.lineTo(W,y+H*.45);g.stroke();}
      for(let y=-H;y<H*2;y+=54){g.beginPath();g.moveTo(0,y+H*.45);g.lineTo(W,y);g.stroke();}
    } else if(kind==='yolk'){
      const rg=g.createRadialGradient(W*.48,H*.45,8,W*.5,H*.5,H*.55);rg.addColorStop(0,'#FFE59A');rg.addColorStop(.7,base);rg.addColorStop(1,accent);g.fillStyle=rg;g.fillRect(0,0,W,H);
    } else if(kind==='mochi'){
      g.fillStyle='rgba(255,255,255,.35)';for(let i=0;i<900;i++){const x=rnd()*W,y=rnd()*H;g.fillRect(x,y,2+rnd()*3,2+rnd()*3);}
    } else if(kind==='chicken'){
      // 脆皮炸鸡：不规则金黄炸衣颗粒、深色炸痕和凸起脆壳碎片。
      for(let i=0;i<720;i++){
        const x=rnd()*W,y=rnd()*H,rx=3+rnd()*13,ry=2+rnd()*8;
        g.fillStyle=rnd()<.58?'rgba(255,218,139,.62)':'rgba(105,48,18,.25)';
        g.beginPath();g.ellipse(x,y,rx,ry,rnd()*3,0,Math.PI*2);g.fill();
      }
      for(let i=0;i<95;i++){
        const x=rnd()*W,y=rnd()*H,s=5+rnd()*15;
        g.fillStyle=rnd()<.6?'rgba(255,235,177,.72)':'rgba(116,54,20,.34)';
        g.beginPath();g.moveTo(x-s,y);g.lineTo(x-s*.25,y-s*.7);g.lineTo(x+s*.8,y-s*.35);g.lineTo(x+s,y+s*.45);g.lineTo(x-s*.5,y+s*.65);g.closePath();g.fill();
      }
    } else if(kind==='milk'){
      g.fillStyle='rgba(255,255,255,.42)';g.fillRect(0,H*.13,W,H*.08);g.fillRect(0,H*.78,W,H*.07);
    } else if(kind==='peach'){
      g.strokeStyle='rgba(156,66,63,.32)';g.lineWidth=9;g.beginPath();g.moveTo(W*.51,H*.05);g.bezierCurveTo(W*.43,H*.35,W*.61,H*.58,W*.5,H*.98);g.stroke();
    } else if(kind==='jelly'){
      g.fillStyle='rgba(255,255,255,.38)';g.beginPath();g.ellipse(W*.34,H*.25,W*.19,H*.08,-.5,0,7);g.fill();
      g.strokeStyle='rgba(255,255,255,.28)';g.lineWidth=12;g.strokeRect(8,8,W-16,H-16);
    } else if(kind==='croissant'){
      g.strokeStyle='rgba(112,55,23,.34)';g.lineWidth=18;
      for(let i=0;i<7;i++){g.beginPath();g.moveTo(W*(.08+i*.13),H*.15);g.quadraticCurveTo(W*(.02+i*.14),H*.5,W*(.18+i*.12),H*.88);g.stroke();}
    } else if(kind==='burger'){
      g.fillStyle='rgba(255,230,160,.65)';for(let i=0;i<160;i++){const x=rnd()*W,y=rnd()*H;g.beginPath();g.ellipse(x,y,3,7,rnd()*3,0,7);g.fill();}
      g.fillStyle='rgba(91,132,56,.55)';g.fillRect(0,H*.68,W,H*.055);
    } else if(kind==='donut'){
      g.fillStyle='rgba(255,255,255,.24)';for(let i=0;i<80;i++){const x=rnd()*W,y=rnd()*H;g.beginPath();g.arc(x,y,3+rnd()*5,0,7);g.fill();}
    } else if(kind==='mango'){
      g.fillStyle='rgba(255,246,203,.6)';for(let i=0;i<260;i++){const x=rnd()*W,y=rnd()*H;g.beginPath();g.ellipse(x,y,2+rnd()*7,2+rnd()*4,0,0,7);g.fill();}
    }
    const hi=g.createRadialGradient(W*.28,H*.2,2,W*.32,H*.24,H*.48);
    hi.addColorStop(0,'rgba(255,255,255,.28)');hi.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=hi;g.fillRect(0,0,W,H);
  };
}
function makeSnackToy(name, kind, colours, background, juice, hardness) {
  const [base,accent,detail,core]=colours;
  return {
    name,label:name,background,resetLabel:'再来一份',
    help:name+'：用摄像头手势、鼠标或手指按压。慢慢挤压会产生局部凹陷，持续用力会让外层逐步开裂，松开后软芯自然回弹。',
    bag:true,displayScale:1.0,shape:snackShape(kind),draw:drawSnack(kind,base,accent,detail),
    shell:{thickness:kind==='chicken'?.026:undefined,rough:hardness<.4?.25:.42,coat:hardness<.4?.62:.38,coatRough:.25,edge:[.98,.88,.72],edgeAmt:.38,speck:.025,grain:.8},
    sound:(()=>{
      const profiles={
        dumpling:{kind:'dumpling',crunch:1.35,squish:.72,crinkle:.8,pitch:1.08,impact:1.1},
        pineapple:{kind:'pineapple',crunch:1.2,squish:.68,crinkle:.9,pitch:1.16,impact:1.05},
        yolk:{kind:'yolk',crunch:.72,squish:1.22,crinkle:.32,pitch:.94,impact:.8},
        mochi:{kind:'mochi',crunch:.38,squish:1.65,crinkle:.25,pitch:.82,impact:.7},
        chicken:{kind:'chicken',crunch:1.85,squish:.48,crinkle:.9,pitch:1.28,impact:1.25},
        milk:{kind:'milk',crunch:.28,squish:1.5,crinkle:.35,pitch:.78,impact:.65},
        peach:{kind:'peach',crunch:.3,squish:1.48,crinkle:.22,pitch:.86,impact:.62},
        jelly:{kind:'jelly',crunch:.22,squish:1.35,crinkle:.18,pitch:.72,impact:.55},
        croissant:{kind:'croissant',crunch:1.65,squish:.5,crinkle:.72,pitch:1.18,impact:1.12},
        burger:{kind:'burger',crunch:1.05,squish:.92,crinkle:.5,pitch:1.02,impact:1.0},
        donut:{kind:'donut',crunch:1.42,squish:.62,crinkle:.48,pitch:1.12,impact:1.08},
        mango:{kind:'mango',crunch:.35,squish:1.38,crinkle:.2,pitch:.88,impact:.72}
      };
      return profiles[kind]||{kind:'default',crunch:1,squish:1,crinkle:1,pitch:1,impact:1};
    })(),
    core,coreSheen:'#FFF0DF',chip:[accent,detail],crumb:[detail,base],
    juice:{word:'爆浆',color:accent,core:juice,size:[.016,.04],drip:[.22,.55]},
    hardness,
    // 按材质分配真实不同的节奏：脆壳慢蓄力、软芯缓压、果冻快压慢回弹。
    flex:({chicken:.12,croissant:.115,pineapple:.105,dumpling:.10,yolk:.09,mochi:.13,milk:.145,peach:.14,jelly:.16,burger:.105,donut:.11,mango:.14})[kind]??.10,
    pressDepth:({chicken:.43,croissant:.42,pineapple:.40,dumpling:.39,yolk:.38,mochi:.44,milk:.46,peach:.45,jelly:.48,burger:.40,donut:.41,mango:.45})[kind]??.38,
    pressDuration:({chicken:3.8,croissant:3.6,pineapple:3.4,dumpling:3.3,yolk:2.9,mochi:2.6,milk:2.5,peach:2.5,jelly:2.2,burger:3.0,donut:3.3,mango:2.6})[kind]??2.8,
    pressResponse:({chicken:8.2,croissant:8.8,pineapple:9.2,dumpling:9.8,yolk:11,mochi:13,milk:14,peach:14,jelly:16,burger:10,donut:9.4,mango:13})[kind]??11,
    squeezeResponse:({chicken:3.2,croissant:3.4,pineapple:3.6,dumpling:3.8,yolk:4.0,mochi:3.0,milk:2.8,peach:2.9,jelly:2.6,burger:3.7,donut:3.4,mango:2.8})[kind]??3.6
  };
}

function createToyCatalog() {
  const catalog = {
    tomato: {
      name: '爆浆小笼包', label: '爆浆小笼包', background: '#F3DFC2', resetLabel: '换一笼',
      help: '蒸笼里刚出锅的小笼包，面皮米白、褶子收口。按住不放：先整只压扁，再用力面皮就破、汤汁爆出来；压扁了就是扁的，不会弹回来。画面只在你的浏览器里处理，不会上传。',
      bag: true, steamer: true, uvAxis: 2, camTilt: 26, displayScale: 0.82,
      shape: shapeTomato,
      draw: drawTomato,
      shell: { rough: 0.62, coat: 0.22, coatRough: 0.45, edge: [0.98,0.90,0.76], edgeAmt: 0.35, speck: 0.03 },
      core: '#E8B48C', coreSheen: '#FFE9D2', chip: ['#F6E7CE','#EFD3AC'], crumb: ['#EFD9B4','#FFF3DE'],
      juice: { word: '爆汤', color: '#B96A25', core: '#C97E33', size: [0.018,0.042], drip: [0.25,0.6] }
    },
    chocolate: {
      name: '脆皮五花肉', background: '#F6E3CE', resetLabel: '换一块',
      help: '一整块厚切脆皮五花，顶面焦脆起泡、侧面肥瘦相间。把拇指对准它慢慢握紧，脆皮咔嚓裂开，露出粉白层纹。摄像头画面只在你的浏览器里处理。',
      mold: makeChocolateMold(), displayScale: 0.75, pressDepth: 0.27, flex: 0.075, hardness: 0.48, coreSpeck: 0.02,
      draw: drawChocolate,
      shell: { thickness: 0.024, rough: 0.38, coat: 0.5, coatRough: 0.24, sheen: 0.025, edge: [0.96,0.78,0.62], edgeAmt: 0.5, speck: 0.01, grain: 0.7 },
      core: '#F2B8A6', coreSheen: '#FFE3D6', pistachio: true, chip: ['#8A3B1C','#B85C2E'], crumb: ['#A64E26','#D98E5F']
    },
    apple: {
      name: '拉丝藕片', background: '#BCD3B2', displayScale: 0.75, resetLabel: '重新叠放', stretchable: true,
      help: '荷叶上叠着的藕片，米白带孔。选好片数，把拇指移到藕面上再握紧，两手往外拉还能拉出丝。画面只在你的浏览器里处理。'
    },
    egg: {
      name: '溏心茶叶蛋', background: '#EFDFC8', resetLabel: '换一颗',
      help: '茶色裂纹壳裹着溏心。把拇指停在蛋白上可以压裂茶壳，按住中间能挤出橙黄溏心。'
    },
    seal: {
      ...sealCandy, background: '#DCE9F2', resetLabel: '换一颗', displayScale: 0.70,
      help: '白蓝条纹糖纸包着的小圆柱奶糖，两端扭结。隔着糖纸从上往下按。糖壳裂开后，可以接着揉里面的奶白色奶糖，点「揉圆」又能团回去。'
    },
    osmanthus: {
      name: '酒酿圆子', label: '酒酿圆子', background: '#F1E4CE', resetLabel: '换一碗',
      help: '一袋米酒酿里泡着四颗粉白圆子，点缀枸杞。按住圆子不放：先压扁，再用力脆壳裂开、酒酿汁爆出来；捏烂了点「换一碗」又能重来。画面只在你的浏览器里处理。',
      bag: true, uvAxis: 2, camTilt: 24, displayScale: 0.82,
      shape: shapeOsmanthus,
      draw: drawOsmanthus,
      shell: { rough: 0.34, coat: 0.55, coatRough: 0.28, edge: [0.99,0.93,0.80], edgeAmt: 0.4, speck: 0.02 },
      core: '#FFF3DC', coreSheen: '#FFFEF8', chip: ['#FFF6E6','#F0D493'], crumb: ['#F6E3B4','#FFFBEE'],
      juice: { word: '酒酿', color: '#D9A441', core: '#E3B96A', size: [0.016,0.038], drip: [0.25,0.6] }
    }
  };
  Object.assign(catalog, {
    dumpling: makeSnackToy('脆皮煎饺','dumpling',['#E8B46D','#A85B2B','#F8D9A2','#F0B58C'],'#EBDCC7','#A85B2B',.58),
    pineapple: makeSnackToy('菠萝包','pineapple',['#D89A45','#9B5724','#F5D18A','#F2C7A4'],'#F1DFC4','#B76B37',.72),
    yolk: makeSnackToy('流心咸蛋黄','yolk',['#F2A72D','#D76A16','#FFE08A','#F6C36C'],'#F4E2C4','#E58B19',.34),
    mochi: makeSnackToy('草莓大福','mochi',['#F4B8C7','#D97891','#FFF0E8','#F7D9CF'],'#F5E1E6','#D97891',.22),
    chicken: makeSnackToy('脆皮炸鸡','chicken',['#C87932','#85421D','#F3C27B','#E7B18D'],'#E9D4BD','#B65B28',.82),
    milk: makeSnackToy('奶油牛奶砖','milk',['#F7E8CB','#D6B98F','#FFF8E9','#FFF0D8'],'#E7E2D7','#D9B77E',.18),
    peach: makeSnackToy('蜜桃软心','peach',['#F2A3A0','#C96D78','#FFD0B8','#F9C8B7'],'#F4DAD6','#D85F69',.28),
    jelly: makeSnackToy('水晶果冻布丁','jelly',['#E99DAD','#B85D86','#FFE3E9','#F8C9D7'],'#E6DCEB','#C45C82',.12),
    croissant: makeSnackToy('黄油可颂','croissant',['#D28A3F','#96501F','#F6D18C','#EBC39C'],'#E9D9C4','#B56B32',.76),
    burger: makeSnackToy('芝士双层汉堡','burger',['#D79A4C','#8D4C28','#F6D49A','#DDA77D'],'#E8DCC9','#B76B37',.64),
    donut: makeSnackToy('巧克力脆皮甜甜圈','donut',['#A85D45','#6F352D','#E8B58E','#F1C8A5'],'#E8DCE0','#8E4538',.52),
    mango: makeSnackToy('芒果糯米团','mango',['#F1B83D','#D8871B','#FFE28A','#F7D9A5'],'#F0E3C6','#E59B21',.26)
  });
  return catalog;
}
