'use strict';
const $=id=>document.getElementById(id),qa=(sel,root=document)=>[...root.querySelectorAll(sel)],esc=str=>String(str).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const ico=(key)=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">'+({
  start:'<path d="M5 3l15 9-15 9Z"/>',pause:'<path d="M7 5v14M17 5v14"/>',
  full:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  restore:'<path d="M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5"/>',
  reset:'<path d="M3 5v6h6"/><path d="M3.5 11a8.5 8.5 0 1 1 2 7"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.6"/>',
  close:'<path d="m5 5 14 14M5 19 19 5"/>',
  go:'<path d="M3 12h17m-7-7 7 7-7 7"/>',next:'<path d="m9 5 7 7-7 7"/>',prev:'<path d="m15 5-7 7 7 7"/>',
  eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M4 16H3V3h12v2"/>',
  search:'<circle cx="10" cy="10" r="7"/><path d="m16 16 6 6"/>',
  bars:'<path d="M4 21V4M4 20h17M9 17v-6m5 6V6m5 11v-4"/>',
  check:'<path d="m4 13 5 5L20 7"/>'
})[key]+'</svg>';
const ext=(url,name)=>'<a rel="noreferrer noopener" target="_blank" href="'+esc(url)+'">'+esc(name)+' ↗</a>';
function op(id,label,icon){return '<button class="op" title="'+esc(label)+'" aria-label="'+esc(label)+'" id="'+id+'">'+ico(icon)+'</button>'}
function dialog(title,body){
 dismissPicker()
 $('dtitle').textContent=title;$('dbody').innerHTML=body;if(!$('panel').open)$('panel').showModal();$('panel').scrollTop=0;$('closePanel').focus({preventScroll:true})
}
function closeDialog(){if($('panel').open)$('panel').close()}
let toTimer
function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toTimer);toTimer=setTimeout(()=>$('toast').hidden=true,3600)}
function download(text,name,type='text/plain;charset=utf-8'){let u=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1500)}
function txttable(head,rows){return '<table><thead><tr>'+head.map(s=>'<th scope="col">'+s+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>'}
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length,sd=xs=>{if(xs.length<2)return 0;let m=mean(xs);return Math.sqrt(xs.reduce((a,b)=>a+(b-m)**2,0)/(xs.length-1))},sum=xs=>xs.reduce((a,b)=>a+b,0);
const fmt=(v,n=2)=>v.toFixed(n),pct=(v,n=1)=>(v*100).toFixed(n)+'%';
function verify(v,message){if(!v){throw new Error(message)}}
function showFail(err){document.body.innerHTML='<main><h1>载入失败</h1><div>'+esc(err.message)+'</div></main>'}

/* Local, CPU-only all-MiniLM-L6-v2. Python reference vectors remain separate. */
function unpack64(raw){
 const bytes=new Uint8Array(raw.length/4*3-(raw.endsWith('==')?2:raw.endsWith('=')?1:0));
 let pos=0
 for(let i=0;i<raw.length;i+=2097152){
   let sub=atob(raw.slice(i,i+2097152))
   for(let j=0;j<sub.length;j++)bytes[pos++]=sub.charCodeAt(j)
 }
 return bytes
}
const asFloats=raw=>new Float32Array(unpack64(raw).buffer);
const wordsMap=new Map(JSON.parse($('vocabulary').textContent).map((t,i)=>[t,i]));
function tokenize(text,checkLength=false){
 const ids=[101]
 const newWord=w=>{
  if(!w)return
  let pieces=[],at=0,letters=[...w]
  if(letters.length>100){ids.push(100);return}
  while(at<letters.length){
   let end=letters.length,key
   for(;end>at;end--){
    key=(at?'##':'')+letters.slice(at,end).join('')
    if(wordsMap.has(key))break
   }
   if(end===at){ids.push(100);return}
   pieces.push(wordsMap.get(key))
   at=end
  }
  ids.push(...pieces)
 }
 for(let part of text.split(/(\[MASK\]|\[CLS\]|\[PAD\]|\[UNK\]|\[SEP\])/g)){
  if(!part)continue
  if(/^\[(MASK|CLS|PAD|UNK|SEP)\]$/.test(part)){ids.push(wordsMap.get(part));continue}
  part=part.replace(/[\t\n\r\p{Zs}]/gu,' ').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Cs}\uFFFD]/gu,'')
   .replace(/([\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u{20000}-\u{2a6df}\u{2a700}-\u{2b73f}\u{2b740}-\u{2b81f}\u{2b820}-\u{2ceaf}\u{2f800}-\u{2fa1f}])/gu,' $1 ')
   .normalize('NFD').replace(/\p{Mn}/gu,'').toLowerCase()
   .replace(/([\x21-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e\p{P}])/gu,' $1 ')
  for(let w of part.split(/\s+/u))newWord(w)
 }
 if(checkLength&&ids.length>255)throw Error('输入超过模型的 254 个正文词元。')
 return ids.slice(0,255).concat(102)
}
function rankVec(q){
 verify(q.length===384&&matrix.length===300*384,'向量尺寸不匹配。')
 const ranked=[]
 for(let i=0;i<300;i++){
  let v=0
  for(let k=0;k<384;k++)v+=q[k]*matrix[i*384+k]
  ranked.push([i,v])
 }
 return ranked.sort((x,y)=>y[1]-x[1]||x[0]-y[0]).slice(0,5)
}
/* Read the unmodified model from same-origin files on demand. */
const modelInfo={"sizes":[90405214,10551547],"hashes":["6fd5d72fe4589f189f8ebc006442dbb529bb7ce38f8082112682524616046452","6783fcd6647ce1b426a527c31412a9c40894552faa609e9c931b3239a3438071"],"files":[{"path":"assets/minilm-00-dd14f772ccbe93.bin","group":0,"offset":0,"bytes":8388608,"sha256":"dd14f772ccbe93ceb0e1ddfb0249bf7e353a943001c892571aca111066a9a3c3"},{"path":"assets/minilm-01-7c730e30678464.bin","group":0,"offset":8388608,"bytes":8388608,"sha256":"7c730e306784645c312e42ec00398561117887cc0270808d2d119e146e0fd361"},{"path":"assets/minilm-02-f3eede88dc6891.bin","group":0,"offset":16777216,"bytes":8388608,"sha256":"f3eede88dc6891ce00e4594d938c45b6f86038fcfc8e6e262eae2a176ab16529"},{"path":"assets/minilm-03-e6c53eb8170344.bin","group":0,"offset":25165824,"bytes":8388608,"sha256":"e6c53eb817034408793a8dd87fba2db0dae58283c3bfa0e34994108e821096b6"},{"path":"assets/minilm-04-9c7ebaaf1a7e61.bin","group":0,"offset":33554432,"bytes":8388608,"sha256":"9c7ebaaf1a7e61ae26a1fee9bbda9ec2b902d0a2d2bc94bcf2e72f1c222097ab"},{"path":"assets/minilm-05-4decd53b287430.bin","group":0,"offset":41943040,"bytes":8388608,"sha256":"4decd53b28743040893b96f92ac08bb6dbbd77395c1425a03712a6a85d8ac967"},{"path":"assets/minilm-06-cc407d7f2b222e.bin","group":0,"offset":50331648,"bytes":8388608,"sha256":"cc407d7f2b222efb6723c1cbfb51c6d236238d904f6209587f7231ffc85ce6d5"},{"path":"assets/minilm-07-45c2278ac8a4ba.bin","group":0,"offset":58720256,"bytes":8388608,"sha256":"45c2278ac8a4ba9c7c9b1b610746ecbfa4aaafe678c84694e184b4e3b4b22bb1"},{"path":"assets/minilm-08-ebd28754c4bbba.bin","group":0,"offset":67108864,"bytes":8388608,"sha256":"ebd28754c4bbba26ffc2bca5dfec99d8c86f1d81d6c04e3d897c2392585c5541"},{"path":"assets/minilm-09-5ffccb0bfc5514.bin","group":0,"offset":75497472,"bytes":8388608,"sha256":"5ffccb0bfc5514089e7852a488ebb9ff133ea3a4d13983206d8e9af7e909582a"},{"path":"assets/minilm-10-5db71c361814e6.bin","group":0,"offset":83886080,"bytes":6519134,"sha256":"5db71c361814e62458b29b1c7a42fe8896d90a107ef5d025625a358b0c58ea92"},{"path":"assets/wasm-00-ee57bcbfbf0508.bin","group":1,"offset":0,"bytes":8388608,"sha256":"ee57bcbfbf050834684ab111736c8d816054a76bc7717ec30f0068a1c4ae99a4"},{"path":"assets/wasm-01-1676f106ae646e.bin","group":1,"offset":8388608,"bytes":2162939,"sha256":"1676f106ae646ecc0d5430ac4326d7ff3101b8535f01a2e207cc31cd744c9647"}],"runtime":{"path":"assets/ort-88490a46ffcbdb.js","sri":"sha384-iIUcLMyKywiZsreSNWd+Fn3vv/J8zYc8u1+XMuFJ0TexsNqNbx+4jvzWrFpQnqiR"}}
let initSession,wasmURL,activeModelRequest
function loadingStatus(label){
 if(auditRunning && $('auditStatus')) $('auditStatus').textContent=label
 else if(loading && $('formHint')) $('formHint').textContent=label
}
function stopModelTransfer(){
 if(activeModelRequest)activeModelRequest.abort()
}
async function sha256Hex(bytes){
 const result=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
 return Array.from(result,x=>x.toString(16).padStart(2,'0')).join('')
}
async function readModelFile(info,signal){
 const path=new URL(info.path,document.baseURI)
 if(path.origin!==location.origin)throw Error('资源地址异常')
 for(let n=0;n<2;n++){
  try{
   const response=await fetch(path,{method:'GET',mode:'same-origin',credentials:'omit',cache:n?'reload':'force-cache',redirect:'error',signal})
   if(!response.ok)throw Error('资源载入失败')
   const chunk=new Uint8Array(await response.arrayBuffer())
   if(chunk.byteLength!==info.bytes||await sha256Hex(chunk)!==info.sha256)throw Error('模型校验失败')
   return chunk
  }catch(e){
   if(signal.aborted)throw Error('已取消')
   if(n)throw Error('模型下载失败')
  }
 }
}
async function loadAssets(controller){
 const files=modelInfo.files,output=modelInfo.sizes.map(n=>new Uint8Array(n))
 let index=0,bytes=0
 const total=modelInfo.sizes[0]+modelInfo.sizes[1]
 loadingStatus('MiniLM 0%')
 async function next(){
  while(index<files.length){
   const f=files[index++]
   const block=await readModelFile(f,controller.signal)
   output[f.group].set(block,f.offset)
   bytes+=block.byteLength
   loadingStatus('MiniLM '+Math.round(100*bytes/total)+'%')
  }
 }
 try{
  await Promise.all(Array.from({length:4},()=>next()))
  for(let k=0;k<output.length;k++){
   if(await sha256Hex(output[k])!==modelInfo.hashes[k])throw Error('模型校验失败')
  }
  return output
 }catch(e){controller.abort();throw e}
}
let ortReady
function loadRuntime(){
 if(globalThis.ort)return Promise.resolve()
 if(!ortReady)ortReady=new Promise((resolve,reject)=>{
  const s=document.createElement('script')
  s.src=modelInfo.runtime.path
  s.integrity=modelInfo.runtime.sri
  s.crossOrigin='anonymous'
  s.onload=()=>resolve()
  s.onerror=()=>{s.remove();ortReady=null;reject(Error('运行库载入失败'))}
  document.head.appendChild(s)
 })
 return ortReady
}
async function startLocal(){
 if(!initSession){
  const controller=new AbortController()
  activeModelRequest=controller
  initSession=(async()=>{
   if(!window.crypto?.subtle || typeof WebAssembly!=='object')throw Error('当前浏览器不支持本机推理')
   const [[weights,wasm]]=await Promise.all([loadAssets(controller),loadRuntime()])
   if(controller.signal.aborted)throw Error('已取消')
   loadingStatus('MiniLM 载入中')
   ort.env.wasm.numThreads=1;ort.env.wasm.simd=true;ort.env.wasm.proxy=false
   wasmURL=URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}))
   ort.env.wasm.wasmPaths={'ort-wasm-simd.wasm':wasmURL,'ort-wasm.wasm':wasmURL}
   const session=await ort.InferenceSession.create(weights,{executionProviders:['wasm'],graphOptimizationLevel:'all',logSeverityLevel:3})
   return session
  })()
  initSession.then(()=>{activeModelRequest=null},()=>{
   controller.abort();initSession=null;activeModelRequest=null
   if(wasmURL){URL.revokeObjectURL(wasmURL);wasmURL=null}
  })
 }
 return initSession
}

