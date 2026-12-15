import * as T from 'three'

// Two distant ridgelines and shoreline silhouettes, batched into one
// vertex-coloured mesh. No realtime shadow maps or per-peak draw calls.
function terrain(alpine){
 const pts=[],tints=[],col=new T.Color()
 let seed=alpine?741:193
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const tri=(a,b,c,color)=>{
  pts.push(...a,...b,...c);col.setHex(color)
  for(let i=0;i<3;i++)tints.push(col.r,col.g,col.b)
 }
 const strip=(a,b,c,d,color)=>{tri(a,b,c,color);tri(a,c,d,color)}
 const xyz=(a,r,h)=>[Math.sin(a)*r,h,-Math.cos(a)*r]
 for(let row=0;row<2;row++){
  const n=row?186:116,r=row?29:46
  const pts=[]
  for(let i=0;i<n;i++){
   const a=i/n*Math.PI*2
   const h=(.42+.19*Math.sin(a*5+.9)+.19*Math.sin(a*13+row)+random()*.34)
   pts.push(xyz(a,r,alpine?(row?1.3+4.1*h:4.7+10.6*h):.5+h*(row?2.1:4)))
  }
  for(let i=0;i<n;i++){
   const a=pts[i],b=pts[(i+1)%n],x=xyz(i/n*6.283185,r,-4),y=xyz((i+1)/n*6.283185,r,-4)
   const c=xyz((i+.3)/n*6.283185,r-2,(a[1]+b[1])*.27)
   const bright=a[1]>b[1]
   if(alpine){
    tri(a,b,c,row?(bright?0x96b7c8:0x6083a1):(bright?0xfff9e4:0xd1e9ff))
    tri(a,c,x,row?0x487485:0x91b1d0)
    tri(c,b,y,row?0x385978:0x6485ac)
    tri(x,c,y,row?0x3c667a:0x658ab1)
   }else strip(a,b,y,x,row?0x101935:bright?0x233965:0x233058)
  }
 }
 if(alpine){
  for(let i=0;i<232;i++){
   const a=random()*Math.PI*2,r=10+random()*10,h=1.9+random()*3.2
   for(let j=0;j<3;j++){
    const base=h*(.12+j*.23),spread=(.91-.2*j)/r
    const peak=xyz(a,r,h*(.6+j*.2))
    tri(xyz(a-spread,r,base),xyz(a+spread,r,base),peak,j===0?0x123945:j===1?0x1b4c5b:0x235767)
    tri(xyz(a-spread*.79,r-.06,base+h*.1),xyz(a+spread*.51,r-.06,base+h*.16),xyz(a,r-.06,h*(.6+j*.2)),j===2?0xe9f9ff:0x90b9d2)
   }
  }
 }else{
  // Port towers, warm windows, and their broken reflections.
  for(let i=0;i<145;i++){
   const a=random()*Math.PI*2,r=20+random()*4,d=(.23+random()*.41)/r,h=.65+random()**3*4
   const panel=(start,end,y,z,depth,color)=>strip(xyz(start,depth,y),xyz(end,depth,y),xyz(end,depth,z),xyz(start,depth,z),color)
   panel(a-d,a+d,-.3,h,r,random()>.5?0x131c37:0x192b4b)
   for(let j=.21;j<h-.05;j+=.26){
    for(let x=-.75;x<.7;x+=.5)if(random()>.46)panel(a+x*d,a+(x+.24)*d,j,j+.082,r-.22,random()>.56?0xffbb76:0x55e2fc)
   }
   if(i%6===0){
    panel(a-.0014,a+.0014,h,h+1.3,r,0x182d55)
    panel(a-.0026,a+.0026,h+1.24,h+1.33,r-.04,0xff463e)
   }
   for(let j=0;j<6;j++){
    const radius=8+random()*8
    const p=xyz(a,radius,-.11),w=.06+random()*.24
    tri([p[0]-w,p[1],p[2]],[p[0]+w,p[1],p[2]],[p[0],p[1],p[2]+.13],j%2?0x2073aa:0xac806b)
   }
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(tints,3))
 return new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}))
}
export function landscapes(scene,original,key,rim,floor,rail){
 const group=new T.Group()
 const sky=new T.ShaderMaterial({
  uniforms:{ice:{value:0}},side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`
  varying vec3 ray;
  uniform float ice;
  void main(){
   vec3 v=normalize(ray);
   float h=smoothstep(.015,.51,v.y);
   vec3 moon=normalize(vec3(.50,.25,-1.));
   float r=distance(v,moon);
   vec3 night=mix(vec3(.14,.31,.55),vec3(.006,.012,.056),h);
   float arc=.27+.057*sin(v.x*5.+v.z*3.)+.035*sin(v.x*16.);
   night+=vec3(.014,.23,.18)*exp(-18.*abs(v.y-arc))*(.61+.28*sin(v.x*36.)+.11*sin(v.x*129.));
   vec3 cell=floor(v*381.);
   float star=step(.997,fract(sin(dot(cell,vec3(8.11,31.43,76.1)))*4363.91));
   night+=star*.65*h;
   vec3 day=mix(vec3(1.,.81,.52),vec3(.11,.43,.85),h);
   day+=vec3(.32,.26,.19)*smoothstep(.66,1.25,sin(v.y*52.+4.*v.x)+.42*sin(v.y*157.+11.*v.x));
   vec3 col=mix(night,day,ice);
   col+=mix(vec3(.145,.44,.54),vec3(.63,.45,.23),ice)*exp(-r*8.);
   col=mix(col,vec3(1.,.965,.84),1.-smoothstep(.045,.047,r));
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`})
 group.add(new T.Mesh(new T.SphereGeometry(67,42,16),sky))
 const water=new T.Mesh(new T.PlaneGeometry(103,103),new T.MeshBasicMaterial({color:0x0c355f}))
 water.rotation.x=-Math.PI/2;water.position.y=-.18;group.add(water)
 const port=terrain(false),mountains=terrain(true)
 group.add(port,mountains);scene.add(group)
 return index=>{
  original.visible=index===0;group.visible=!original.visible
  port.visible=water.visible=index===1;mountains.visible=index===2
  sky.uniforms.ice.value=Number(index===2)
  key.color.setHex([0xffeed9,0xd4e6ff,0xfff5ed][index])
  rim.color.setHex([0xff9964,0x52def5,0xffce8d][index])
  floor.color.setHex([0xffffff,0x98a4e4,0xaef6ce][index])
  rail.color.setHex([0x10213a,0x14142e,0x143341][index])
 }
}
