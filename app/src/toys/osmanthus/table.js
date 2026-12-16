// Reuse the same layered GLB player for the gesture, mouse and standalone versions.
// The host owns camera recognition, pointer capture, sound and vibration.
class OsmanthusTable {
  constructor(THREE,overlay,audioOutput,onSnap) {
    this.kit={width:1.40,depth:1.24};
    this.body={x:0,y:0};
    this.point=new THREE.Vector3();
    this.plane=new THREE.Plane(new THREE.Vector3(0,0,1),0);
    this.origin=location.protocol==='file:'?'*':location.origin;
    this.frame=document.createElement('iframe');
    this.frame.className='osmanthus-layer';
    this.frame.title='酒酿圆子试捏';this.frame.tabIndex=-1;this.frame.setAttribute('aria-hidden','true');
    this.frame.src='previews/osmanthus.html?embed=1';
    // 载入提示 + 碗装语境 + 枸杞点缀（模型本身是袋装，靠碗沿和枸杞拉成一碗酒酿圆子）
    this.loading=document.createElement('div');
    this.loading.className='osmanthus-loading';this.loading.textContent='酒酿圆子正在载入…';
    this.bowl=document.createElement('div');this.bowl.className='osmanthus-bowl';
    this.gojis=[];
    const gojiPos=[[30,58,26],[38,66,20],[64,62,24],[70,52,18],[46,72,22],[56,44,16],[24,46,17],[76,66,19]];
    for(const [x,y,r] of gojiPos){
      const g=document.createElement('div');g.className='osmanthus-goji';
      g.style.left=x+'%';g.style.top=y+'%';g.style.width=r+'px';g.style.height=(r*0.62)+'px';
      this.gojis.push(g);
    }
    this.loadTimer=setTimeout(()=>{
      if(!this.ready)this.loading.textContent='载入有点慢，网络好一点再切回来试试';
    },12000);
    this.outline=[];
    this.last='';this.ready=false;this.active=false;this.audio=null;
    this.message=e=>{
      if(e.source!==this.frame.contentWindow||(this.origin!=='*'&&e.origin!==this.origin)||!e.data?.osmanthus)return;
      const m=e.data;
      if(m.type==='layout'&&Array.isArray(m.outline)){
        this.outline=m.outline;this.ready=true;this.last='';
        this.loading.hidden=true;clearTimeout(this.loadTimer);
        this.viewHeight=m.viewHeight/30; // millimetres in the GLB viewer, 3 cm per host unit
        if(this.camera)this.fit(this.camera);
      }
      if(m.type==='quiet')this.audio?.stop(m.immediate);
      if(m.type==='sound'&&this.active&&!document.hidden){
        if(m.snaps>0)onSnap(m.load);
        const out=audioOutput();
        if(out){
          this.audio??=new OsmanthusAudio(out.context,out.output);
          this.audio.update(m.load,m.shear,m.wet,m.snaps,m.grit);
        }else this.audio?.stop(true);
      }
    };
    window.addEventListener('message',this.message);
    overlay.before(this.frame);
    overlay.after(this.bowl,...this.gojis,this.loading);
  }
  post(data){this.frame.contentWindow?.postMessage({osmanthus:true,...data},this.origin);}
  fit(camera){
    this.camera=camera;
    camera.clearViewOffset();camera.zoom=1;
    const height=this.viewHeight||4;
    camera.position.set(0,0,height/(2*Math.tan(camera.fov*Math.PI/360)));
    camera.up.set(0,1,0);camera.lookAt(0,0,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  contains(x,y){
    let inside=false;
    for(let i=0,j=this.outline.length-1;i<this.outline.length;j=i++){
      const a=this.outline[i],b=this.outline[j];
      if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside;
    }
    return inside;
  }
  hit(raycaster){
    if(!this.ready)return null;
    const point=raycaster.ray.intersectPlane(this.plane,this.point);
    if(!point)return null;
    const clip=point.clone().project(this.camera);
    return this.contains((clip.x+1)/2,(1-clip.y)/2)?{point,body:this.body}:null;
  }
  topAt(){return this.body;}
  surfaceZ(){return 0;}
  advance(dt,fingers){
    if(!this.ready)return false;
    const contacts=fingers.map(f=>{
      let x=f.nx,y=f.ny;
      if(f.virt){this.point.set(f.bx,f.by,0).project(this.camera);x=this.point.x;y=this.point.y;}
      const quantize=v=>Math.round(v*4096)/4096;
      return {id:f.pid,x:quantize((x+1)/2),y:quantize((1-y)/2),p:quantize(f.p)};
    });
    const key=JSON.stringify(contacts);
    this.active=contacts.some(c=>c.p>.017);
    if(!this.active)this.audio?.stop();
    if(key!==this.last){this.last=key;this.post({type:'contacts',contacts});}
    return false; // The transparent player redraws until its gel has settled.
  }
  reset(){
    this.active=false;this.last='';
    this.audio?.stop(true);if(this.ready)this.post({type:'reset'});
  }
  setVisible(on){
    this.frame.style.display=on?'':'none';
    this.bowl.style.display=on?'':'none';
    for(const g of this.gojis)g.style.display=on?'':'none';
    this.loading.style.display=on&&!this.ready?'':'none';
    if(!on)this.audio?.stop(true);
  }
  dispose(){this.audio?.stop(true);clearTimeout(this.loadTimer);window.removeEventListener('message',this.message);
    this.frame.remove();this.bowl.remove();this.loading.remove();for(const g of this.gojis)g.remove();}
}