async function embed(s,t){
 const tokens=tokenize(s+' '+t,false), n=tokens.length
 const sess=await startLocal(),inputs={}
 for(let name of sess.inputNames){
   verify(['input_ids','attention_mask','token_type_ids'].includes(name),'ONNX 输入名未识别。')
   const a=new BigInt64Array(n)
   if(name==='input_ids')for(let i=0;i<n;i++)a[i]=BigInt(tokens[i])
   else if(name==='attention_mask')a.fill(1n)
   inputs[name]=new ort.Tensor('int64',a,[1,n])
 }
 const out=await sess.run(inputs),hidden=out[sess.outputNames[0]]
 verify(hidden.dims[0]===1&&hidden.dims[1]===n&&hidden.dims[2]===384,'返回的隐藏层尺寸不匹配。')
 const v=new Float64Array(384),a=hidden.data
 let norm2=0
 for(let j=0;j<384;j++){
   for(let i=0;i<n;i++)v[j]+=a[i*384+j]
   v[j]/=n;norm2+=v[j]*v[j]
 }
 verify(norm2>0&&Number.isFinite(norm2),'向量无效。')
 const mag=Math.sqrt(norm2)
 return Float32Array.from(v,x=>x/mag)
}
function sortedIDs(r){return r.map(pair=>pair[0]).sort((a,b)=>a-b)}
function buildPrompt(q){
 let pieces=sortedIDs(q.ranked).map((id,i)=>{
  let [s,t,rr]=study.items[id]
  return 'Situation: '+s+'\nDistorted Thought: '+t+'\nRational Response: '+rr[q.selected[i]]+'\n\n'
 })
 return pieces.join('')+'\n\nSituation: '+q.s.trim()+'\nDistorted Thought: '+q.t.trim()+'\nRational Response:'
}
function compareRank(r,ref){
 const inOrder=ref.ids.every((v,i)=>v===r[i][0])
 const error=inOrder?Math.max(...ref.scores.map((v,i)=>Math.abs(v-r[i][1]))):Infinity
 return {inOrder,error}
}
function referenceCase(index){
 let ref=study.queries[index],ranked=rankVec(asFloats(ref.vec)),res=compareRank(ranked,ref)
 verify(res.inOrder&&res.error<1e-5,'第 '+(index+1)+' 组预存向量与 Python 检索排序不同。')
 let q={index,ranked,s:ref.s,t:ref.t,selected:ref.selected,live:false,error:res.error}
 verify(buildPrompt(q)===ref.prompt,'第 '+(index+1)+' 组提示词核对失败。')
 return q
}
async function computeLocal(s,t){
 const i=study.queries.findIndex(q=>q.s===s&&q.t===t)
 const ranked=rankVec(await embed(s,t))
 const selected=study.queries[Math.max(i,0)].selected
 const result={index:i,s,t,selected,ranked,live:true}
 if(i>=0){
  const ref=study.queries[i],r=compareRank(ranked,ref)
  verify(r.inOrder&&r.error<1e-5,'本机编码结果与 Python 的前五项有差异。')
  result.error=r.error
  verify(buildPrompt(result)===ref.prompt,'本机提示词与 Python 结果不符。')
 }
 return result
}

