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
  const events = {cracks:0, crush:0, land:0, ticks:0, squish:0};
  let pressId = 0, toyId, model, appleStack, eggModel, appleCount = 1;
  const nextId = () => ++pressId;
  const getModel = () => model;
  const feedback = createToyFeedback(fingers, () => model?.audio?.stop(true));
  const soft = createSoftBody({
    THREE, renderer, scene, sun, fingers, events, feedback,
    onCanRoll() { rollButton.hidden = false; }
  });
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
    gestures.resize();
  }
  function reset() {
    pointer.clear();
    gestures.reset();
    rollButton.hidden = true;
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
    toySelect.value = toyId;
    $('#app').dataset.toy = toyId;
    $('#toyName').textContent = toy.label ?? toy.name;
    $('#sliceControl').hidden = toyId !== 'apple';
    $('#stretchHint').hidden = !toy.stretchable;
    $('#resetBtn').textContent = toy.resetLabel;
    $('#startP2').textContent = toy.help;
    rollButton.textContent = toy.mold ? '压回整块' : '揉圆';
    if (toyId !== 'tomato' && !$('#goBtn').disabled) $('#start').hidden = true;
    document.documentElement.style.setProperty('--bg', toy.background);
    scene.background.set(toy.background);
    renderer.toneMappingExposure = toy.twistWrap ? 1.26 : 1.05;
    reset();
    fit();
  }

  toySelect.addEventListener('change', () => { feedback.unlock(); selectToy(toySelect.value); });
  window.__bindTap($('#resetBtn'), () => { feedback.unlock(); reset(); });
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
  function frameStep(now) {
    const dt = Math.min((now-last)/1000, model === soft ? 1/30 : 0.10);
    last = now;
    if (dt <= 0) return;
    gestures.update(dt);
    pointer.update(dt);
    const redraw = model === soft ? soft.advance(dt) : model.advance(dt, [...fingers.values()]);
    feedback.flush(events);
    if (redraw) renderer.render(model.scene, camera);
    gestures.draw();
  }
  window.__cuipiReady = true;
  $('#fail').hidden = true; // 慢载入横幅在真正启动后收掉，不再假报失败
  // 酒酿圆子已改主场景原生软体，不再有 iframe/GLB/第二 WebGL 上下文。
  requestAnimationFrame(frame);
}
