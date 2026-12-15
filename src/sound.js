import {speechTrack,readSpeech} from './speech.js'
import {cast} from './game.js'
import {clamp} from './physics.js'
import slices from './foley.json' with {type:'json'}
export class Mixer{
 constructor(settings){this.s=settings;this.voices=new Map();this.lastLine=new Map();this.lastSample={};this.sub='';this.ends=0;this.face={level:0,tone:new Float32Array(5)}}
 prepare(){
  if(!this.ctx){
   this.ctx=new AudioContext({latencyHint:'interactive'})
   this.out=this.ctx.createGain();this.out.gain.value=.78;this.out.connect(this.ctx.destination)
   this.loadEffects()
  }
 }
 loadEffects(){
  if(this.bank||this.loadingFX)return
  this.loadingFX=fetch('/foley.ogg').then(r=>r.arrayBuffer()).then(b=>this.ctx.decodeAudioData(b))
   .then(bank=>{this.bank=bank}).catch(()=>{this.loadingFX=null})
 }
 open(){
  this.prepare();this.ctx.resume();this.loadEffects()
 }
 load(i){
  const id=cast[i].id
  if(!this.ctx||this.voices.has(id))return
  const clips={};this.voices.set(id,clips)
  fetch('/voice/'+id+'.json').then(r=>r.json()).then(async meta=>{
   // Bound simultaneous decodes on the headset, prioritising the opening line.
   const queue=Object.entries(meta).sort(([a],[b])=>Number(b==='start')-Number(a==='start'))
   const next=async()=>{
    while(queue.length){
     const [k,text]=queue.shift()
     try{
      const a=await fetch('/voice/'+id+'-'+k+'.ogg')
      if(!a.ok)continue
      const buf=await this.ctx.decodeAudioData(await a.arrayBuffer())
      clips[k]={text,buf,track:speechTrack(text,buf)}
     }catch{ /* One missing clip should not silence the rest of the cast. */ }
    }
   }
   await Promise.all([next(),next(),next()])
  }).catch(()=>this.voices.delete(id))
 }
 voice(key){
  const ctx=this.ctx,pool=this.voices.get(cast[this.s.player].id)
  if(!pool)return
  if(!ctx||!this.s.volume)return
  if(ctx.currentTime<this.ends+.19&&key!=='match'&&key!=='start')return
  const id=cast[this.s.player].id
  const category=k=>{
   if(k===(id==='claude'?'wow4':'wow2'))return 'blocked'
   if(id==='gemhwang'&&k==='breath2')return 'rescue'
   return k.replace(/\d+$/,'')
  }
  const candidates=tag=>Object.keys(pool).filter(k=>category(k)===tag)
  let tag=key,options=candidates(tag)
  if(!options.length){
   tag=({smash:'effort',wow:'lose',rally:'effort',win:'effort',fooled:'short',read:'short',exhale:'breath',rescue:'exhale',blocked:'wow'})[key]
   options=candidates(tag)
  }
  if(!options.length)return
  const group=id+'/'+tag,prev=this.lastLine.get(group)
  if(options.length>1)options=options.filter(k=>k!==prev?.k)
  else if(prev?.k===options[0]&&ctx.currentTime-prev.time<7&&key!=='match'&&key!=='start')return
  const k=options[Math.floor(Math.random()*options.length)],clip=pool[k]
  this.lastLine.set(group,{k,time:ctx.currentTime})
  this.muteVoice()
  const source=ctx.createBufferSource(),gain=ctx.createGain()
  this.source=source;source.buffer=clip.buf;gain.gain.value=this.s.volume*(key==='exhale'?.008:.011)
  source.connect(gain).connect(this.out)
  this.track=clip.track;this.starts=ctx.currentTime
  source.start(this.starts);this.ends=this.starts+clip.buf.duration
  this.sub=clip.text
 }
 muteVoice(){
  this.source?.stop();this.source=null;this.sub='';this.ends=-1
 }
 mouth(){
  if(!this.ctx||this.ctx.currentTime>=this.ends){this.sub='';return 0}
  return readSpeech(this.track,this.ctx.currentTime-this.starts+.028,this.face)
 }
 sound(key,d,when=0){
  const c=this.ctx,fx=(this.s.effects??85)/100
  if(!c||!fx)return
  const t=c.currentTime+when
  const pan=c.createStereoPanner()
  pan.pan.value=clamp((d?.p?.x??0)*(d?.p?.z>0?.89:.56),-.9,.9)
  pan.connect(this.out)
  const sample=(family,level,pitch=1,delay=0)=>{
   if(!this.bank||level<=.001)return
   const choices=slices[family]
   let i=Math.floor(Math.random()*choices.length)
   if(i===this.lastSample[family])i=(i+1)%choices.length
   this.lastSample[family]=i
   const [offset,len]=choices[i],src=c.createBufferSource(),gain=c.createGain()
   src.buffer=this.bank
   src.playbackRate.value=pitch*(.982+Math.random()*.036)
   gain.gain.value=level*fx
   src.connect(gain).connect(pan)
   src.start(t+delay,offset,len)
  }
  if(key==='hit'){
   const {kind,grip,brush,strength,pitch,gain}=d.profile
   const v=gain*(d.side?.60:1),snap=d.rubber===3||d.rubber===4
   const body=kind==='edge'?'wood':kind==='smash'||snap?'snap':'rubber'
   sample(body,.87*v,pitch)
   if(kind==='edge'||kind==='outside'){
    sample('tick',v*(kind==='edge'?.62:.38),pitch*1.17,.001)
    sample('rubber',v*.24,pitch*.74,.013)
   }else if(kind==='smash'){
    sample('rubber',v*.63,pitch*.87,.001)
    sample('tick',v*.39,pitch,.003)
   }else if(kind==='drive'||kind==='cut'){
    sample('mesh',v*(.16+.48*brush)*grip,kind==='drive'?1.41:1.12,.002)
    sample('tick',v*.21*grip,pitch*.9)
   }else{
    sample('tick',v*(kind==='serve'?.19:kind==='block'?.38:.25)*(.65+strength*.52),pitch)
   }
   return
  }
  if(key==='table'){
   const speed=clamp(d.speed/4,0,1),v=(.26+.39*speed)*(d.p.z<0?.76:1)
   sample('bounce',v,.94+.13*speed)
   sample(d.edge?'tick':'wood',v*(d.edge?.7:.34),d.edge?1.17:.85)
   if(d.spin>160)sample('mesh',v*clamp(d.spin*.00065,0,.33),1.58)
   return
  }
  if(key==='net'){
   const v=.32+clamp(d.speed/25,0,.42)
   sample('mesh',v,d.tape?1.52:1.02)
   if(d.tape)sample('tick',v*.57,1.12)
   return
  }
  if(key==='floor'){sample('wood',.19+clamp(d.speed*.05,0,.24),.76);return}
  if(key==='swing'){sample('air',clamp(d.speed*.04,.08,.32),clamp(.86+d.speed*.057,.9,1.55));return}
  if(key==='toss'){sample('mesh',d.side?.11:.18,1.38);return}
  const note=(pitch,level,len,when=0)=>{
   const a=t+when,vol=c.createGain()
   const o=c.createOscillator()
   level*=fx
    o.frequency.setValueAtTime(pitch*1.14,a);o.frequency.exponentialRampToValueAtTime(pitch,a+.014)
    o.connect(vol)
   vol.gain.setValueAtTime(.0001,a);vol.gain.exponentialRampToValueAtTime(level,a+.0015);vol.gain.exponentialRampToValueAtTime(.0001,a+len)
   vol.connect(pan);o.start(a);o.stop(a+len+.003)
  }
  if(key==='point'){note(d===0?784:330,.13,.17);note(d===0?1175:247,.13,.27,.103)}
  else if(key==='bonus'){note(d.bull?1568:1047,.075,.17,.05);if(d.bull)note(2093,.095,.24,.12)}
   else if(key==='tick')note(867,.12,.07)
 }
}