const art={
 logo:'<path fill="currentColor" stroke="none" d="M2 6.2 11.9.8 22 6.2l-10.1 5.6L2 6.2Zm0 3 9.9 5.6L22 9.2v4.7L11.9 19.4 2 13.9Z"/><path d="M2.2 17.3 12 22.8l9.8-5.5" stroke-width="2.2"/>',
 generate:'<path d="M20.7 11.2a8.8 8.8 0 0 1-9 8.6c-1.8 0-3-.4-4.1-.9L3 20.6l1.5-4.4a8.8 8.8 0 1 1 16.2-5Z"/><path d="M8 10h8M8 13.8h5"/>',
 prompt:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m7 8 3 3-3 3m6 1h4"/>',
 audit:'<path d="M9 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-4"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="m8 14 3 3 5-6"/>',
 sidebar:'<rect x="2.8" y="4" width="18.4" height="16" rx="2.7"/><path d="M9.3 4v16"/>',
 book:'<path d="M12 6c-3-2.2-6.6-2.3-10-1v14c3.4-1.3 7-1.2 10 1 3-2.2 6.6-2.3 10-1V5c-3.4-1.3-7-1.2-10 1Zm0 0v14"/>',
 paper:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 12h8M8 16h5"/>',
 edit:'<path d="m14 5 5 5M4 15 16.5 2.5a2.1 2.1 0 0 1 3 0l2 2a2.1 2.1 0 0 1 0 3L9 20l-6 1ZM14 20h7"/>',
 newCase:'<path d="M11 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6m-10 2 1-4 8-8 3 3-8 8-4 1Z"/>',
 params:'<path d="M4 7h5m4 0h7M4 17h8m4 0h4"/><circle cx="11" cy="7" r="2.2"/><circle cx="14" cy="17" r="2.2"/>',
 moon:'<path d="M20.8 14.1A9 9 0 0 1 9.9 3.2a9 9 0 1 0 10.9 10.9Z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 arrow:'<path d="M12 20V4m-7 7 7-7 7 7" stroke-width="2.1"/>',
 unfold:'<path d="m6 9 6 6 6-6"/>',
 aside:'<path d="M5 19A3.5 3.5 0 0 1 8.5 15h7A3.5 3.5 0 0 1 19 19v1H5Z"/><circle cx="12" cy="7.5" r="4"/>',
 open:'<path d="M6 18 18 6M7 6h11v11"/>',
 dots:'<circle cx="5" cy="12" r=".95" fill="currentColor"/><circle cx="12" cy="12" r=".95" fill="currentColor"/><circle cx="19" cy="12" r=".95" fill="currentColor"/>'
}
const glyph=k=>art[k]?'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">'+art[k]+'</svg>':ico(k)
const iconButton=(id,label,symbol,style='op')=>'<button type="button" class="'+style+'" title="'+esc(label)+'" aria-label="'+esc(label)+'" id="'+id+'">'+glyph(symbol)+'</button>'
function toolbar(markup){$('moduleActions').innerHTML=markup}
const narrow=matchMedia('(max-width:900px)')
function setup(name,nav){
 const rows=(a,z)=>caseNames.slice(a,z).map((label,i)=>'<button class="side-case" data-pick="'+(i+a)+'">'+glyph(a?'generate':'paper')+'<span>'+esc(label)+'</span></button>').join('')
 const modes=nav.map(([id,label])=>'<button class="rail-button" data-label="'+label+'" id="'+id+'" aria-label="'+label+'">'+glyph(id)+'</button>').join('')
 document.body.insertAdjacentHTML('afterbegin',
 '<div id="shade" hidden></div><nav id="rail" class="rail" aria-label="工作区">'+modes+'<div class="rail-end">'+iconButton('theme','深色模式','moon','rail-button')+iconButton('reset','重置','reset','rail-button')+'</div></nav>'+
 '<aside class="sidebar" id="sidebar" aria-label="案例"><div class="side-top"><div class="brand">'+glyph('logo')+esc(name)+'</div>'+iconButton('hideSide','收起侧栏','sidebar')+'</div>'+
 '<button class="nav-action" id="newInput">'+glyph('newCase')+'自拟案例</button>'+
 '<div class="sidebar-scroll"><div class="collection-head">课堂案例</div>'+rows(5,8)+'<div class="collection-head">作者样例</div>'+rows(0,5)+'</div>'+
 '<div class="side-end"><button id="guide" aria-label="来源与许可"><span class="avatar">'+glyph('book')+'</span><span>Sharma et al.<small>ACL 2023</small></span>'+glyph('dots')+'</button></div></aside>'+
 '<main><header class="worktop">'+iconButton('showSide','展开侧栏','sidebar')+'<h1 id="sectionLabel"></h1><span class="crumb">'+glyph('next')+'</span><span id="crumbCase"></span><div class="spacer"></div><div id="moduleActions"></div>'+iconButton('fullscreen','全屏','full')+'</header><div class="wrap" id="stage"></div></main>'+
 '<dialog id="panel" aria-labelledby="dtitle"><div class="dhead"><h2 id="dtitle"></h2>'+iconButton('closePanel','关闭','close')+'</div><div id="dbody" class="dbody"></div></dialog><div id="toast" role="status" hidden></div>')
 for(const b of qa('[data-pick]'))b.onclick=()=>{if(!loading&&!auditRunning)loadExample(+b.dataset.pick,view==='audit'?'search':view)}
 $('newInput').onclick=()=>{
  if(loading||auditRunning)return
  draft={s:'',t:''}; dirty=true;show('search');$('situation').focus()
 }
 $('hideSide').onclick=$('shade').onclick=()=>sideOpen(false)
 $('showSide').onclick=()=>sideOpen(true)
 $('theme').onclick=()=>{
  const dark=document.documentElement.dataset.theme!=='dark'
  document.documentElement.dataset.theme=dark?'dark':'light'
  $('theme').innerHTML=glyph(dark?'sun':'moon')
  $('theme').title=dark?'浅色模式':'深色模式'
  $('theme').setAttribute('aria-label',$('theme').title)
 }
 $('closePanel').onclick=closeDialog
 $('panel').addEventListener('click',e=>{
  const r=$('panel').getBoundingClientRect()
  if(e.target===$('panel')&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))closeDialog()
 })
 $('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('F11')}}
 document.addEventListener('fullscreenchange',()=>{const b=$('fullscreen');b.innerHTML=ico(document.fullscreenElement?'restore':'full');b.title=document.fullscreenElement?'退出全屏':'全屏';b.setAttribute('aria-label',b.title)})
 document.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||$('panel').open)return
  if(e.key==='Escape'&&narrow.matches&&document.body.classList.contains('sidebar-open')){sideOpen(false);$('showSide').focus();return}
  if(e.target.closest('input,.picker-trigger,textarea,[contenteditable]'))return
  if(e.key.toLowerCase()==='f')$('fullscreen').click()
 })
 narrow.onchange=()=>sideOpen(!narrow.matches)
 sideOpen(!narrow.matches)
}
function sideOpen(open){
 dismissPicker()
 document.body.classList.toggle('sidebar-collapsed',!narrow.matches&&!open)
 document.body.classList.toggle('sidebar-open',narrow.matches&&open)
 $('shade').hidden=!(narrow.matches&&open)
 $('sidebar').inert=!open
 $('rail').inert=narrow.matches&&!open
 document.querySelector('main').inert=narrow.matches&&open
 $('showSide').setAttribute('aria-expanded',String(open))
 if(open&&narrow.matches)$('hideSide').focus({preventScroll:true})
}
function active(id){
 $('moduleActions').replaceChildren()
 document.body.dataset.view=id
 for(const b of qa('.rail-button[data-label]'))b.setAttribute('aria-pressed',String(b.id===id))
 $('sectionLabel').textContent=$(id).dataset.label
 if(narrow.matches)sideOpen(false)
}
function syncSidebar(){
 for(let b of qa('[data-pick]'))b.setAttribute('aria-current',String(!dirty&&view!=='audit'&&+b.dataset.pick===chosen.index))
 $('newInput').setAttribute('aria-current',String(view!=='audit'&&(dirty||chosen.index===-1)))
 $('crumbCase').textContent=dirty||chosen.index<0?'自拟案例':caseNames[chosen.index]
}

