import {readFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
const path='/'+randomUUID(),origin='http://127.0.0.1:5237'
const encoder=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','-','-pix_fmt','yuv420p','-crf','18','-preset','veryfast','-movflags','+faststart','qa/v4/'+process.argv[2]+'-motion.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
let count=0
const server=createServer((req,res)=>{
 if(req.headers.origin!==origin||req.url!==path){res.writeHead(400).end();return}
 if(req.method==='OPTIONS'){
  res.writeHead(204,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'300'}).end();return
 }
 if(req.method!=='POST'||req.headers['content-type']!=='image/jpeg'||count>=243){res.writeHead(400).end();return}
 res.setHeader('Access-Control-Allow-Origin',origin)
 req.pipe(encoder.stdin,{end:false})
 req.on('end',()=>{count++;res.writeHead(200).end()})
})
server.listen(0,'127.0.0.1');await once(server,'listening')
const recorder=spawn(process.execPath,[JSON.parse(readFileSync('art-source/tools.local.json','utf8')).capture,'--url',origin,'--out','qa/v4/last.png','--width','1280','--height','720','--settle','1600','--step',"import('/tools/backhand.js').then(m=>m.display('video','http://127.0.0.1:"+server.address().port+path+"'))"],{stdio:'inherit',windowsHide:true})
const [code]=await once(recorder,'exit')
server.close();encoder.stdin.end()
const [result]=await once(encoder,'exit')
console.log(count,'recorded frames')
if(code||result||count!==243)process.exitCode=1
