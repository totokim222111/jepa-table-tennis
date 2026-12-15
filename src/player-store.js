// Browser-local profiles. Names and camera/controller streams never enter this store.
// Keep the model version in the data, so embeddings cannot cross incompatible encoders.
const DB='jepa-player-v1',version='stroke-32-a'
const valid=s=>Number.isInteger(s)&&s>=1&&s<=3
export class PlayerStore{
 constructor(memory){
  this.memory=memory
  this.slot=0;this.bias=new Map()
 }
 open(){
  if(!this.db)this.db=new Promise((resolve,reject)=>{
   const r=indexedDB.open(DB,1)
   r.onupgradeneeded=()=>r.result.createObjectStore('players')
   r.onsuccess=()=>resolve(r.result)
   r.onerror=()=>reject(r.error)
   r.onblocked=()=>reject(new Error('busy'))
  })
  return this.db
 }
 async access(slot,action,value){
  if(!valid(slot))throw new Error('profile')
  const db=await this.open()
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('players',action==='get'?'readonly':'readwrite')
   const store=tx.objectStore('players')
   const req=action==='put'?store.put(value,slot):store[action](slot)
   tx.oncomplete=()=>resolve(req.result)
   tx.onabort=()=>reject(tx.error)
  })
 }
 async read(slot){
  const value=await this.access(slot,'get')
  return value?.version===version?value:{version,shots:[],stats:[]}
 }
 async select(slot){
  this.slot=valid(slot)?slot:0
  this.memory.reset();this.bias.clear()
  if(this.slot){
   const record=await this.read(this.slot)
   this.memory.shots=record.shots.slice(-16)
   this.bias=new Map(record.stats)
  }
 }
 observe(key,residual){
  if(!Number.isFinite(residual)||!Number.isInteger(key))return
  const old=this.bias.get(key)??{n:0,bias:0}
  this.bias.set(key,{n:Math.min(24,old.n+1),bias:old.bias*.84+Math.max(-.32,Math.min(.32,residual))*.16})
 }
 async save(){
  if(!this.slot)return
  // Strip timestamps. Only 32 numbers per prefix and the observed outcomes
  // survive a reload. No settings or user identifiers go into exported data.
  const shots=this.memory.shots.map(({profile,x,depth,eta,samples})=>({
   profile,x,depth,eta,samples:samples.map(({v})=>({v}))
  }))
  await this.access(this.slot,'put',{version,shots,stats:Array.from(this.bias)})
 }
 async eraseAll(){
  const db=await this.open()
  await new Promise((resolve,reject)=>{
   const tx=db.transaction('players','readwrite')
   tx.objectStore('players').clear()
   tx.oncomplete=resolve
   tx.onabort=()=>reject(tx.error)
  })
  this.slot=0;this.memory?.reset();this.bias.clear()
 }
 async remove(slot){
  await this.access(slot,'delete')
  if(slot===this.slot){this.memory.reset();this.bias.clear()}
 }
}
