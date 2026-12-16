'use strict';

function startSqueezeGame(THREE, RoomEnvironment) {
  const $ = selector => document.querySelector(selector);
  const canvas = $('#gl'), toySelect = $('#toySel'), rollButton = $('#rollBtn');
  const toys = createToyCatalog();
  for (const [id, toy] of Object.entries(toys)) {
    toySelect.add(new Option(toy.label ?? toy.name, id));
  }

  let renderer;
  // 真创建上下文并逐级降参数重试：Safari 对 powerPreference:'high-performance' 有已知性能/兼容问题，
  // 不再传；抗锯齿失败再关抗锯齿。真因写进横幅，不再统一甩锅「没打开 WebGL」。
  const ctxErrors=[];
  canvas.addEventListener('webglcontextcreationerror',e=>{if(e.statusMessage)ctxErrors.push(e.statusMessage);});
  // iPad 桌面级 UA 也算触屏大屏：pointer 粗细 + 触点 + 屏幕宽三路判断，不只看 UA。
  const isTouchBig = (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints>1) &&
    Math.max(screen.width,screen.height)>=768;
  window.__cuipiTouchBig=isTouchBig;
  function makeContext(){
    // iPad 先用无抗锯齿极简参数建上下文（大屏抗锯齿 FBO 最容易被 Safari 拒/回收），
    // 其余设备保持原顺序。逐级重试，任一成功即可。
    const tries=isTouchBig?[
      {antialias:false,alpha:false,depth:true,stencil:false,failIfMajorPerformanceCaveat:false},
      {antialias:false,failIfMajorPerformanceCaveat:false},
      undefined,
      {antialias:true,alpha:false,depth:true,stencil:false,failIfMajorPerformanceCaveat:false}
    ]:[
      {antialias:true,alpha:false,depth:true,stencil:false,failIfMajorPerformanceCaveat:false},
      {antialias:false,alpha:false,depth:true,stencil:false,failIfMajorPerformanceCaveat:false},
      {antialias:false,failIfMajorPerformanceCaveat:false},
      undefined
    ];
    for(const attrs of tries){
      try{const gl=canvas.getContext('webgl2',attrs);if(gl)return gl;}catch(e){ctxErrors.push(String(e&&e.message||e));}
    }
    return null;
  }
  try{
    const gl=makeContext();
    if(!gl)throw new Error('webgl2 context null'+(ctxErrors.length?'（'+ctxErrors.join('；')+'）':''));
    renderer=new THREE.WebGLRenderer({canvas,context:gl,antialias:!isTouchBig});
  }catch(e){
    window.__cuipiFailed=true;const f=$('#fail');
    f.textContent='3D 没启动起来：这个浏览器这次没给到 WebGL2 画面。可以关掉其他标签页后刷新再试；如果还不行，把这行字截图发我。（上下文创建失败：'+(e&&e.message?e.message:e)+'）';
    f.hidden=false;throw e;
  }
  // 云浏览器/无图形加速时上下文可能中途被回收：画面停住但选款还活着，明确告诉用户刷新，别装作没事。
  canvas.addEventListener('webglcontextlost',()=>{const f=$('#fail');f.textContent='3D 画面中断了（图形加速被回收）。刷新页面再试。';f.hidden=false;});
  const dpr=Math.min(window.devicePixelRatio||1,isTouchBig?1.25:matchMedia('(pointer: coarse)').matches?1.5:2); // iPad 降像素比防上下文被回收
  renderer.setPixelRatio(dpr);
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(30,1,0.1,80);
  if(!isTouchBig){
    const pmrem=new THREE.PMREMGenerator(renderer);
    const room=new RoomEnvironment(renderer);
    scene.environment=pmrem.fromScene(room,0.04).texture;
    room.dispose();pmrem.dispose();
  } // iPad 跳过 PMREM 环境烘焙（额外渲染目标），靠直射光+环境光，视觉接近、上下文更稳
  scene.background=new THREE.Color();
  const sun=new THREE.DirectionalLight(0xffffff,1.5);
  sun.position.set(-2.4,6,3.2);sun.castShadow=true;
  sun.shadow.mapSize.set(isTouchBig?512:1024,isTouchBig?512:1024);
  Object.assign(sun.shadow.camera,{left:-3.2,right:3.2,top:3.2,bottom:-3.2,near:1,far:16});
  sun.shadow.bias=-0.0006;sun.shadow.normalBias=0.025;
  scene.add(sun,sun.target);
  if(isTouchBig)scene.add(new THREE.HemisphereLight(0xfff6e8,0xd8c4a8,0.85)); // 无 PMREM 时补环境光

  const fingers = new Map();
  const events = {cracks:0, crush:0, land:0, ticks:0, squish:0, knock:0, rub:0, juice:0, rubSpeed:0};
  let pressId = 0, toyId, model, appleStack, eggModel, appleCount = 1;
  const nextId = () => ++pressId;
  const getModel = () => model;
  const feedback = createToyFeedback(fingers, () => model?.audio?.stop(true));
  const soft = createSoftBody({
    THREE, renderer, scene, sun, fingers, events, feedback,
    onCanRoll() { /* 破坏模式：捏碎不回弹，不再给「揉圆/压回整块」，报废后走大号「再来一个」 */ }
  });
  // 破坏模式：报废判定 + 碎片弹飞落地（单 InstancedMesh，上限 56 片）
  const tracker = createCrushTracker();
  const debris = createDebris(THREE);
  const againButton = $('#againBtn'), wreckToast = $('#wreckToast');
  const chargeHud = $('#chargeHud'), chargeTitle = $('#chargeTitle'),
        chargeText = $('#chargeText'), chargeMeter = $('#chargeMeter'), comboEl = $('#combo');
  // 抓爆爽感状态：蓄力窗口 / 连击 / 已捏碎计数 / 推镜震屏
  const comboTracker = createComboTracker(2400);
  let wreckedCount = 0, chargeStart = 0, burstArmed = true, lastBurstAt = -1e9;
  let tapTimes = [], punch = 0, baseZoom = 0, comboHideAt = 0;
  const STAGE_NAMES = ['', '裂壳了！接着揉', '爆浆了！流心淌出来了', '揉烂了！碎片留一地'];
  const STAGE_DEBRIS = [0, 10, 18, 30]; // 三段碎片量：裂壳8~12 / 爆浆18 / 报废爆发30
  // 背景一桌同款库存（程序化虚化圆点，不加模型）：换款按壳色重画
  const stockCanvas = document.createElement('canvas'); stockCanvas.width = stockCanvas.height = 512;
  const stockTex = new THREE.CanvasTexture(stockCanvas);
  const stockPlane = new THREE.Mesh(new THREE.PlaneGeometry(16, 9),
    new THREE.MeshBasicMaterial({map: stockTex, transparent: true, opacity: 0.55, depthWrite: false}));
  stockPlane.rotation.x = Math.PI / 2; stockPlane.position.set(0, 4.6, 0.9); stockPlane.renderOrder = -1;
  function drawStock(colors) {
    const g = stockCanvas.getContext('2d');
    g.clearRect(0, 0, 512, 512);
    for (let row = 0; row < 5; row++) for (let col = 0; col < 7; col++) {
      const x = 40 + col * 72 + (row % 2) * 34, y = 60 + row * 92, r = 30 + ((row * 7 + col) % 3) * 7;
      g.globalAlpha = 0.16 + ((row + col) % 3) * 0.07;
      g.fillStyle = colors[(row + col) % colors.length];
      g.shadowColor = colors[(row + col) % colors.length]; g.shadowBlur = 26; // 虚化感
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.globalAlpha *= 0.8; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.32, 0, 7); g.fill();
    }
    g.globalAlpha = 1; stockTex.needsUpdate = true;
  }
  const prevFingerPos = new Map(); // id -> {x,y,p}，算揉搓速度/敲壳新触点用
  let bagCrk = 0, bagCrkT = 0, bagTensionT = 0;
  window.__crushState = () => ({toy: toyId, damage: tracker.damage, wrecked: tracker.wrecked,
    stage: tracker.stage, wreckedCount, combo: comboTracker.combo,
    debris: debris.activeCount, settled: debris.settledCount});
  const gestures = createGestureInput({
    THREE, camera, fingers, getModel, getToy: () => toys[toyId], soft, feedback, nextId
  });
  const pointer = createPointerInput({
    THREE, camera, canvas, fingers, getModel, soft, feedback, nextId,
    isCameraOn: () => gestures.active
  });

  function fit() {
    const width = canvas.clientWidth || innerWidth, height = canvas.clientHeight || innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width/height;
    model.fit(camera, width, height);
    baseZoom = camera.zoom;
    gestures.resize();
  }
  function reset() {
    pointer.clear();
    gestures.reset();
    rollButton.hidden = true;
    tracker.reset();
    debris.clear();
    chargeStart = 0; burstArmed = true; tapTimes = [];
    chargeHud.hidden = true; gestures.setHudOverride(null);
    againButton.hidden = true;
    wreckToast.hidden = true;
    prevFingerPos.clear();
    feedback.setStage(0, false);
    if (model === appleStack) {
      appleStack.clear();
      appleStack.setCount(appleCount);
    } else {
      model.reset();
    }
  }
  function selectToy(id) {
    if (toyId === 'apple' && id !== 'apple') appleStack.clear();
    toyId = Object.hasOwn(toys, id) ? id : 'tomato';
    const toy = toys[toyId];
    try { localStorage.setItem('cuipi-toy', toyId); } catch {}
    const url = new URL(location.href);
    if (url.searchParams.has('toy') && url.searchParams.get('toy') !== toyId) {
      url.searchParams.set('toy', toyId);
      try { history.replaceState(null, '', url); } catch {}
    }
    switch (toyId) {
      case 'apple':
        model = appleStack ??= new AppleStack(THREE, scene.environment, events, toy.displayScale);
        model.setGround(toy.background);
        break;
      case 'egg':
        model = eggModel ??= createBurstEgg(THREE, scene.environment, events);
        model.scene.background.set(toy.background);
        break;
      default:
        model = soft;
        soft.select(toy);
    }
    debris.attach(model.scene);
    model.scene.add(stockPlane);
    drawStock(toy.chip || ['#E8D9BE', '#D9C7A3']);
    debris.configure({floorZ: model.floorZ ?? 0, domeH: toy.crush?.domeH ?? 0.3, domeR: toy.crush?.domeR ?? 1.0,
      bounds: model.bagBounds || null}); // 六款全有袋：碎片/爆珠只在袋内飞淌
    tracker.setMul(toy.crush?.mul ?? 1);
    toySelect.value = toyId;
    $('#app').dataset.toy = toyId;
    $('#toyName').textContent = toy.label ?? toy.name;
    $('#sliceControl').hidden = toyId !== 'apple';
    $('#stretchHint').hidden = !toy.stretchable;
    $('#resetBtn').textContent = toy.resetLabel;
    $('#startP2').textContent = toy.help;
    rollButton.hidden = true; // 破坏模式不用揉圆
    // 手势优先：换造型不自动关开场页，用户选了摄像头/手指才关。
    document.documentElement.style.setProperty('--bg', toy.background);
    scene.background.set(toy.background);
    renderer.toneMappingExposure = toy.twistWrap ? 1.26 : 1.05;
    reset();
    fit();
  }

  toySelect.addEventListener('change', () => { feedback.unlock(); selectToy(toySelect.value); });
  window.__bindTap($('#resetBtn'), () => { feedback.unlock(); reset(); });
  window.__bindTap(againButton, () => { feedback.unlock(); reset(); feedback.knock(0.6); });
  window.__bindTap(rollButton, () => { feedback.unlock(); soft.round(); feedback.squish(0.8); });
  $('#sliceControl').addEventListener('change', e => {
    if (toyId !== 'apple' || e.target.name !== 'slices') return;
    appleCount = THREE.MathUtils.clamp(Number(e.target.value), 1, 5);
    feedback.unlock();
    reset();
  });
  addEventListener('resize', fit);

  let requestedToy = new URLSearchParams(location.search).get('toy');
  try { requestedToy ??= localStorage.getItem('cuipi-toy'); } catch {}
  selectToy(requestedToy);
  let last = performance.now(), frameFailed=false;
  function frame(now) {
    requestAnimationFrame(frame);
    if(frameFailed)return;
    try{ frameStep(now); }catch(e){
      frameFailed=true;window.__cuipiFailed=true;
      const f=$('#fail');
      f.textContent='3D 画面出错了，把这行字截图发我就能定位。（'+(e&&e.message?e.message:e)+'）';
      f.hidden=false;
    }
  }
  function contactPoint() {
    for (const f of fingers.values()) {
      if (typeof f.sqx === 'number' && typeof f.sqy === 'number') {
        let z = 0.6;
        try { z = model.surfaceZ(f.sqx, f.sqy) + 0.06; } catch {}
        return {x: f.sqx, y: f.sqy, z};
      }
    }
    let z = 0.6;
    try { z = model.surfaceZ(0, 0) + 0.06; } catch {}
    return {x: 0, y: 0, z};
  }
  function frameStep(now) {
    const dt = Math.min((now-last)/1000, model === soft ? 1/30 : 0.10);
    last = now;
    if (dt <= 0) return;
    gestures.update(dt);
    pointer.update(dt);
    // 敲壳哒哒：新触点落下（手指按下/手势握下）先敲两下；报废后揉的是碎壳，走沙沙不敲。
    // 揉搓沙沙：裂开后按压点挪动/压入越快，强度越大（手指与手势同走 fingers 表）。
    let rub = 0, rubSpeed = 0;
    const seen = new Set();
    for (const [id, f] of fingers) {
      seen.add(id);
      const prev = prevFingerPos.get(id);
      if (!prev) {
        if (model !== soft) bagCrk += 0.2; // 手指/手势一落袋面就沙沙
        if (!tracker.wrecked && tracker.damage < 0.85) events.knock = Math.max(events.knock, 0.75);
        if (!f.virt) tapTimes.push(now); // 手指快速连点模拟抓爆
      } else if (typeof f.sqx === 'number') {
        const speed = Math.hypot(f.sqx - prev.x, f.sqy - prev.y) / Math.max(dt, 1e-3);
        const dpRate = ((f.p || 0) - prev.p) / Math.max(dt, 1e-3);
        const ri = rubIntensity(f.p || 0, speed, dpRate, tracker.damage, tracker.wrecked);
        if (ri > rub) { rub = ri; rubSpeed = speed; }
      }
      prevFingerPos.set(id, {x: f.sqx || 0, y: f.sqy || 0, p: f.p || 0});
    }
    for (const id of prevFingerPos.keys()) if (!seen.has(id)) {
      const prev = prevFingerPos.get(id);
      if (model !== soft && prev.p > 0.3)
        feedback.bagRelease(Math.min(1.1, 0.35 + prev.p * 0.7), Math.max(-0.85, Math.min(0.85, prev.x / 1.3)));
      prevFingerPos.delete(id);
    }
    if (model !== soft) {
      // 隔袋捏藕片/茶叶蛋：手指/手势一动沙沙，捏深越密；拉丝/外拉时袋子绷紧
      let depth = 0, pan = 0;
      for (const f of fingers.values()) {
        depth = Math.max(depth, f.p || 0);
        if (typeof f.sqx === 'number') pan = Math.max(-0.85, Math.min(0.85, f.sqx / 1.3));
      }
      if (rub > 0 || depth > 0.05) bagCrk += dt * (1.2 + depth * 3.2) + rub * dt * 2.5;
      const interval = 95 - 57 * Math.min(1, depth);
      if (bagCrk > 0.16 && now - bagCrkT > interval && depth > 0.03) {
        feedback.crinkle(Math.min(1.15, 0.32 + depth * 0.65), pan); bagCrk = 0; bagCrkT = now;
      }
      const stretching = model.stretching || gestures.gripState().stretch > 0.08;
      if ((stretching || depth > 0.82) && now - bagTensionT > 460) {
        feedback.bagTension(0.5 + depth * 0.5, pan); bagTensionT = now;
      }
    }
    if (rub > 0) { events.rub = Math.max(events.rub, rub); events.rubSpeed = rubSpeed; }
    let redraw = model === soft ? soft.advance(dt) : model.advance(dt, [...fingers.values()]);
    // 碎片物理每帧推进（本体静止时碎片还要飞/落/躺平）
    const landed = debris.update(dt);
    if (landed.landK > 0) events.land = Math.max(events.land, landed.landK);
    if (debris.movingCount > 0) redraw = true; // 碎片全躺平后不再逼着每帧重绘（茶叶蛋/藕片省电）
    // 破坏进度 + 碎片弹飞：裂壳飞小片、压碎飞大片、爆浆混汁色片
    const toy = toys[toyId];
    const shellColors = toy.chip || ['#E8D9BE', '#D9C7A3'];
    const juiceColor = toy.juice?.color || toy.juiceColor || null;
    const evSnap = {cracks: events.cracks, crush: events.crush, juice: events.juice, squish: events.squish};
    let result = tracker.addEvents(evSnap, now);
    if (rub > 0 && !result.justWrecked) result = tracker.addRub(dt, rub);
    if (evSnap.cracks >= 2 || evSnap.crush > 0 || evSnap.juice > 0) {
      redraw = true;
      const at = contactPoint();
      if (evSnap.crush > 0) debris.spawnBurst({...at, count: Math.min(3 + evSnap.crush * 2, 10),
        power: 1.05, colors: shellColors, juiceColor, juiceRatio: evSnap.juice ? 0.3 : 0});
      else if (evSnap.juice > 0) debris.spawnBurst({...at, count: 5, power: 0.95,
        colors: shellColors, juiceColor, juiceRatio: 0.45});
      else debris.spawnBurst({...at, count: Math.min(2 + evSnap.cracks, 5), power: 0.75,
        colors: shellColors, sizeMul: 0.8});
    }
    // ---- 抓爆判定 + 蓄力窗口 + 三段报废 ----
    const gs = gestures.gripState();
    const pressContacts = [...fingers.values()].filter(f => (f.p || 0) > 0.15);
    const pressing = pressContacts.length > 0 || (gs.camOn && ((gs.L.on && gs.L.grip > 0.3) || (gs.R.on && gs.R.grip > 0.3)));
    if (pressing && !chargeStart && !tracker.wrecked) chargeStart = now;
    if (!pressing) { chargeStart = 0; burstArmed = true; }
    const ch = chargeState(chargeStart, now);
    tapTimes = tapTimes.filter(t => now - t < 900);
    const twoHandsBurst = gs.camOn && gs.L.on && gs.R.on && gs.L.grip >= 0.7 && gs.R.grip >= 0.7;
    const twoFingerBurst = pressContacts.filter(f => !f.virt && (f.p || 0) >= 0.55).length >= 2;
    const tapBurst = tapTimes.length >= 3;
    let burstMul = 0;
    if (burstArmed && !tracker.wrecked && now - lastBurstAt > 700 &&
        (twoHandsBurst || twoFingerBurst || tapBurst)) {
      burstArmed = false; lastBurstAt = now; tapTimes = [];
      burstMul = ch.inWindow ? 2 : 1; // 脆响窗口内抓爆：碎片/爆浆翻倍
      const at = contactPoint();
      feedback.setPan(Math.max(-1, Math.min(1, at.x / 1.5)));
      result = tracker.addBurst(0.34 * burstMul);
      punch = 1; // 推镜 x1.08 + 震屏
      feedback.bagTension(1.05, Math.max(-0.85, Math.min(0.85, at.x / 1.5))); // 抓爆先听见袋子绷紧
      feedback.snap(burstMul > 1 ? 3 : 2); feedback.crush(1.4);
      if (juiceColor) feedback.splash(1.1 * burstMul);
      feedback.vibrate('burst');
      if (!result.stageUp) { // 没跨段也飞一片碎片，抓爆不能没反馈
        debris.spawnBurst({...at, count: 8 * burstMul, power: 1.2, colors: shellColors,
          juiceColor, juiceRatio: juiceColor ? 0.3 : 0, coreColor: toy.crumb?.[1]});
      }
      chargeStart = now; // 抓爆后重新蓄力，段间可停、用户控节奏
      redraw = true;
    }
    if (result.stageUp) {
      // 三段报废逐段爆发：裂壳10 / 爆浆18 / 揉烂30，窗口翻倍封顶84
      const at = contactPoint();
      feedback.setPan(Math.max(-1, Math.min(1, at.x / 1.5)));
      debris.spawnBurst({...at, count: Math.min(STAGE_DEBRIS[result.stageUp] * (burstMul || 1), 84),
        power: 1.1 + result.stageUp * 0.15, colors: shellColors,
        juiceColor, juiceRatio: juiceColor ? (result.stageUp >= 2 ? 0.45 : 0.2) : 0,
        coreColor: toy.crumb?.[1], sizeMul: 1 + result.stageUp * 0.08});
      if (result.stageUp === 1) feedback.crush(1.1);
      if (result.stageUp === 2 && juiceColor) feedback.splash(1.25 * (burstMul || 1));
      punch = Math.max(punch, 0.7);
      wreckToast.textContent = STAGE_NAMES[result.stageUp];
      wreckToast.hidden = false;
      redraw = true;
    }
    if (result.justWrecked) {
      // 报废：本体保持破碎塌陷不自动恢复，大号「再来一个」+ 已捏碎计数 + 连击
      wreckedCount++;
      const combo = comboTracker.hit(now);
      againButton.textContent = '再来一个 · 已捏碎 ' + wreckedCount + ' 个';
      againButton.hidden = false;
      if (combo >= 2) {
        comboEl.textContent = '连击 x' + combo + '！';
        comboEl.hidden = false; comboHideAt = now + 2400;
      }
      feedback.snap(2); feedback.vibrate('burst');
      redraw = true;
    }
    // 蓄力 HUD：摄像头模式接管手势 HUD，手指模式用 chargeHud；窗口内变红
    if (pressing && !tracker.wrecked && chargeStart) {
      const title = ch.inWindow ? '就是现在，抓爆！' : '蓄力中…';
      const text = gs.camOn ? '双手一起握紧抓爆，条红时碎片爆浆翻倍'
                            : '双指一起按或快速连点抓爆，条红时翻倍';
      if (gs.camOn) { chargeHud.hidden = true;
        gestures.setHudOverride({key: 'charge', title, text, meter: ch.frac, hot: ch.inWindow}); }
      else { gestures.setHudOverride(null); chargeHud.hidden = false;
        chargeTitle.textContent = title; chargeText.textContent = text;
        chargeMeter.style.width = Math.round(ch.frac * 100) + '%';
        chargeHud.classList.toggle('hot', ch.inWindow); }
    } else { chargeHud.hidden = true; gestures.setHudOverride(null); }
    if (comboHideAt && now > comboHideAt) { comboEl.hidden = true; comboHideAt = 0; }
    // 推镜震屏：抓爆瞬间 zoom x1.08 + 2~4px 抖，松开/衰减拉回
    if (punch > 0.01 && baseZoom) {
      camera.zoom = baseZoom * (1 + 0.08 * punch); camera.updateProjectionMatrix();
      const sh = punch * (2 + Math.random() * 2);
      canvas.style.transform = 'translate(' + ((Math.random() - 0.5) * 2 * sh).toFixed(1) + 'px,' +
        ((Math.random() - 0.5) * 2 * sh).toFixed(1) + 'px)';
      punch *= Math.exp(-dt * 5); redraw = true;
    } else if (punch) {
      punch = 0; canvas.style.transform = '';
      if (baseZoom) { camera.zoom = baseZoom; camera.updateProjectionMatrix(); }
    }
    feedback.setStage(tracker.damage, tracker.wrecked);
    feedback.flush(events);
    if (redraw) renderer.render(model.scene, camera);
    gestures.draw();
  }
  window.__cuipiReady = true;
  $('#fail').hidden = true; // 慢载入横幅在真正启动后收掉，不再假报失败
  // 酒酿圆子已改主场景原生软体，不再有 iframe/GLB/第二 WebGL 上下文。
  requestAnimationFrame(frame);
}
