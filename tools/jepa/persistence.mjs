import {chromium} from 'playwright'
import fs from 'node:fs'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try{
 const page=await browser.newPage()
 await page.goto('http://127.0.0.1:5237/src/foley.json')
 const rows=await page.evaluate(async()=>(await import('/tools/jepa/long-run.mjs')).trial())
 fs.writeFileSync('qa/v5/persistence.json',JSON.stringify(rows))
 console.log(rows.length,rows.filter(r=>r.early===null).length,rows.filter(r=>!r.landing||r.landing<0).length)
 await page.context().close()
}finally{await browser.close()}
