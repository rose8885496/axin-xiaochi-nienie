'use strict';

// 阿信小吃摊捏捏：街边小吃版款式配置（基于 AhoStudio/cuipi-nienie，MIT）
// 内部 id 沿用原版（tomato/chocolate/apple/egg/seal/osmanthus），只换外观与文案。

function snackShape(kind) {
  return (x,y,z) => {
    const r=Math.hypot(x,y), a=Math.atan2(y,x);
    let sx=1,sy=1,zz=z;
    if(kind==='dumpling'){sx=1.08;sy=.94;zz=z*.72+.10*Math.cos(a*8)*Math.pow(Math.max(0,z),2);}
    if(kind==='pineapple'){sx=1.04;sy=.94;zz=z*.78;}
    if(kind==='yolk'){sx=.88;sy=.88;zz=z*.82;}
    if(kind==='mochi'){sx=.96;sy=.96;zz=z*.82;}
    if(kind==='chicken'){sx=.92+.12*Math.abs(z);sy=.88;zz=z*.85;}
    if(kind==='milk'){sx=.88;sy=.88;zz=z*.58+.05*Math.cos(a*4);}
    if(kind==='peach'){const l=1+.055*Math.cos(a*2);sx=.94*l;sy=.90*l;zz=z*.9-.06*Math.exp(-((x+.12)**2+(y-.12)**2)*12);}
    if(kind==='jelly'){sx=.92;sy=.92;zz=z*.58;const rim=Math.max(0,1-r*r);sx*=1+.07*rim;sy*=1+.07*rim;}
    if(kind==='croissant'){sx=1.20;sy=.72;zz=z*.68+.08*Math.cos(x*5);}
    if(kind==='burger'){sx=1.12;sy=.92;zz=z*.68+.06*Math.sin(a*3);}
    if(kind==='donut'){sx=1.08;sy=1.08;zz=z*.50-.30*Math.exp(-r*r*18);}
    if(kind==='mango'){sx=1.06;sy=.86;zz=z*.52;}
    return [x*sx,y*sy,zz];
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
      for(let i=0;i<480;i++){const x=rnd()*W,y=rnd()*H,r=2+rnd()*9;g.fillStyle=rnd()<.5?'rgba(255,224,154,.6)':'rgba(94,43,18,.24)';g.beginPath();g.arc(x,y,r,0,7);g.fill();}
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
    bag:false,displayScale:1.0,shape:snackShape(kind),draw:drawSnack(kind,base,accent,detail),
    shell:{rough:hardness<.4?.25:.42,coat:hardness<.4?.62:.38,coatRough:.25,edge:[.98,.88,.72],edgeAmt:.38,speck:.025,grain:.8},
    core,coreSheen:'#FFF0DF',chip:[accent,detail],crumb:[detail,base],
    juice:{word:'爆浆',color:accent,core:juice,size:[.016,.04],drip:[.22,.55]},
    hardness,flex:hardness<.35?.045:.075,pressDepth:.28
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
