// Korean medial vowels mapped to the five mouth poses in the source rigs.
// Align syllables by cumulative voiced time. Pauses do not consume vowels.
// This is an approximation, not a phoneme recognizer.
const vowel=[0,3,0,3,0,3,0,3,4,0,3,3,4,2,4,3,1,2,2,1,1]
export function speechTrack(text,buffer){
 const syllables=[]
 for(const token of text){
  const c=token.charCodeAt(0)-0xac00
  if(c>=0&&c<11172)syllables.push(vowel[Math.floor(c/28)%21])
 }
 if(!syllables.length)syllables.push(0)
 const sample=buffer.getChannelData(0),stride=Math.round(buffer.sampleRate*.01)
 const frameCount=Math.max(1,Math.ceil(sample.length/stride))
 const weights=new Float32Array(frameCount),progress=new Float32Array(frameCount)
 let peak=.004,total=0
 for(let i=0;i<frameCount;i++){
  let sum=0
  const end=Math.min((i+1)*stride,sample.length)
  for(let j=i*stride;j<end;j+=3)sum+=sample[j]*sample[j]
  weights[i]=Math.sqrt(3*sum/stride)
  peak=Math.max(peak,weights[i])
 }
 for(let i=0;i<frameCount;i++){
  const e=Math.max(0,weights[i]/peak-.042)
  weights[i]=Math.min(.66,Math.sqrt(e)*.84)
  const active=Math.min(1,e*9)
  progress[i]=total+.5*active;total+=active
 }
 for(let i=0;i<frameCount;i++)progress[i]=Math.max(0,Math.min(syllables.length-1,progress[i]*syllables.length/Math.max(1,total)-.5))
 return {syllables,weights,progress,fps:buffer.sampleRate/stride}
}
export function readSpeech(track,t,out){
 const f=Math.max(0,Math.floor(t*track.fps))
 out.tone.fill(0)
 out.level=track.weights[f]??0
 if(out.level){
  const x=track.progress[f],i=Math.floor(x),frac=x-i
  out.tone[track.syllables[i]]=1-frac
  if(frac)out.tone[track.syllables[i+1]]+=frac
 }
 return out
}
