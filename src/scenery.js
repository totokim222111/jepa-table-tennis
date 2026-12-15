import * as T from 'three'
import {promenade} from './waterfront.js'

const tau=Math.PI*2
// A separate depth for each shoreline keeps the horizon behind the nearer
// ridge in both eyes. The artwork runs eastward from the back of the court.
function horizon(map,r,h,bottom){
 const height=tau*r*h/4096
 const belt=new T.Mesh(new T.CylinderGeometry(r,r,height,160,1,true,0,-tau),
  new T.MeshBasicMaterial({map,alphaTest:.42,side:T.FrontSide}))
 belt.position.y=bottom+height/2
 return belt
}
function atmosphere(ice,time,cloud){
 const mat=new T.ShaderMaterial({
  uniforms:{ice,time,cloud},side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 ray;
   void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
   varying vec3 ray;
   uniform float ice,time;
   uniform sampler2D cloud;
   void main(){
    vec3 d=normalize(ray);
    float h=smoothstep(-.065,.49,d.y);
    vec3 sun=normalize(mix(vec3(.367,.231,-1.),vec3(-.66,.4,-1.),ice));
    float dist=length(sun-d);
    vec2 uv=d.xz/(max(.035,d.y)+.075)*vec2(.113,.181);
    uv.x+=time*.0017;
    vec3 bands=texture2D(cloud,uv).rgb;
    vec3 dusk=mix(vec3(.99,.40,.51),vec3(.17,.24,.55),smoothstep(-.12,.19,d.y));
    vec3 night=mix(dusk,vec3(.022,.038,.17),smoothstep(.055,.52,d.y));
    float veil=smoothstep(.07,.16,d.y)*(1.-smoothstep(.27,.65,d.y));
    night+=vec3(.015,.083,.14)*bands.r*veil;
    night+=vec3(.14,.38,.52)*exp(-dist*6.5)+vec3(.53,.69,.68)*exp(-abs(dist-.039)*42.);
    vec3 day=mix(vec3(1.,.80,.59),vec3(.27,.64,.89),h);
    day=mix(day,vec3(.095,.34,.67),smoothstep(.3,1.,d.y));
    day+=vec3(1.,.67,.38)*exp(-dist*3.2);
    vec3 col=mix(night,day,ice);
    float cloudLight=smoothstep(.42,.78,bands.g);
    vec3 vapour=mix(mix(vec3(.18,.18,.41),vec3(.95,.49,.68),cloudLight),
     mix(vec3(.83,.82,.92),vec3(1.,1.,.97),cloudLight),ice);
    vapour+=.55*exp(-dist*4.);
    float stars=texture2D(cloud,vec2(atan(d.x,-d.z)*.95493,d.y)).b;
    col+=stars*.83*smoothstep(.13,.31,d.y)*(1.-ice);
    float radius=mix(.039,.029,ice);
    col=mix(col,vec3(1.,.99,.88),1.-smoothstep(radius-.0012,radius+.0012,dist));
    col=mix(col,vapour,smoothstep(.47,.63,bands.r)*(.58+ice*.38)*smoothstep(-.02,.18,d.y));
    gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(2.2)),1.);
    #include <colorspace_fragment>
   }`})
 const dome=new T.Mesh(new T.SphereGeometry(69,40,20),mat)
 dome.renderOrder=1
 return dome
}
// Ripple the city image below its waterline in a single pass. No second
// scene render, framebuffer copy or screen-space reflection is required.
function harbourWater(city,time,cloud){
 const m=new T.ShaderMaterial({uniforms:{city:{value:city},time,cloud},
  vertexShader:`varying vec3 p;
   void main(){vec4 world=modelMatrix*vec4(position,1.);p=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}`,
  fragmentShader:`
   varying vec3 p;
   uniform sampler2D city,cloud;
   uniform float time;
   void main(){
    vec3 dir=normalize(p-cameraPosition);
    vec2 uv=p.xz*vec2(.32,.64)+time*vec2(.0018,.031);
    float w=texture2D(cloud,uv).g-.5;
    float u=.5+atan(dir.x,-dir.z)/6.283185;
    float v=.034+max(0.,(-dir.y-.078)*2.3)*(1.1+w*4.);
    vec3 lights=texture2D(city,vec2(u+w*.016,v)).rgb;
    vec3 c=vec3(.007,.018,.065)+lights*(.09+smoothstep(-.2,.27,w))*.84;
    c+=vec3(.03,.056,.118)*smoothstep(.06,.23,w);
    float silver=exp(-abs(dir.x-.339+w*.11)*19.)*smoothstep(.01,.18,w);
    c+=vec3(.37,.65,.86)*silver;
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`})
 const sea=new T.Mesh(new T.CircleGeometry(40,96),m)
 sea.rotation.x=-Math.PI/2;sea.position.y=-1.46
 return sea
}
export function landscapes(scene,original,key,rim,floor,wood,renderer){
 const shared=new T.Group(),bay=new T.Group(),snow=new T.Group()
 scene.add(shared,bay,snow)
 const time={value:0},ice={value:0},pending=[],failed=new Set()
 const load=name=>{
  let resolve
  const ready=new Promise(done=>{resolve=done})
  const tex=new T.TextureLoader().load('/scenic/'+name+'.webp',resolve,undefined,resolve)
  pending.push({tex,ready,name})
  if(name!=='sky')tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=T.RepeatWrapping
  if(name==='sky')tex.wrapT=T.RepeatWrapping
  return tex
 }
 // Contact with the railing and warm/cool pools from the lamps. Reuse the
 // deck's existing shader so neither the roof nor the glass needs a pass.
 const outdoor={value:0}
 wood.onBeforeCompile=shader=>{
  shader.uniforms.ice=ice;shader.uniforms.outdoor=outdoor
  shader.fragmentShader='uniform float ice, outdoor;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    if(outdoor>.5){
     vec2 p=abs(vMapUv-2.)*2.749;
     float edge=5.405-max(p.x,p.y);
     float interval=abs(mod(min(p.x,p.y)+.9,1.8)-.9);
     float post=length((p-vec2(4.91,3.15))*vec2(1.,1.3));
     float attenuation=.54+.46*smoothstep(.0,.94,edge);
     attenuation*=.39+.61*smoothstep(.17,.92,post);
     float light=exp(-4.*interval*interval-1.38*edge*edge);
     float rafter=abs(mod(2.32*vMapUv.y+vMapUv.x*.32,1.)-.5);
     float sun=1.-.26*smoothstep(.24,.34,rafter)*smoothstep(2.6,3.8,p.x);
     outgoingLight=outgoingLight*attenuation*mix(.74,sun,ice)
       +mix(vec3(.004,.232,.39),vec3(.63,.29,.084),ice)*light*.74;
    }
    #include <opaque_fragment>`)
 }
 const cloud={value:load('sky')}
 shared.add(atmosphere(ice,time,cloud))
 const city=load('port1')
 bay.add(horizon(load('port0'),59,320,-4.8),horizon(city,36,320,-1.91),harbourWater(city,time,cloud))
 const harbour=promenade(bay,false)
 snow.add(horizon(load('snow0'),54,704,-12.64),horizon(load('snow1'),23,384,-4.26))
 const lodge=promenade(snow,true)
 let active=0
 function venue(i){
  active=i;outdoor.value=Number(i!==0);ice.value=Number(i===2)
  original.visible=i===0;shared.visible=i!==0;bay.visible=i===1;snow.visible=i===2
  key.color.setHex([0xffeed9,0xd1e0ff,0xffeee4][i])
  rim.color.setHex([0xff9964,0x4adfff,0xffc382][i])
  floor.color.setHex([0xffffff,0x997fd1,0x97dacf][i])
  wood.color.setHex([0xe6c1ab,0x544c91,0xc2a291][i])
  wood.roughness=[.46,.68,.77][i]
  wood.envMapIntensity=[.43,.21,.28][i]
 }
 venue.tick=dt=>{
  if(!active)return
  time.value+=dt
  if(active===1)harbour(time.value);else lodge(time.value)
 }
 venue.available=i=>!failed.has(i)
 venue.ready=(async()=>{
  for(const {tex,ready,name} of pending){
   await ready
   if(!tex.image){
    if(name==='sky'||name.startsWith('port'))failed.add(1)
    if(name==='sky'||name.startsWith('snow'))failed.add(2)
    continue
   }
   await new Promise(resolve=>requestAnimationFrame(resolve))
   renderer.initTexture(tex)
  }
 })()
 return venue
}