/* Shared select-only comboboxes. The popup lives outside the scrolling content pane. */
const pickerNames={genCase:'切换案例',casePick:'切换情境',genModel:'选择模型'}
function pickerLabel(id,value){
 return id==='genModel'?apiModels[value]:value<0?'自拟案例':caseNames[value]
}
function pickerButton(id,value){
 const variant=id==='genCase'?'case-select':id==='casePick'?'input-picker':'model-picker'
 return '<button id="'+id+'" type="button" role="combobox" class="picker-trigger '+variant+'" aria-label="'+pickerNames[id]+'" aria-haspopup="listbox" aria-expanded="false" value="'+value+'"><span class="picker-value">'+esc(pickerLabel(id,value))+'</span>'+glyph('unfold')+'</button>'
}
function setPickerValue(control,value){
 control.value=String(value)
 control.querySelector('.picker-value').textContent=pickerLabel(control.id,value)
}
function pickerGroups(control){
 if(control.id==='genModel')return [['',apiModels.map((_,i)=>i)]]
 const groups=[['课堂案例',[5,6,7]],['作者样例',[0,1,2,3,4]]]
 if(+control.value<0)groups.unshift(['',[-1]])
 return groups
}
let activePicker=null
function dismissPicker(restore=false){
 const p=activePicker
 if(!p)return
 activePicker=null
 p.control.setAttribute('aria-expanded','false')
 p.control.removeAttribute('aria-activedescendant')
 p.control.removeAttribute('aria-controls')
 p.menu.remove()
 if(restore&&p.control.isConnected)p.control.focus({preventScroll:true})
}
function markChoice(p,i,scroll){
 p.index=i
 const current=p.options[i]
 p.options.forEach((opt,k)=>opt.classList.toggle('highlight',i===k))
 p.control.setAttribute('aria-activedescendant',current.id)
 if(scroll){
  const box=current.getBoundingClientRect(),frame=p.menu.getBoundingClientRect()
  if(box.top<frame.top+6)p.menu.scrollTop+=box.top-frame.top-6
  if(box.bottom>frame.bottom-6)p.menu.scrollTop+=box.bottom-frame.bottom+6
  if(i===0)p.menu.scrollTop=0
 }
}
function placePicker(){
 const p=activePicker
 if(!p)return
 const {menu,control}=p
 if(!control.isConnected||control.disabled||!control.getClientRects().length){dismissPicker();return}
 const rect=control.getBoundingClientRect(),vv=window.visualViewport
 const inset=8,gap=5,x0=(vv?.offsetLeft||0)+inset,y0=(vv?.offsetTop||0)+inset
 const x1=x0+(vv?.width||innerWidth)-2*inset,y1=y0+(vv?.height||innerHeight)-2*inset
 if(rect.bottom<y0||rect.top>y1){dismissPicker();return}
 const desired=control.id==='genModel'?208:232
 const width=Math.min(x1-x0,Math.max(desired,rect.width))
 const left=control.id==='genCase'?rect.right-width:rect.left
 menu.style.width=Math.round(width)+'px'
 menu.style.left=Math.round(Math.max(x0,Math.min(x1-width,left)))+'px'
 const below=y1-rect.bottom-gap,above=rect.top-y0-gap
 const ideal=Math.min(menu.scrollHeight+2,Math.max(184,(y1-y0)*.70),460)
 const up=control.id==='genModel'?(above>=ideal||above>below):(below<ideal&&above>below)
 menu.dataset.side=up?'above':'below'
 menu.style.maxHeight=Math.floor(Math.min(ideal,Math.max(above,below,48),Math.max(48,up?above:below)))+'px'
 const h=menu.offsetHeight
 menu.style.top=Math.round(Math.max(y0,Math.min(y1-h,up?rect.top-h-gap:rect.bottom+gap)))+'px'
 markChoice(p,p.index,true)
}
function chooseOption(p,option){
 if(!option||p!==activePicker)return
 const control=p.control,id=control.id,value=option.dataset.value
 dismissPicker()
 if(value!==control.value){
  setPickerValue(control,+value)
  control.dispatchEvent(new Event('change',{bubbles:true}))
 }
 $(id)?.focus({preventScroll:true})
}
function openPicker(control){
 dismissPicker()
 if(control.disabled||$('panel')?.open)return
 const menu=document.createElement('div')
 menu.id=control.id+'-choices'
 menu.className='choice-menu'
 menu.dataset.source=control.id
 menu.setAttribute('role','listbox')
 menu.setAttribute('aria-label',pickerNames[control.id])
 menu.innerHTML=pickerGroups(control).map(([label,values],g)=>{
  const section=label?'<div class="choice-group" role="group" aria-label="'+label+'"><div class="choice-heading" aria-hidden="true">'+label+'</div>':'<div class="choice-group" role="presentation">'
  return section+values.map((v,k)=>'<div class="choice-item" id="'+menu.id+'-'+g+'-'+k+'" role="option" data-value="'+v+'" aria-selected="'+(v===Number(control.value))+'"><span>'+esc(pickerLabel(control.id,v))+'</span>'+ico('check')+'</div>').join('')+'</div>'
 }).join('')
 const options=qa('[role=option]',menu)
 const p=activePicker={menu,control,options,index:Math.max(0,options.findIndex(opt=>opt.getAttribute('aria-selected')==='true')),prefix:'',lastKey:0}
 control.setAttribute('aria-controls',menu.id)
 control.setAttribute('aria-expanded','true')
 control.focus({preventScroll:true})
 document.body.appendChild(menu)
 placePicker()
 menu.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.target.closest('[role=option]'))e.preventDefault()})
 menu.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse')return
  const opt=e.target.closest('[role=option]')
  if(opt&&p.options[p.index]!==opt)markChoice(p,options.indexOf(opt),false)
 })
 menu.addEventListener('click',e=>chooseOption(p,e.target.closest('[role=option]')))
}
function installPickers(){
 document.addEventListener('click',e=>{
  const control=e.target.closest('.picker-trigger')
  if(!control)return
  if(activePicker?.control===control)dismissPicker(true)
  else openPicker(control)
 })
 const outside=e=>{
  const p=activePicker
  if(p&&!p.menu.contains(e.target)&&!p.control.contains(e.target))dismissPicker()
 }
 document.addEventListener('pointerdown',outside,true)
 document.addEventListener('focusin',outside,true)
 document.addEventListener('keydown',e=>{
  const control=e.target.closest('.picker-trigger')
  if(!control||e.isComposing||e.ctrlKey||e.metaKey)return
  const key=e.key
  if(key==='Tab'){dismissPicker();return}
  const select=['ArrowDown','ArrowUp','Home','End','PageDown','PageUp'].includes(key)
  const character=key.length===1&&key!==' '&&!e.altKey
  if(!select&&!character&&!['Enter',' ','Escape','ArrowLeft','ArrowRight'].includes(key))return
  if(key==='Escape'&&!activePicker)return
  e.stopPropagation()
  if(key==='ArrowLeft'||key==='ArrowRight')return
  e.preventDefault()
  if(key==='Escape'||(activePicker&&e.altKey&&key==='ArrowUp')){dismissPicker(true);return}
  if((key===' '||key==='Enter')&&e.repeat)return
  const wasOpen=activePicker?.control===control
  if(!wasOpen)openPicker(control)
  const p=activePicker
  if(!p)return
  if(key==='Enter'||key===' '){if(wasOpen)chooseOption(p,p.options[p.index]);return}
  if(!wasOpen&&['ArrowDown','ArrowUp'].includes(key))return
  let i=p.index
  if(key==='Home')i=0
  else if(key==='End')i=p.options.length-1
  else if(key==='ArrowDown')i++
  else if(key==='ArrowUp')i--
  else if(key==='PageDown')i+=5
  else if(key==='PageUp')i-=5
  else if(character){
   const now=performance.now()
   p.prefix=(now-p.lastKey>700?'':p.prefix)+key.toLowerCase()
   p.lastKey=now
   const first=p.options.findIndex(opt=>opt.textContent.toLowerCase().startsWith(p.prefix))
   if(first>=0)i=first
  }
  markChoice(p,Math.max(0,Math.min(p.options.length-1,i)),true)
 },true)
 document.addEventListener('scroll',e=>{
  const p=activePicker
  if(p&&e.target!==p.menu&&e.target.contains?.(p.control))placePicker()
 },true)
 window.addEventListener('resize',placePicker)
 window.visualViewport?.addEventListener('resize',placePicker)
 window.visualViewport?.addEventListener('scroll',placePicker)
 window.addEventListener('blur',()=>dismissPicker())
}

