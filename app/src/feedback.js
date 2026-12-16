'use strict';

function createToyFeedback(fingers, onMute) {
  const $ = (selector) => document.querySelector(selector);
  const rand = (min,max) => min + Math.random()*(max-min);
  const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
  const PITCH = 1.18;
  const isCoarse = matchMedia('(pointer: coarse)').matches;
  let actx=null,master=null,noiseBuf=null,soundOn=true,verbSend=null,padGain=null,padFilter=null,panX=0;
  try{if(localStorage.getItem('cuipi-sound')==='off')soundOn=false;}catch(e){}
  function audio(){
    if(actx){if(actx.state!=='running'){try{actx.resume();}catch(e){}}return;}
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    try{actx=new AC();}catch(e){actx=null;return;}
    actx.onstatechange=()=>renderSound();
    // 压缩 -12dB/ratio3/attack8ms：保住咔嚓瞬态不糊，动态不压平（深扒参数）。
    const comp=actx.createDynamicsCompressor();
    comp.threshold.value=-12;comp.ratio.value=3;comp.attack.value=0.008;comp.release.value=0.12;
    master=actx.createGain();master.gain.value=soundOn?0.85:0;
    master.connect(comp);comp.connect(actx.destination);
    // 0.28s 短混响，湿声 -24dB，只送敲壳/咔嚓（近场桌面感）；沙沙/咕叽走干声。
    try{
      const verb=actx.createConvolver(),vlen=Math.floor(actx.sampleRate*0.28);
      const ir=actx.createBuffer(2,vlen,actx.sampleRate);
      for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);
        for(let i=0;i<vlen;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/vlen,2.6);}
      verb.buffer=ir;
      const wet=actx.createGain();wet.gain.value=Math.pow(10,-24/20); // -24dB
      verbSend=actx.createGain();verbSend.gain.value=1;
      verbSend.connect(verb);verb.connect(wet);wet.connect(master);
    }catch(e){verbSend=null;}
    const len=Math.floor(actx.sampleRate*2);noiseBuf=actx.createBuffer(1,len,actx.sampleRate);
    const d=noiseBuf.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
    // -28dB 摩擦垫：常驻极轻噪声底，揉的时候抬起来，近场感靠它（闷底）。
    try{
      const padSrc=actx.createBufferSource();padSrc.buffer=noiseBuf;padSrc.loop=true;
      padFilter=actx.createBiquadFilter();padFilter.type='bandpass';padFilter.frequency.value=2100;padFilter.Q.value=0.5;
      padGain=actx.createGain();padGain.gain.value=0;
      padSrc.connect(padFilter);padFilter.connect(padGain);padGain.connect(master);padSrc.start();
    }catch(e){padGain=null;}
  }
  // 摩擦垫电平：k 0~1.4 揉强度，speed 手速（滤波中心随手速上移）。-28dB≈0.04。
  function setRubPad(k,speed){
    if(!actx||!padGain)return;
    const target=soundOn?Math.pow(10,-28/20)*clamp(k||0,0,1.4):0;
    try{padGain.gain.setTargetAtTime(target,actx.currentTime,0.05);
      if(padFilter)padFilter.frequency.setTargetAtTime(1600+clamp(speed||0,0,2.5)*700,actx.currentTime,0.05);}catch(e){}
  }
  const okA=()=>actx&&soundOn&&actx.state==='running';
  // 保底：一秒最多放大约 200 个小声音（一次最多攒 70 个），再多就跳过——手机的声音不会被堵死
  let sndTok=150,sndT=0;
  function sndBudget(){const t=actx.currentTime;sndTok=Math.min(150,sndTok+(t-sndT)*340);sndT=t;if(sndTok<1)return false;sndTok-=1;return true;}
  // 颗粒工具：间隔指数分布、响度 pow(rand,2.2) 长尾、音高 0.85~1.22 乱跳——不均匀才真。
  const expGap=mean=>-Math.log(1-Math.random())*mean;
  const grainGain=()=>Math.pow(Math.random(),2.2);
  const grainPitch=()=>rand(0.85,1.22);
  function route(g,verb){
    if(actx.createStereoPanner){const pn=actx.createStereoPanner();pn.pan.value=clamp(panX,-0.8,0.8);
      g.connect(pn);pn.connect(master);if(verb&&verbSend)pn.connect(verbSend);}
    else{g.connect(master);if(verb&&verbSend)g.connect(verbSend);}
  }
  function noiseHit(t,dur,type,f0,f1,q,gain,attack,verb){
    if(!sndBudget())return;
    const a=attack||0.0015;
    const src=actx.createBufferSource();src.buffer=noiseBuf;
    const fl=actx.createBiquadFilter();fl.type=type;fl.frequency.setValueAtTime(f0,t);
    if(f1)fl.frequency.exponentialRampToValueAtTime(f1,t+a+dur);
    fl.Q.value=q;
    const g=actx.createGain();g.gain.setValueAtTime(0.0001,t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002,gain),t+a);
    g.gain.exponentialRampToValueAtTime(0.0001,t+a+dur);
    src.connect(fl);fl.connect(g);route(g,verb);
    src.start(t,Math.random()*1.3,a+dur+0.05);
  }
  function tone(t,dur,type,f0,f1,gain,attack,verb){
    if(!sndBudget())return;
    const a=attack||0.004;
    const o=actx.createOscillator();o.type=type;o.frequency.setValueAtTime(f0,t);
    o.frequency.exponentialRampToValueAtTime(f1,t+a+dur);
    const g=actx.createGain();g.gain.setValueAtTime(0.0001,t);
    g.gain.exponentialRampToValueAtTime(gain,t+a);g.gain.exponentialRampToValueAtTime(0.0001,t+a+dur);
    o.connect(g);route(g,verb);o.start(t);o.stop(t+a+dur+0.05);
  }
  function sTick(){if(!okA())return;noiseHit(actx.currentTime+0.001,rand(0.003,0.009),'bandpass',rand(3200,7800)*PITCH,0,1,rand(0.05,0.13));}
  // 四段之一·敲壳哒哒：轻触/初压先敲两下预告「脆」——指尖敲硬壳的哒哒 + 一点壳体共鸣。
  // 音频还没被浏览器放行时先记下，flush 里等放行后补放（第一次轻触也听得见）。
  let pendingKnock=0;
  function sKnock(k){
    k=clamp(k||0.7,0.15,1.2);
    if(!okA()){if(soundOn)pendingKnock=Math.max(pendingKnock,k);return;}
    const t=actx.currentTime+0.002;
    for(let i=0;i<2;i++){
      const t0=t+i*rand(0.055,0.09), g=k*(i?0.55:1);
      // 三层：瞬态高频边 + 主体敲壳 + 闷底共鸣；送短混响
      noiseHit(t0,rand(0.008,0.016),'bandpass',rand(2100,3400)*PITCH*grainPitch(),0,5.5,0.20*g,0,1);
      noiseHit(t0,0.006,'highpass',5200*PITCH,0,0.7,0.10*g,0,1);
      tone(t0,0.045,'sine',rand(340,520),rand(220,300),0.10*g,0.002,1);
      noiseHit(t0,0.05,'lowpass',420,200,0.8,0.08*g,0.003); // 闷底
    }
  }
  // 四段之三·沙沙踩雪：碎壳与软芯混着揉的颗粒声。揉得越快/按得越深，颗粒越密、底噪越大。
  function sRub(k,speed){
    if(!okA())return;k=clamp(k,0.08,1.4);const t=actx.currentTime+0.002;
    const sp=clamp(speed||0,0,2.5);                          // 沙沙随手速调制：揉越快颗粒越密越亮
    const grains=Math.round(6+k*8+sp*4);let tt=t;
    for(let i=0;i<grains;i++){
      noiseHit(tt,rand(0.004,0.012),'bandpass',rand(2400,6400)*PITCH*grainPitch()*(1+sp*0.08),0,rand(0.9,1.6),(0.03+0.17*grainGain())*k);
      if(i%3===0)noiseHit(tt,rand(0.008,0.02),'bandpass',rand(700,1400)*PITCH,0,1.2,(0.02+0.10*grainGain())*k);
      if(i%4===1)noiseHit(tt,rand(0.01,0.025),'highpass',rand(6000,9000),0,0.7,0.03*k*(0.5+sp*0.4)); // 指甲摩擦细嘶
      tt+=expGap(0.011)/(0.5+k+sp*0.35);                     // 指数分布间隔，不均匀
    }
    noiseHit(t,rand(0.14,0.22),'bandpass',rand(1900,3200)*PITCH,rand(1200,1800)*PITCH,0.55,0.10*k,0.02); // 沙沙底噪
    noiseHit(t,0.10,'lowpass',520,240,0.8,0.10*k,0.015);    // 软芯被揉的闷底
  }
  function sCrack(k){
    if(!okA())return;const t=actx.currentTime+0.002;
    const n=2+Math.round(k*3+Math.random()*2);let tt=t;
    for(let i=0;i<n;i++){noiseHit(tt,rand(0.006,0.02),'bandpass',rand(2600,5600)*PITCH*grainPitch(),0,rand(0.8,1.8),(0.10+0.50*grainGain())*k,0,1);tt+=expGap(0.008);}
    // 次级裂簇：主裂后 30~90ms 跟一小串细裂，壳是分片崩的不是一下碎完
    let t2=t+rand(0.03,0.09);const m=2+(Math.random()*3|0);
    for(let i=0;i<m;i++){noiseHit(t2,rand(0.004,0.012),'bandpass',rand(3000,6800)*PITCH*grainPitch(),0,1.2,(0.05+0.22*grainGain())*k,0,1);t2+=expGap(0.007);}
    noiseHit(t,0.03,'bandpass',1100*PITCH,0,1.4,0.25*k,0,1);
    noiseHit(t,0.012,'highpass',5600*PITCH,0,0.7,0.22*k,0,1);  // 瞬态层：壳面脆响高频边
    tone(t,0.07,'sine',rand(150,190),72,0.16*k,0.003,1);       // 闷底层：裂开低频闷响
    noiseHit(t,0.08,'lowpass',360,170,0.8,0.12*k,0.004);
  }
  function sSnap(count){
    if(!okA())return;const t=actx.currentTime+0.002;
    for(let c=0;c<count;c++){
      const t0=t+c*rand(0.012,0.03);
      noiseHit(t0,0.045,'bandpass',rand(1300,2000)*PITCH,0,2.2,0.6,0,1);
      noiseHit(t0,0.01,'highpass',5000*PITCH,0,0.7,0.45);
      let tt=t0+0.004;const m=4+(Math.random()*3|0);
      for(let i=0;i<m;i++){noiseHit(tt,rand(0.005,0.015),'bandpass',rand(3000,7000)*PITCH*grainPitch(),0,1.2,0.06+0.34*grainGain(),0,1);tt+=expGap(0.008);}
      noiseHit(t0,0.07,'lowpass',420,0,0.7,0.22);
      tone(t0,0.09,'sine',165,68,0.20,0.003);
    }
  }
  function sCrush(k){
    if(!okA())return;const t=actx.currentTime+0.002;
    noiseHit(t,0.06,'bandpass',1500*PITCH,0,1.6,0.55*k,0,1);noiseHit(t,0.02,'highpass',4200*PITCH,0,0.7,0.4*k,0,1);
    let tt=t+0.006;
    for(let i=0;i<11;i++){noiseHit(tt,rand(0.004,0.014),'bandpass',rand(2400,7200)*PITCH*grainPitch(),0,1.1,(0.05+0.32*grainGain())*k,0,1);tt+=expGap(0.010);}
    noiseHit(t,0.09,'lowpass',380,180,0.8,0.25*k,0.004);
    tone(t,0.10,'sine',140,64,0.18*k,0.004);
  }
  function sLand(k){if(!okA())return;const t=actx.currentTime+0.002;
    noiseHit(t,0.012,'bandpass',rand(2600,4200)*PITCH,0,1.3,0.22*k);noiseHit(t,0.03,'lowpass',900,0,0.8,0.12*k);}
  function sSquish(k){if(!okA())return;const t=actx.currentTime+0.002; // 黏土被压的闷声
    noiseHit(t,rand(0.1,0.16),'lowpass',rand(450,620),190,0.8,0.32*k,0.008);tone(t,0.09,'sine',rand(120,145),75,0.12*k,0.006);}
  // 塑料袋沙沙：高频颗粒 + 随机褶皱爆点，立体声跟按压点（pan -1~1）；捏得越深颗粒越密。
  // 音量压在裂壳之下（单颗粒 <=0.07k），只当袋面存在感，不盖咔嚓。
  function sCrinkle(k,pan){if(!okA())return;k=clamp(k,0.05,1.3);const t=actx.currentTime+0.002;
    const savedPan=panX;if(typeof pan==='number')panX=clamp(pan,-0.85,0.85);
    const n=Math.round(9+k*17+Math.random()*6);let tt=t;
    for(let i=0;i<n;i++){
      noiseHit(tt,rand(0.002,0.008),'highpass',rand(3000,8800),0,0.7,(0.028+0.078*grainGain())*k);
      if(Math.random()<0.30) // 褶皱爆点：偶尔一下更亮的折声
        noiseHit(tt,rand(0.003,0.009),'bandpass',rand(4200,9000),0,rand(1.5,3),rand(0.03,0.075)*k);
      tt+=expGap(0.016)/(0.45+k);   // 指数间隔，越深越密
    }
    noiseHit(t,rand(0.07,0.13),'bandpass',rand(2800,4800),rand(1900,3000),0.55,0.055*k,0.008); // 嘶嘶底：袋面贴手摩擦
    panX=savedPan;}
  // 抓爆/外拉时袋子绷紧：音调上滑的吱嘎 + 稀疏高频折声，像膜被拉到极限。
  function sBagTension(k,pan){if(!okA())return;k=clamp(k,0.1,1.2);const t=actx.currentTime+0.002;
    const savedPan=panX;if(typeof pan==='number')panX=clamp(pan,-0.85,0.85);
    noiseHit(t,rand(0.10,0.16),'bandpass',rand(1500,2100),rand(3000,4200),3.2,0.055*k,0.012);
    noiseHit(t+0.02,rand(0.08,0.12),'bandpass',rand(2400,3200),rand(4200,5600),4.0,0.038*k,0.010);
    let tt=t;const n=3+(Math.random()*4|0);
    for(let i=0;i<n;i++){noiseHit(tt,rand(0.002,0.006),'highpass',rand(4500,9000),0,0.7,rand(0.02,0.05)*k);tt+=expGap(0.03);}
    panX=savedPan;}
  // 松开哗啦回弹：袋面弹回去的一串哗啦 + 下滑嘶声。
  function sBagRelease(k,pan){if(!okA())return;k=clamp(k,0.1,1.2);const t=actx.currentTime+0.002;
    const savedPan=panX;if(typeof pan==='number')panX=clamp(pan,-0.85,0.85);
    noiseHit(t,rand(0.14,0.22),'bandpass',rand(3400,4400),rand(1500,2100),0.6,0.07*k,0.006);
    let tt=t;const n=Math.round(8+k*10);
    for(let i=0;i<n;i++){
      noiseHit(tt,rand(0.002,0.008),'highpass',rand(3000,8500),0,0.7,(0.02+0.055*grainGain())*k);
      tt+=expGap(0.013);
    }
    noiseHit(t+rand(0.05,0.09),0.08,'bandpass',rand(2200,3000),rand(1200,1700),0.7,0.04*k,0.008);
    panX=savedPan;}
  function sSplash(k){if(!okA())return;const t=actx.currentTime+0.002;   // 四段之四·爆浆咕叽：噗滋 + 咕嘟气泡 + 第二下湿挤
    noiseHit(t,0.13,'lowpass',1700,240,1.1,0.38*k,0.003); // 咕叽 gain 0.38 让位咔嚓
    noiseHit(t+0.005,0.06,'bandpass',rand(550,900),rand(300,450),2.2,0.27*k);
    tone(t,0.11,'sine',rand(190,240),82,0.20*k,0.004);                     // 浆涌出来的低频咕
    const n=3+(Math.random()*4|0);for(let i=0;i<n;i++)tone(t+rand(0.015,0.16),rand(0.025,0.05),'sine',rand(240,460),rand(750,1500),0.055*k,0.003); // 气泡上窜
    noiseHit(t+rand(0.07,0.11),0.08,'lowpass',900,220,1.0,0.24*k,0.006);    // 第二下咕叽
    tone(t+rand(0.08,0.12),0.07,'sine',rand(150,200),76,0.12*k,0.005);
    noiseHit(t+rand(0.16,0.24),0.09,'lowpass',700,180,1.0,0.17*k,0.008);    // 第三股连淌，流心淌满
    tone(t+rand(0.17,0.25),0.06,'sine',rand(130,170),70,0.09*k,0.006);}

  const isIOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const canVibrate=typeof navigator.vibrate==='function'; // iPhone/iPad Safari 没有网页震动 API，不假装能震
  const hapLabel=$('#hap');let hapFree=0,lastTouch=-1e9,lastGesture=-1e9,hapOn=true;
  try{if(localStorage.getItem('cuipi-hap')==='off')hapOn=false;}catch(e){}
  function touching(){
    for(const f of fingers.values())if(f.touch)return true;
    return performance.now()-lastTouch<250||performance.now()-lastGesture<350; // 手指或摄像头手势正在捏都算
  }
  function haptic(kind,k){
    if(!hapOn||!touching())return;
    if(navigator.userActivation&&!navigator.userActivation.hasBeenActive)return;
    const n=performance.now();if(n<hapFree)return;
    if(typeof navigator.vibrate==='function'){
      const pat=kind==='burst'?[40,30,70]:kind==='juice'?[18,24,34]:kind==='crush'?[26,40,18]:Math.round(15+9*clamp(k,0,1));
      hapFree=n+(Array.isArray(pat)?pat.reduce((a,b)=>a+b,0):pat)+45;   // 上一下震完、再隔一小会才震下一下
      try{navigator.vibrate(pat);}catch(e){}
    }
  }

  let crackAcc=0,crushAcc=0,lastCr=0,lastCu=0,lastTk=0,lastSq=0,lastRub=-1e9,lastKnock=-1e9;
  let stageDamage=0,stageWrecked=false; // 破坏进度（主程序同步）：决定手势声走咔嚓还是沙沙
  function flushEvents(ev){
    const t=performance.now();
    crackAcc+=ev.cracks;crushAcc+=ev.crush;
    if(crackAcc&&t-lastCr>55){sCrack(Math.min(1.4,0.55+crackAcc*0.22));crackAcc=0;lastCr=t;}
    if(crushAcc&&t-lastCu>70){sCrush(Math.min(1.5,0.8+crushAcc*0.3));crushAcc=0;lastCu=t;}
    // 同一帧同时开裂和压碎时，优先用压碎的震动。
    if(ev.crush)haptic('crush');else if(ev.cracks)haptic('crack',(ev.cracks-1)/3);
    if(ev.land>0.05)sLand(ev.land);
    if(ev.ticks&&t-lastTk>30){sTick();lastTk=t;}
    if(ev.squish>0&&t-lastSq>110){sSquish(Math.min(1,ev.squish));lastSq=t;}
    if(ev.knock&&t-lastKnock>280){sKnock(ev.knock);lastKnock=t;}                 // 敲壳哒哒（轻触/初压）
    if(pendingKnock&&okA()&&t-lastKnock>120){const pk=pendingKnock;pendingKnock=0;sKnock(pk);lastKnock=t;}
    if(ev.rub>0&&t-lastRub>100){sRub(ev.rub,ev.rubSpeed||0);lastRub=t;} setRubPad(ev.rub||0,ev.rubSpeed||0);                          // 沙沙踩雪（揉碎壳）
    if(ev.juice>0){sSplash(Math.min(1.35,0.85+0.25*ev.juice));haptic('juice');}  // 爆浆咕叽
    ev.cracks=ev.crush=ev.land=ev.ticks=ev.squish=ev.knock=ev.rub=ev.juice=0;ev.rubSpeed=0;
  }

  let gestureSndT=0,gestureAcc=0;
  // 摄像头 ASMR：按得越深、握得越快，脆响/沙沙/闷压声越密越大；慢慢松开只有轻微回弹声。
  function gesturePress(depth,vel){
    lastGesture=performance.now();
    if(!okA())return;
    const d=clamp(depth,0,1),v=clamp(Math.abs(vel||0),0,2.5);
    gestureAcc+=Math.max(0,vel||0)*0.9+d*0.012;
    const t=performance.now();
    if(gestureAcc>0.16&&t-gestureSndT>70){
      const k=clamp(0.25+d*0.75+v*0.25,0.2,1.4);
      if(stageWrecked||stageDamage>0.18){ if(d>0.55)sSquish(Math.min(1,k)); } // 碎壳沙沙由主程序按揉速触发，这里只垫软芯闷声
      else if(d>0.45)sCrack(k);else sCrinkle(0.35+d*0.9); // 隔袋捏：浅压先沙沙，越深越密
      if(d>0.65&&stageDamage<=0.18)sSquish(Math.min(1,k));
      gestureAcc=0;gestureSndT=t;
    }
    if(d>0.55&&vel>0.7)haptic('crack',d);
  }
  function sPick(){if(!okA())return;const t=actx.currentTime+0.002;tone(t,0.08,'sine',560,840,0.06,0.006);}

  const soundBtn=$('#soundBtn');
  const audioReady=()=>actx&&actx.state==='running';
  function renderSound(){
    const wake=soundOn&&!audioReady();
    soundBtn.textContent=!soundOn?'声音 关':(wake?'点我开声音':'声音 开');
    soundBtn.classList.toggle('wake',wake);
    soundBtn.setAttribute('aria-pressed',soundOn?'true':'false');
  }
  // 手机浏览器只认“手指抬起 / 点击”这一下才允许出声，按下那一刻不算；所以在这些时刻去打开声音
  let warmed=false;
  function unlockAudio(){
    if(!soundOn)return;
    // iPhone：让网页声音不受侧边静音键影响（iOS 16.4 起支持；声音可以用右上角按钮关掉）
    try{if(navigator.audioSession)navigator.audioSession.type='playback';}catch(e){}
    audio();
    if(actx&&!warmed){
      try{const b=actx.createBuffer(1,1,22050),s=actx.createBufferSource();s.buffer=b;s.connect(actx.destination);s.start(0);warmed=true;}catch(e){}
    }
    renderSound();
  }
  for(const t of ['pointerup','touchend','click','keydown'])document.addEventListener(t,unlockAudio,{capture:true,passive:true});
  window.__bindTap(soundBtn,()=>{
    if(soundOn&&!audioReady()){unlockAudio();return;}
    soundOn=!soundOn;try{localStorage.setItem('cuipi-sound',soundOn?'on':'off');}catch(e){}
    if(soundOn)unlockAudio();
    else onMute();
    if(master)master.gain.value=soundOn?0.85:0;renderSound();
  });
  renderSound();
  const vibNote=$('#vibrateNote');
  if(vibNote)vibNote.textContent=isIOS?'提醒：iPhone / iPad 的 Safari 不给网页震动，所以手势捏的时候只有声音和画面反馈，不会假装震动。':(canVibrate?'这台设备支持网页震动，捏裂时会同步震一下。':'这台浏览器不支持网页震动，捏的时候只有声音和画面反馈。');
  // 震动开关：只在能震的手机上出现，记在这个浏览器里
  const hapBtn=$('#hapBtn');
  function renderHap(){hapBtn.textContent=hapOn?'震动 开':'震动 关';hapBtn.setAttribute('aria-pressed',String(hapOn));}
  if(isCoarse&&canVibrate){hapBtn.hidden=false;renderHap();}
  window.__bindTap(hapBtn,()=>{
    hapOn=!hapOn;try{localStorage.setItem('cuipi-hap',hapOn?'on':'off');}catch(e){}
    renderHap();
    if(hapOn&&typeof navigator.vibrate==='function'){try{navigator.vibrate(20);}catch(e){}}   // 打开时震一下，让你知道是什么感觉
  });

  return {
    unlock: audio, pick: sPick, gesturePress, canVibrate, isIOS, snap: sSnap, crush: sCrush, splash: sSplash, squish: sSquish, crinkle: sCrinkle, bagTension: sBagTension, bagRelease: sBagRelease,
    knock: sKnock, rub: sRub, setPan(x){panX=clamp(x||0,-1,1);}, setRubPad, setStage(d,w){stageDamage=d||0;stageWrecked=!!w;},
    vibrate: haptic, flush: flushEvents,
    touchEnded() { lastTouch = performance.now(); },
    output() { return okA() ? {context: actx, output: master} : null; }
  };
}
