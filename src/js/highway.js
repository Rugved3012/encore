import * as T from 'three'

export function highway(canvas) {
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.05,490)
 scene.fog=new T.FogExp2(0xf17285,.0081)
 let seed=31
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
 const basic=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide})
 function mesh(g,m,x=0,y=0,z=0,parent=scene){
  let o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o
 }
 const box=(p,x,y,z,w,h,d,m)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p)
 function shader(fragmentShader,uniforms={}){
 return new T.ShaderMaterial({uniforms,vertexShader:`
 varying vec3 v;
 void main(){vec4 p=modelMatrix*vec4(position,1.);v=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
 fragmentShader:`varying vec3 v;uniform float time;
 float hash(vec2 p){return fract(sin(dot(p,vec2(41.13,72.57)))*43274.13);}
 float noise(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);}
 `+fragmentShader,side:T.DoubleSide})
 }
 let clock={value:0}
 const sky=mesh(new T.SphereGeometry(410,36,20),shader(`
 void main(){
 vec3 rd=normalize(v-cameraPosition);
 float a=rd.y;
 vec2 q=rd.xy/max(.04,-rd.z);
 float d=length(q-vec2(.0,.079));
 vec3 col=mix(vec3(1.,.45,.31),vec3(.92,.095,.39),smoothstep(.01,.26,a));
 col=mix(col,vec3(.155,.031,.28),smoothstep(.16,.53,a));
 col+=vec3(1.,.4,.19)*.52*exp(-d*5.);
 vec2 pp=q*vec2(4.,36.)+vec2(time*.015,0.);
 float n=noise(pp)*.56+noise(pp*2.)*.29+noise(pp*4.)*.15;
 float clouds=smoothstep(.48,.84,n)*smoothstep(.05,.48,d);
 col=mix(col,vec3(.20,.03,.22),clouds*.42);
 col+=smoothstep(.59,.7,n)*.13*vec3(1.,.54,.48);
 float disc=1.-smoothstep(.133,.134,d);
 vec3 sun=mix(vec3(1.,.44,.20),vec3(1.,.94,.68),smoothstep(-.025,.218,q.y));
 col=mix(col,sun,disc);
 col+=vec3(1.,.38,.07)*.26*exp(-abs(d-.134)*27.);
 col+=step(.999,hash(floor(q*700.)))*smoothstep(.20,.54,a)*.7;
 gl_FragColor=vec4(col+(.5-hash(gl_FragCoord.xy))*.029,1.);
 }`,{time:clock}))
 const road=mesh(new T.PlaneGeometry(17,375),shader(`
 void main(){
 float x=v.x,z=v.z-time*17.;
 float far=smoothstep(12.,140.,-v.z);
 float grain=hash(floor(vec2(x*146.,z*90.)));
 float n=noise(vec2(x*6.,z*42.))*.6+grain*.4;
 vec3 c=vec3(.075,.041,.129)+grain*.045;
 c+=vec3(.28,.038,.14)*smoothstep(0.,30.,-v.z);
 c+=vec3(1.,.39,.18)*(.42+n*.62)*exp(-abs(x)*.52)*smoothstep(1.,65.,-v.z);
 c+=vec3(.51,.02,.3)*exp(-abs(abs(x)-5.7))*(.5+n)*.53;
 c+=vec3(.93,.015,.09)*smoothstep(1.8,2.55,v.z)*exp(-abs(abs(x)-.78)*4.)*exp(-abs(v.z-2.55)*.8)*n*1.8;
 c*=1.-.86*exp(-x*x*.83-v.z*v.z*.28);
 float lane=abs(x);
 if(abs(lane-5.65)<.088||abs(lane-5.86)<.038)c=mix(c,vec3(1.,.52,.31),.83);
 if(abs(lane-1.95)<.072&&mod(z,7.8)<3.4)c=mix(c,vec3(.98,.77,.70),.78);
 if(lane>6.25)c*=.46;
 c=mix(c,vec3(1.,.42,.39),far*.88);
 gl_FragColor=vec4(c,1.);
 }`,{time:clock} ),0,-.01,-165)
 road.rotation.x=-Math.PI/2
 const water=mesh(new T.PlaneGeometry(590,390),shader(`void main(){
 float n=noise(vec2(v.x*.41,v.z*3.+time*.8));
 vec3 c=mix(vec3(.12,.04,.22),vec3(.96,.26,.42),n);
 c+=smoothstep(.66,.94,n)*vec3(.9,.43,.2);
 c=mix(c,vec3(.99,.43,.35),smoothstep(18.,180.,-v.z));
 gl_FragColor=vec4(c,1.);}`,{time:clock}),0,-1,-168)
 water.rotation.x=-Math.PI/2
 // Layered headlands and buildings beyond the right shoulder.
 for(let k=0;k<3;k++){
 let vertices=[],last=0
 for(let x=-280;x<280;x+=.64){
 let y=(.45+.2*Math.sin(x*.07+k)+.13*Math.sin(x*.17)+.055*rnd())*Math.min(1,Math.abs(x)/68)*(k===2?42:23)
 let z=-124-k*52
 vertices.push(x,-6,z,x,last,z,x+.64,y,z,x+.64,y,z,x+.64,-6,z,x,-6,z);last=y
 }
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));mesh(geo,basic([0x4b1743,0x9e2a51,0xe14e65][k]))
 }
 const dark=basic(0x190e26),purple=basic(0x3b1742),rim=basic(0xff686f),white=basic(0xffedac)
 for(let side of [-1,1]){
 box(scene,side*6.32,.56,-142,.14,.21,325,purple)
 box(scene,side*6.32,.674,-142,.16,.018,325,rim)
 }
 let moving=new T.Group();scene.add(moving)
 const unit=new T.BoxGeometry(1,1,1)
 function instances(m,list){
 let o=new T.InstancedMesh(unit,m,list.length),mat=new T.Matrix4()
 list.forEach(([x,y,z,w,h,d],i)=>{mat.makeScale(w,h,d);mat.setPosition(x,y,z);o.setMatrixAt(i,mat)})
 moving.add(o)
 }
 let posts=[],lights=[],towers=[],windows=[]
 for(let j=-4;j<84;j++){
 for(let side of [-1,1]){
 posts.push([side*6.36,.29,-j*4,.14,.59,.17])
 lights.push([side*6.25,.56,-j*4,.046,.124,.2])
 }
 let h=4+rnd()*14,x=26+rnd()*21,z=-j*4
 towers.push([x,h*.5-1,z,6,h,4])
 for(let a=0;a<15;a++)windows.push([x-3.02,Math.floor(rnd()*(h-1)),z+rnd()*3-1.5,.1,.22,.34])
 }
 instances(dark,posts);instances(white,lights);instances(purple,towers);instances(rim,windows);scene.add(...moving.children.slice(-2))
 // A palm is one mesh with a swept trunk and individually tapered leaflets.
 function palm(){
 let vertices=[],point=(x,y,z)=>new T.Vector3(x,y,z)
 function tri(a,b,c){vertices.push(...a.toArray(),...b.toArray(),...c.toArray())}
 function trunk(i,j){let t=i/12,a=j*Math.PI/3,r=.31-.18*t;return point(Math.sin(t*1.9)*.9+r*Math.cos(a),11*t,r*Math.sin(a))}
 for(let i=0;i<12;i++)for(let j=0;j<6;j++){
 let a=trunk(i,j),b=trunk(i+1,j),c=trunk(i+1,j+1),d=trunk(i,j+1);tri(a,b,c);tri(c,d,a)}
 for(let i=0;i<17;i++){
 let ang=i*2.4,r=2+rnd()*2.2,lift=1+rnd()*4,fall=lift*.75+1.8*rnd(),dir=point(Math.cos(ang),0,Math.sin(ang)),cross=point(-dir.z,0,dir.x)
 function at(t){return point(.85,11+lift*t-fall*t*t,0).addScaledVector(dir,t*r)}
 for(let k=0;k<18;k++){
 let t=k/18,a=at(t),b=at(t+.074),width=Math.sin(t*3.14)*.56+.07
 for(let side of [-1,1]){
 let tip=at(t+.13).addScaledVector(cross,width*side);tip.y-=width*(1+rnd()*1.7)
 tri(a,b,tip);tri(a,b,at(t+.03).addScaledVector(cross,.08*side))
 }}}
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));return geo
 }
 const tree=palm(),trees=[]
 for(let side of [-1,1])for(let j=0;j<15;j++){
 let o=mesh(tree,dark,side*(7.8+rnd()*1.8),-1,0);o.rotation.y=rnd()*6;o.scale.setScalar(.68+rnd()*.57)
 trees.push([o,j*13.5+(side===1?6:0)])
 }
 const car=new T.Group();scene.add(car)
 const enamel=basic(0x25102c),glass=basic(0x361538),edge=basic(0xc12b62),black=basic(0x0b0717),red=basic(0xff153e)
 function loft(profiles,mat){
 let a=[],ids=[]
 profiles.forEach(([z,w,low,high],i)=>{
 a.push(-w,low,z,-w*.94,high-.04,z,-w*.78,high,z,w*.78,high,z,w*.94,high-.04,z,w,low,z)
 if(i)for(let j=0;j<5;j++){let b=i*6+j;ids.push(b-6,b,b+1,b-6,b+1,b-5)}
 })
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(a,3));geo.setIndex(ids)
 mesh(geo,mat,0,0,0,car)
 }
 loft([[-2.3,1.04,.24,.64],[-1.32,1.12,.2,.82],[.8,1.15,.2,.92],[2.15,1.13,.25,.92]],enamel)
 loft([[-1.4,1,.75,1],[-.68,.87,.85,1.31],[.3,.86,.88,1.33],[1.42,1.04,.84,.92]],glass)
 box(car,0,1.327,-.16,1.53,.044,1.08,enamel)
 box(car,0,1.343,.335,1.52,.014,.018,rim)
 for(let j=0;j<8;j++)box(car,0,1.302-j*.046,.417+j*.13,1.62+j*.046,.025,.1,black)
 box(car,0,.59,2.15,2.22,.66,.1,enamel)
 box(car,0,.69,2.207,2.15,.305,.03,black)
 box(car,0,.395,2.22,2.28,.12,.14,black)
 box(car,0,.474,2.28,2.21,.017,.022,edge)
 box(car,0,.88,2.21,2.21,.028,.025,edge)
 box(car,0,.995,2.075,2.32,.052,.265,black)
 box(car,0,1.025,2.187,2.3,.018,.04,rim)
 let plate=document.createElement('canvas');plate.width=256;plate.height=80
 let p=plate.getContext('2d');p.fillStyle='#ffd392';p.fillRect(0,0,256,80);p.fillStyle='#210c2a';p.font='900 56px monospace';p.fillText('ENCORE',24,60)
 let tex=new T.CanvasTexture(plate);tex.colorSpace=T.SRGBColorSpace
 mesh(new T.PlaneGeometry(.44,.136),new T.MeshBasicMaterial({map:tex}),0,.657,2.25,car)
 let halo=document.createElement('canvas');halo.width=halo.height=128;p=halo.getContext('2d')
 let grad=p.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'#ff472e');grad.addColorStop(.35,'#ff063677');grad.addColorStop(1,'#ff003700');p.fillStyle=grad;p.fillRect(0,0,128,128)
 let sprite=new T.SpriteMaterial({map:new T.CanvasTexture(halo),transparent:true,blending:T.AdditiveBlending,depthWrite:false})
 for(let s of [-1,1]){
 for(let z of [-1.32,1.39])mesh(new T.CylinderGeometry(.335,.335,.33,18),black,1*s,.327,z,car).rotation.z=Math.PI/2
 box(car,.84*s,.952,2.074,.074,.119,.113,black)
 box(car,1.13*s,1,-.67,.22,.11,.16,enamel)
 for(let k=0;k<3;k++){
 box(car,(.48+k*.224)*s,.683,2.24,.19,.199,.034,red)
 for(let n=0;n<3;n++)box(car,(.48+k*.224)*s,.625+n*.056,2.26,.185,.028,.01,white)
 }
 let glow=new T.Sprite(sprite);glow.position.set(.71*s,.68,2.33);glow.scale.set(1.55,.74,1);car.add(glow)
 mesh(new T.CylinderGeometry(.069,.069,.21,16),dark,.825*s,.241,2.22,car).rotation.x=Math.PI/2
 }
 let W=0,H=0
 return {
 render(t){
 let w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 if(w!==W||h!==H){renderer.setSize(w,h,false);W=w;H=h;camera.aspect=w/h;camera.updateProjectionMatrix()}
 clock.value=t
 moving.position.z=t*17%4
 for(let [o,offset] of trees)o.position.z=10-((offset+201.5-(t*17)%202.5+202.5)%202.5)
 car.position.x=.21*Math.sin(t*.66);car.rotation.y=.013*Math.cos(t*.66);car.position.y=.007*Math.sin(t*12.2)
 camera.position.set(.13*Math.sin(t*.36),2.11+.035*Math.sin(t*.66),8.8+.1*Math.sin(t*.41))
 camera.lookAt(0,3.55,-53)
 renderer.render(scene,camera)
 },
 dispose(){scene.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()});renderer.dispose();renderer.forceContextLoss()}
 }
}