const study=JSON.parse($('study-data').textContent),matrix=asFloats(study.matrix)
const paper='https://aclanthology.org/2023.acl-long.555/',repository='https://github.com/behavioral-data/Cognitive-Reframing/tree/'+study.repo
const modelURL='https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/tree/'+study.model
const caseNames=['写作比赛得了第二名','体重增加','考试成绩不理想','与伴侣争吵','错过提交期限','小林 担心前途','小林 愧对父母','小林 和室友比较']

const labelFor=i=>i<0?'自拟案例':(i<5?'作者样例':'课堂案例')
const recordID=id=>'#'+String(id).padStart(3,'0')
let refs,chosen,rank=0,view='search',draft,dirty=false,loading=false,validated=new Map(),auditRunning=false,sessionSeq=0
const navItems=[['generate','认知重评'],['search','检索范例'],['prompt','模型输入'],['audit','复现核验']]
function startDemo(){
 installPickers()
 verify(study.items.length===300&&study.queries.length===8&&wordsMap.size===30522,'数据不完整。')
 refs=study.queries.map((x,i)=>referenceCase(i))
 setup('认知重评',navItems)
 for(let [id] of navItems)$(id).onclick=()=>show(id)
 $('reset').onclick=apiReset
 $('guide').onclick=showMethod
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||$('panel').open||e.target.closest('.picker-trigger,input,textarea,[contenteditable]'))return
  if(view==='search'&&!dirty&&!loading&&!document.body.classList.contains('sidebar-open')&&['ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();showRank((rank+(e.key==='ArrowLeft'?4:1))%5,true)
  }
 })
 loadExample(5,'generate')
}
function loadExample(i,page='search'){
 apiChange()
 sessionSeq++;loading=false;chosen=refs[i];draft={s:chosen.s,t:chosen.t};rank=0;dirty=false;show(page)
}
function show(next){
 if(loading||auditRunning){if(narrow.matches)sideOpen(false);toast('处理中');return}
 if(dirty&&(next==='prompt'||next==='generate')){if(narrow.matches)sideOpen(false);if(view!=='search')show('search');toast('请先检索');$('situation')?.focus();return}
 if(next!==view && classJob)clearAnswer()
 dismissPicker();view=next;active(next)
 if(next==='search')renderSearch()
 if(next==='prompt')renderPrompt()
 if(next==='generate')renderApi()
 if(next==='audit')renderAudit()
 syncSidebar();$('stage').scrollTop=0;window.scrollTo({top:0,behavior:'instant'})
}
function renderSearch(){
 dismissPicker()
 const i=chosen.index
 toolbar('<button class="outline" id="little">小林案例 '+ico('go')+'</button>')
 $('stage').innerHTML='<div class="bench"><section class="ask"><div class="row parthead"><h2>输入案例</h2><span class="soft" id="sourceLabel">'+(dirty?'已编辑':labelFor(i))+'</span></div>'+
 pickerButton('casePick',dirty?-1:i)+

 '<form id="query" autocomplete="off"><label for="situation">情境</label>'+
 '<textarea rows="3" spellcheck="false" autocapitalize="off" translate="no" maxlength="1200" id="situation" dir="auto" required>'+esc(draft.s)+'</textarea>'+
 '<label for="thought">自动思维</label>'+
 '<textarea rows="3" spellcheck="false" autocapitalize="off" translate="no" maxlength="1200" id="thought" dir="auto" required>'+esc(draft.t)+'</textarea>'+
 '<div class="row submit"><button class="outline" id="run" type="submit">'+ico('search')+' 检索</button><button class="primary" type="button" id="runGenerate">DeepSeek 生成重评'+ico('go')+'</button><button class="txt smallreset" type="button" id="restore" title="还原" aria-label="还原">'+ico('reset')+'<span>还原</span></button></div>'+
 '<div role="status" id="formHint"></div></form></section>'+
 '<section class="answer" id="answer" aria-live="polite"></section></div>'+
 '<div class="bottomline row"><button class="primary" id="goPrompt">模型输入 '+ico('go')+'</button></div>' 
 if(i>=5)$('little').innerHTML='换个想法 '+ico('go')
 $('casePick').onchange=e=>{const j=Number(e.target.value);if(j>=0)loadExample(j)}
 $('little').onclick=()=>loadExample(i>=5?5+((i-4)%3):5)
 $('restore').onclick=()=>{draft={s:chosen.s,t:chosen.t};dirty=false;renderSearch();syncSidebar()}
 $('goPrompt').onclick=()=>show('prompt')
 $('query').onsubmit=runLocal
 $('runGenerate').onclick=e=>{if($('query').reportValidity())runLocal(e,true)}
 for(const id of ['situation','thought']){
  $(id).oninput=editDraft
  $(id).onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();$('query').requestSubmit()}}
 }
 if(dirty)pendingPanel()
 else showRank(rank)
}
function editDraft(){
 draft={s:$('situation').value,t:$('thought').value}
 const now=draft.s!==chosen.s||draft.t!==chosen.t
 $('formHint').textContent=''
 if(now===dirty)return
 dirty=now;syncSidebar()
 if(now){

  setPickerValue($('casePick'),-1);$('sourceLabel').textContent='已编辑'
  pendingPanel()
 }else{
  setPickerValue($('casePick'),chosen.index)

  $('sourceLabel').textContent=labelFor(chosen.index)
  showRank(rank)
 }
}
function pendingPanel(busy=false){
 $('answer').innerHTML='<div class="interlude" role="status"><span class="glyph'+(busy?' spin':'')+'">'+ico(busy?'reset':'search')+'</span>'+(busy?'检索中':'待检索')+'</div>' 
 $('goPrompt').hidden=true
}
function showRank(next,focus=false){
 rank=next
 let q=chosen,[id,score]=q.ranked[rank],pos=sortedIDs(q.ranked).indexOf(id),pick=q.selected[pos]
 const [s,t,rr]=study.items[id]

 const recordMarkup=rr.map((r,k)=>'<div class="response'+(k===pick?' picked':'')+'"><div class="tag">'+(k===0?'A':'B')+'</div><div><p lang="en" translate="no">'+esc(r)+'</p>'+(k===pick?'<small>'+ico('check')+' 范例 '+(pos+1)+'</small>':'')+'</div></div>').join('')
 $('answer').innerHTML='<div class="row parthead"><h2>相似记录</h2><button class="txt" id="stateHint">'+ico('bars')+' 排名</button></div>'+
 '<div class="matches" role="group" aria-label="相似度排名">'+q.ranked.map(([key,v],j)=>'<button class="match" data-rank="'+j+'" aria-pressed="'+(j===rank)+'" title="第 '+(j+1)+' 名，记录 '+recordID(key)+'，相似度 '+v.toFixed(6)+'"><span>第 '+(j+1)+' 名</span><b class="num">'+v.toFixed(4)+'</b></button>').join('')+'</div>'+
 '<div class="record turn"><div class="row minihead"><span class="red">原始记录 <b>'+recordID(id)+'</b></span><span class="soft">相似度 '+score.toFixed(6)+'</span></div>'+
 '<dl><dt>情境</dt><dd lang="en" translate="no">'+esc(s)+'</dd><dt>自动思维</dt><dd lang="en" translate="no">'+esc(t)+'</dd></dl>'+
 '<div class="row pairtitle"><strong>人工重评</strong></div>'+recordMarkup+'</div>'
 $('stateHint').onclick=explainRank
 for(const b of qa('.match'))b.onclick=()=>showRank(Number(b.dataset.rank),true)
 if(focus)qa('.match')[rank].focus({preventScroll:true})
 $('goPrompt').hidden=false

}
async function runLocal(e,sendWhenReady=false){
 e.preventDefault()
 if(loading)return
 let s=draft.s.trim(),t=draft.t.trim()
 if(!s||!t){$('formHint').textContent='输入不完整';return}
 if(sendWhenReady && !dirty && chosen.s===s && chosen.t===t){show('generate');await sendCase();return}
 let id=++sessionSeq;loading=true
 pendingPanel(true)
 for(let x of qa('#query button,#query textarea,#casePick,#little'))x.disabled=true
 $('formHint').textContent=''
 try{
  await new Promise(r=>setTimeout(r,50))
  const q=await computeLocal(s,t)
  if(id!==sessionSeq)return
  if(q.index>=0)validated.set(q.index,q.error)
  apiChange();chosen=q;rank=0;draft={s,t};dirty=false;loading=false
  if(sendWhenReady){show('generate');await sendCase();return}
  renderSearch();syncSidebar()

  if(innerWidth<870)$('answer').scrollIntoView({block:'start'})
 }catch(err){
  if(id!==sessionSeq)return
  loading=false;renderSearch();syncSidebar()
  $('formHint').innerHTML='<span class="red">'+esc(err.message)+'</span>'
 }
}


function renderPrompt(){
 const q=chosen,ids=sortedIDs(q.ranked)
 const full=buildPrompt(q)
 let nav=ids.map((id,j)=>'<button data-scroll="'+j+'"><b>'+(j+1)+'</b><span>记录 '+recordID(id)+'</span><small>第 '+(1+q.ranked.findIndex(r=>r[0]===id))+' 名</small></button>').join('')
 function three(s,t,r=null){
  return '<b>Situation: </b>'+esc(s)+'\n<b>Distorted Thought: </b>'+esc(t)+'\n<b>Rational Response:</b>'+(r===null?'':' '+esc(r))
 }
 let blocks=ids.map((id,i)=>{
  let [s,t,rr]=study.items[id]
  return '<span class="unit" data-pos="'+i+'">'+three(s,t,rr[q.selected[i]])+'</span>\n\n'
 }).join('')+'\n\n<span class="unit final" data-pos="5">'+three(q.s.trim(),q.t.trim())+'</span>'
 toolbar('<div class="flow"><button class="ghost small" id="saveTxt" aria-label="下载 TXT">'+ico('download')+'<span>下载 TXT</span></button><button class="primary small" id="copyTxt" aria-label="复制提示词">'+ico('copy')+'<span>复制提示词</span></button></div>')
 $('stage').innerHTML='<div class="promptlayout"><aside><div class="row parthead"><h2>示范顺序</h2><button class="txt tiny" id="how">排名 '+ico('info')+'</button></div><div class="sequence">'+nav+'<button data-scroll="5"><b>6</b><span>当前输入</span><small>待续写</small></button></div>'+
 '</aside>'+
 '<div class="paperbox"><div class="row"><span class="soft">Prompt</span><span class="soft num">'+full.length.toLocaleString('en-US')+' 字符</span></div><pre id="promptText" tabindex="0" lang="en" translate="no">'+blocks+'</pre></div></div>'+
 '<div class="bottomline row"><button class="primary" id="backSearch">认知重评 '+ico('go')+'</button></div>' 
 verify($('promptText').textContent===full,'提示词中换行或空格发生了变化。')
 const highlight=n=>{
  qa('.sequence button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)))
  qa('.unit').forEach((u,i)=>u.classList.toggle('current',i===n))
 }
 for(const b of qa('.sequence button'))b.onclick=()=>{
   let n=Number(b.dataset.scroll);highlight(n)
   const area=$('promptText'),u=qa('.unit')[n]
   area.scrollTo({top:area.scrollTop+u.getBoundingClientRect().top-area.getBoundingClientRect().top-18,behavior:'instant'})
   if(innerWidth<870)area.scrollIntoView({block:'center'})
 }
 highlight(0)
 $('saveTxt').onclick=()=>download(full,'prompt-'+(q.index>=0?q.index+1:'custom')+'.txt')
 $('copyTxt').onclick=async()=>{
  try{await navigator.clipboard.writeText(full);toast('已复制')}
  catch{
   const r=document.createRange();r.selectNodeContents($('promptText'))
   const sel=window.getSelection();sel.removeAllRanges();sel.addRange(r);toast('已选中')
  }
 }
 $('how').onclick=explainRank
 $('backSearch').onclick=()=>show('generate')
}
function renderAudit(){
 const rows=refs.map((q,i)=>[
  '<button class="txt caseLink" data-case="'+i+'">'+(i+1)+'. '+caseNames[i]+'</button>',
  '<span class="origin">'+labelFor(i)+'</span>',
  '<span class="mono auditids">'+q.ranked.map(p=>recordID(p[0])).join('　')+'</span>',
  '<span id="audit'+i+'" class="jobstate'+(validated.has(i)?' pass':'')+'">'+(validated.has(i)?'一致':'待运行')+'</span>',
  '<span class="mono" id="err'+i+'">'+(validated.has(i)?validated.get(i).toExponential(2):'—')+'</span>'
 ])
 toolbar('<button class="primary" id="runAll">'+ico('start')+' 核验 8 例</button>')
 $('stage').innerHTML='<div class="auditbox"><div class="auditMeta row"><h2>检索与提示词</h2><span role="status" class="pill" id="auditStatus">'+validated.size+' / 8</span></div><div class="scroller">'+txttable(['案例','来源','前五条记录','核验','最大绝对差'],rows)+'</div></div>' 

 for(const e of qa('.auditbox tbody tr')){
  const cols=e.querySelectorAll('td')
  cols[4].setAttribute('data-label','最大绝对差')
  cols[2].setAttribute('data-label','前五条')
 }
 $('runAll').onclick=runAll

 for(let a of qa('.caseLink'))a.onclick=()=>{if(!auditRunning)loadExample(Number(a.dataset.case))}
}
async function runAll(){
 if(auditRunning||loading)return
 auditRunning=true
 let n=++sessionSeq
 validated.clear()
 $('runAll').disabled=true
 let i=0
 for(let k=0;k<8;k++){$('audit'+k).classList.remove('pass');$('audit'+k).textContent='待运行';$('err'+k).textContent='—'}
 try{
  for(;i<8;i++){
   if(n!==sessionSeq)return
   $('auditStatus').className='pill busy';$('auditStatus').textContent='核验中 '+(i+1)+' / 8'
   $('audit'+i).textContent='核对中'
   await new Promise(r=>setTimeout(r,40))
   let q=await computeLocal(refs[i].s,refs[i].t)
   if(n!==sessionSeq)return
   validated.set(i,q.error)
   $('audit'+i).classList.add('pass');$('audit'+i).textContent='一致';$('err'+i).textContent=q.error.toExponential(2)
  }
  $('auditStatus').className='pill pass';$('auditStatus').textContent='8 / 8'
 }catch(err){
  if(n!==sessionSeq)return
  if(i<8)$('audit'+i).textContent='未通过'
  $('auditStatus').className='pill err';$('auditStatus').textContent='已中止 '+i+' / 8'
  dialog('核验失败',esc(err.message))
 }finally{
  if(n===sessionSeq){auditRunning=false;$('runAll').disabled=false}
 }
}
function explainRank(){
 const q=chosen
 dialog('检索排名','<div class="scroller">'+txttable(['排名','编号','相似度','提示词位置','重评'],q.ranked.map(([id,s],j)=>{
  let pos=sortedIDs(q.ranked).indexOf(id)
  return [String(j+1),recordID(id),s.toFixed(6),String(pos+1),q.selected[pos]?'B':'A']
 }))+'</div>')
}
function showMethod(){
 dialog('来源与许可','<div class="sources">'+ext(paper,'Sharma et al. ACL 2023')+ext(repository,'Cognitive-Reframing')+ext(modelURL,'all-MiniLM-L6-v2')+ext('https://creativecommons.org/licenses/by-nc-nd/4.0/','CC BY-NC-ND 4.0')+'</div>'+
  '<div class="credits"><strong>Cognitive Reframing of Negative Thoughts through Human-Language Model Interaction</strong><p>Ashish Sharma, Kevin Rushton, Inna Wanyin Lin, David Wadden, Khendra G. Lucas, Adam S. Miner, Theresa Nguyen, Tim Althoff</p></div>'+
 ['reframe-notice','model-notice','ort-notice','font-notice'].map((id,i)=>'<details><summary>'+['作者数据','MiniLM','ONNX Runtime','Inter'][i]+'</summary><pre class="lic">'+esc($(id).textContent)+'</pre></details>').join(''))
}

const apiURL='https://api.deepseek.com/beta/completions'
const apiModels=['deepseek-flash','deepseek-v4-pro']
const classURL="https://cbt-intern-reframe.cbt-intern-public.workers.dev/v1/reframe"
const widgetKey="0x4AAAAAAHEI19rj9Y6EjSOT"
const challengeData=async function challengeData(caseId,model,requestId,prompt) {
  if (caseId!==-1) return "case_"+caseId+"_"+model+"_"+requestId;
  const bytes=new TextEncoder().encode(JSON.stringify([requestId,model,prompt]));
  const hash=await crypto.subtle.digest("SHA-256",bytes);
  return "custom_"+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");
}
let classRecord=null, classJob=null, widgetLoad=null
function clearAnswer(){
 const previous=classJob
 classJob=null
 classRecord=null
 previous?.abort()
}
function generateButtons(){
 return '<button class="txt" id="previewApi" title="预览请求" aria-label="预览请求">'+ico('eye')+'<span>预览请求</span></button>'+
 '<button class="primary" id="classSend" type="button">生成重评'+ico('go')+'</button>'
}
function modelResult(){
 if(!classRecord || classRecord.caseId!==chosen.index)return ''
 const {text,err,pending}=classRecord
 if(pending)return '<div id="classStatus">'+esc(pending)+'</div><div id="turnstile"></div>'
 return err?'<p id="classError" role="alert">'+esc(err)+'</p>':
   '<p id="modelText" lang="'+(/\p{Script=Han}/u.test(text)?'zh-CN':'en')+'" translate="no">'+esc(text)+'</p>'
}
function widgetAPI(){
 if(window.turnstile?.render)return Promise.resolve(window.turnstile)
 if(widgetLoad)return widgetLoad
 widgetLoad=new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   const error=()=>{clearTimeout(timer);script.remove();widgetLoad=null;reject(Error('loader'))}
   const timer=setTimeout(error,25000)
   script.async=true
   script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
   script.onerror=error
   script.onload=()=>{
     if(!window.turnstile?.render){error();return}
     clearTimeout(timer)
     resolve(window.turnstile)
   }
   document.head.appendChild(script)
 })
 return widgetLoad
}
async function verifyCase(cData,signal){
 const api=await widgetAPI()
 if(signal.aborted)throw Error('cancelled')
 const host=$('turnstile')
 let widget,cleanup=()=>{}
 return new Promise((resolve,reject)=>{
   const fail=code=>{reject(Error(/^\d{6}$/.test(String(code))?'challenge-'+code:'challenge'));return true}
   const timer=setTimeout(()=>fail('110600'),125000)
   signal.addEventListener('abort',fail,{once:true})
   cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',fail)}
   try{
     widget=api.render(host,{
       sitekey:widgetKey,action:'cbt_reframe',cData,
       theme:document.documentElement.dataset.theme==='dark'?'dark':'light',
       language:'zh-CN',size:'flexible',appearance:'always','response-field':false,
       'before-interactive-callback':()=>{
         if(signal.aborted || !host.isConnected)return
         $('classStatus').textContent='请完成验证'
         host.scrollIntoView({block:'nearest'})
       },
       callback:resolve,
       'error-callback':fail,
       'timeout-callback':()=>fail('110620'),
       'expired-callback':()=>fail('110600'),
       retry:'never'
     })
     host.scrollIntoView({block:'nearest'})
   }catch{cleanup();fail()}
 }).finally(()=>{cleanup();if(widget!=null){try{api.remove(widget)}catch{}}})
}
async function sendCase(){
 if(classJob || dirty || loading || auditRunning || view!=='generate')return
 const input=apiInput(), id=input.index
 if(!Number.isInteger(id)||id< -1||id>=study.queries.length)return
 apiCheck(input,apiPayload(input))
 const source=chosen, button=$('classSend'), requestId=crypto.randomUUID()
 const job=new AbortController()
 classJob=job
 button.disabled=true
 const active=()=>classJob===job && chosen===source && !dirty && apiModels[apiCfg.model]===input.model && view==='generate'
 const render=state=>{
   if(!active())return
   classRecord={caseId:id,...state}
   const box=$('generated')
   box.innerHTML=apiOutput()
   $('openPrompt').onclick=()=>show('prompt')
   box.scrollIntoView({block:'nearest'})
 }
 let timer
 try{
   render({pending:'验证中'})
   const cData=await challengeData(id,input.model,requestId,input.prompt)
   if(!active())return
   const verification=await verifyCase(cData,job.signal)
   if(!active())return
   if(!verification)throw Error('challenge')
   render({pending:'生成中'})
   const body={caseId:id,model:input.model,requestId,verification}
   if(id===-1)body.custom={s:input.s.trim(),t:input.t.trim(),ids:input.ids}
   timer=setTimeout(()=>job.abort(),78000)
   const response=await fetch(classURL,{
     method:'POST',credentials:'omit',mode:'cors',cache:'no-store',redirect:'error',
     referrerPolicy:'no-referrer',signal:job.signal,
     headers:{'Content-Type':'application/json'},
     body:JSON.stringify(body)
   })
   if(!active())return
   if(!response.ok){
     const errors={400:'请核对案例后重新检索',413:'输入超过长度上限',403:'验证未通过',409:'请求已提交',429:'请求过多，请稍后再试',502:'模型暂不可用',503:'生成已关闭',504:'生成超时'}
     const data=await response.json().catch(()=>({}))
     const specific={no_answer:'模型未返回完整重评',answer_truncated:'模型输出被截断',model_unavailable:'DeepSeek 服务暂不可用',
       model_parameters:'DeepSeek 请求参数不匹配',model_access:'DeepSeek 服务未授权',model_quota:'DeepSeek 额度不足',model_busy:'DeepSeek 服务繁忙，请稍后再试'}
     render({err:specific[data.error]||errors[response.status]||'请求失败'})
     return
   }
   const result=await response.json()
   if(result.requestId!==requestId || result.caseId!==id || result.model!==input.model ||
      typeof result.text!=='string' || !result.text.trim() || result.text.length>1200)throw Error('response')
   render({text:result.text})
 }catch(error){
   let err=job.signal.aborted?'生成超时':'连接失败'
   if(error.message==='loader')err='验证组件加载失败'
   if(error.message==='challenge')err='验证失败，请重试'
   const code=/^challenge-(\d{6})$/.exec(error.message)?.[1]
   if(code)err=({'110600':'验证超时','110620':'验证超时','200500':'验证组件加载失败','200100':'请检查系统时间'})[code]||'验证失败 '+code
   render({err})
 }finally{
   clearTimeout(timer)
   job.abort()
   if(classJob===job){classJob=null;button.disabled=false}
 }
}

const apiCfg={model:0}
function apiInput(q=chosen){
 const p=buildPrompt(q)
 return {index:q.index,model:apiModels[apiCfg.model],ids:q.ranked.map(x=>x[0]),s:q.s,t:q.t,prompt:p}
}
function apiPayload(input){
 return {model:input.model,prompt:input.prompt,max_tokens:256,top_p:0.6,logprobs:5,stop:['\n'],stream:false}
}
function apiChange(){clearAnswer();clearTimeout(toTimer);if($('toast'))$('toast').hidden=true}
function apiReset(){stopModelTransfer();sessionSeq++;loading=false;auditRunning=false;validated.clear();apiCfg.model=0;apiChange();loadExample(5,'generate')}
function apiCheck(input,payload){
 verify(input.ids.length===5&&new Set(input.ids).size===5,'检索结果异常')
 verify(payload.prompt.endsWith('\nRational Response:')&&payload.model===apiModels[apiCfg.model],'参数不匹配')
 if(input.index>=0)verify(payload.prompt===study.queries[input.index].prompt,'提示词不匹配')
}
function apiOutput(){return modelResult()+'<button class="txt" id="openPrompt">提示词 '+buildPrompt(chosen).length.toLocaleString('en-US')+' 字符 '+ico('go')+'</button>'}
function showReference(pos){
 const q=chosen,ids=sortedIDs(q.ranked),id=ids[pos],[,t,rr]=study.items[id],pick=q.selected[pos]
 rank=q.ranked.findIndex(pair=>pair[0]===id)
 for(const el of qa('.apitag'))el.setAttribute('aria-pressed',String(Number(el.dataset.id)===id))
 $('referenceText').innerHTML='<div class="ref-original" lang="en" translate="no">'+esc(t)+'</div><div class="ref-answer" lang="en" translate="no">'+esc(rr[pick])+'</div>'
 $('seeMatch').onclick=()=>show('search')
}
function renderApi(){
 const q=chosen,i=q.index,wire=apiPayload(apiInput(q)),next=i>=5?5+(i-4)%3:5
 const order=sortedIDs(q.ranked)
 const chips=order.map((id,j)=>'<button class="apitag" data-id="'+id+'" aria-label="范例 '+recordID(id)+' '+(q.selected[j]?'B':'A')+'">'+recordID(id)+'<span>'+(q.selected[j]?'B':'A')+'</span></button>').join('')
 dismissPicker()
 const b=$('stage')
 b.innerHTML='<div class="research-scroll"><div class="research-thread">'+
 '<section class="case-context"><div class="row"><div class="source">'+glyph('book')+' 情境</div><div class="case-tools">'+pickerButton('genCase',i)+''+iconButton('editCase','编辑案例','edit')+'</div></div>'+
 '<p class="situation" lang="en" translate="no">'+esc(q.s)+'</p></section>'+
 '<section class="research-user"><div class="thought-label">自动思维</div><div class="research-bubble" lang="en" translate="no">'+esc(q.t)+'</div><button class="txt" id="genNext">'+ico('reset')+(i>=5?'换个想法':'小林案例')+'</button></section>'+
 '<section class="research-reply"><div class="row refhead"><div class="source">'+glyph('aside')+'人工重评范例</div><button id="seeMatch" class="txt">原记录'+glyph('open')+'</button></div><div class="tagrow">'+chips+'</div><div id="referenceText" aria-live="polite"></div></section>'+
 '<section class="model-block"><div class="source">'+glyph('generate')+'DeepSeek</div><div id="generated" role="status" aria-live="polite">'+apiOutput()+'</div></section>'+
 '</div></div><div class="research-dock"><div class="research-composer"><div class="research-bar">'+
 '<div class="model-wrap">'+pickerButton('genModel',apiCfg.model)+'</div>'+
 '<button class="txt" id="seeProtocol" title="生成参数" aria-label="生成参数">'+glyph('params')+'<span>参数</span></button>'+
 generateButtons()+'</div></div></div>'
 apiCheck(apiInput(q),wire)
 $('genCase').onchange=e=>{const n=+e.target.value;if(n>=0)loadExample(n,'generate')}
 $('genNext').onclick=()=>loadExample(next,'generate')
 $('genModel').onchange=e=>{apiCfg.model=+e.target.value;apiChange();renderApi()}
 qa('.apitag').forEach((el,j)=>el.onclick=()=>showReference(j))
 showReference(order.indexOf(q.ranked[rank][0]))
 $('editCase').onclick=()=>{show('search');$('thought')?.focus()}
 $('previewApi').onclick=previewApi
 if($('classSend'))$('classSend').onclick=sendCase
 $('seeProtocol').onclick=protocol
 $('openPrompt').onclick=()=>show('prompt')
 syncSidebar()
}
function protocol(){
 const payload=apiPayload(apiInput())
 dialog('生成参数','<div class="scroller">'+txttable(['参数','取值'],Object.entries(payload).filter(([k])=>k!=='prompt').map(([k,v])=>[esc(k),esc(k==='stop'?JSON.stringify(v):String(v))]))+'</div>')
}

function previewApi(){
 if(loading||auditRunning||dirty)return
 const input=apiInput(),wire=apiPayload(input)
 apiCheck(input,wire)
 const pretty=JSON.stringify(wire,null,2)
 dialog('请求预览','<div class="row api-report"><b class="mono">POST '+apiURL+'</b><span class="pill">'+esc(wire.model)+'</span></div>'+
 '<div class="api-toolbar"><button id="toWords" aria-pressed="true">提示词</button><button id="toJson" aria-pressed="false">请求 JSON</button><button id="outJson" class="txt">'+ico('download')+' 下载 JSON</button></div>'+
 '<pre id="requestBody" lang="en" translate="no" tabindex="0"></pre>'+
 '<div class="row localonly"><button class="outline" id="dismissApi">关闭</button></div>')
 const toggle=json=>{
  $('requestBody').classList.toggle('code',json)
  $('requestBody').textContent=json?pretty:wire.prompt
  $('requestBody').scrollTop=0
  $('toWords').setAttribute('aria-pressed',String(!json))
  $('toJson').setAttribute('aria-pressed',String(json))
 }
 toggle(false)
 $('toWords').onclick=()=>toggle(false)
 $('toJson').onclick=()=>toggle(true)
 $('outJson').onclick=()=>download(pretty,'deepseek-request-'+(input.index<0?'custom':input.index+1)+'.json','application/json;charset=utf-8')
 $('dismissApi').onclick=closeDialog
}

try{startDemo()}catch(e){showFail(e);throw e}
