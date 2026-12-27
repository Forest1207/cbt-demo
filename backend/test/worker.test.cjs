const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {create,sample,origin,url,endpoint,config,root,random,MockResponse,answer} = require("./fixture.cjs");
const ref = JSON.parse(fs.readFileSync(path.resolve(root,"src/cases.mjs"),"utf8").split("export default ")[1].trim().slice(0,-1));
const limited = {limit:200,period:60};
const setup=(t,options)=>{
  const f=create(options);
  t.after(()=>f.close());
  return f;
};
async function check(r,status,err) {
  assert.equal(r.status,status);
  assert.equal(r.headers.get("cache-control"),"no-store");
  const data = await r.json();
  if (err) assert.deepEqual(data,{error:err});
  return data;
}
test("packaged deployment is locked even with both secrets present",async t=>{
  const f=setup(t,{enable:false});
  assert.equal(config.vars.GENERATION_ENABLED,"0");
  assert.deepEqual(config.migrations[0].new_sqlite_classes,["ClassLimit"]);
  assert.deepEqual(await check(await f.request(null,{at:"https://cbt-worker.invalid/health",method:"GET"}),200),{ok:true,enabled:false});
  await check(await f.request(),503,"disabled");
  assert.equal(f.calls.length,0);
});
for (const [name,changes] of [
  ["missing model key",{DEEPSEEK_API_KEY:""}],
  ["empty Turnstile secret",{TURNSTILE_SECRET_KEY:""}],
  ["short Turnstile secret",{TURNSTILE_SECRET_KEY:"short"}],
  ["ambiguous switch",{GENERATION_ENABLED:"true"}],
  ["shared secret for both roles",(()=>{const value=random();return {DEEPSEEK_API_KEY:value,TURNSTILE_SECRET_KEY:value}})()]
]) {
  test("fails closed with "+name, async t=>{
    const f=setup(t,{overrides:changes});
    await check(await f.request(),503,"disabled");
    assert.equal(f.calls.length,0);
  });
}
test("exact Pages origin, restricted preflight, no credentials from cookies, no query params",async t=>{
  const f=setup(t);
  const hdr={"Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"content-type"};
  const pre=await f.request(null,{method:"OPTIONS",headers:hdr});
  assert.equal(pre.status,204);
  assert.equal(pre.headers.get("access-control-allow-origin"),origin);
  assert.equal(pre.headers.get("access-control-allow-credentials"),null);
  assert.equal(pre.headers.get("access-control-allow-methods"),"POST");
  await check(await f.request(null,{method:"OPTIONS",headers:{...hdr,"Access-Control-Request-Headers":"authorization"}}),403);
  for (const originValue of [null,"null",origin+".invalid",origin+"/cbt-demo/","http://forest1207.github.io"]) {
    const r=await f.request(sample(),{originValue});
    assert.equal(r.status,403);
    assert.equal(r.headers.get("access-control-allow-origin"),null);
  }
  await check(await f.request(sample(),{at:url+"?test=1"}),400);
  await check(await f.request(sample(),{at:url+"/test"}),404);
  await check(await f.request(null,{method:"GET"}),405);
  await check(await f.request({...sample(),verification:""},{headers:{Cookie:"test=1"}}),400);
  await check(await f.request({...sample(),verification:random()}),403);
  assert.equal(f.calls.length,0);
});
test("schema rejects incomplete custom cases, unknown models, URLs, malicious extra keys, corrupt and large bodies",async t=>{
  const f=setup(t,{rate:limited});
  const s=sample();
  for (const data of [null,[],{},42,"{"," ",{...s,prompt:"example"},{...s,url:"https://example.invalid"},
    {...s,model:"other"},{...s,messages:[]},{...s,requestId:"1"},...[-1,8,"5",1.5,null,true].map(x=>sample(x))]) {
    await check(await f.request(data),400,"invalid_request");
  }
  await check(await f.request("a".repeat(18433)),413,"invalid_request");
  await check(await f.request(s,{headers:{"Content-Type":"text/plain"}}),415);
  await check(await f.request(s,{headers:{"Content-Encoding":"gzip"}}),415);
  assert.equal(f.calls.length,0);
});
async function customRequest(custom,model="deepseek-flash") {
  const {study}=await import("../src/cases.mjs");
  const {createHash}=require("node:crypto");
  const {requestId}=sample();
  const lines=custom.ids.slice().sort((a,b)=>a-b).map((id,j)=>{
    const [s,t,r]=study.items[id];
    return ["Situation: "+s,"Distorted Thought: "+t,"Rational Response: "+r[study.selected[j]],"",""].join("\n");
  });
  const prompt=lines.join("")+"\n\nSituation: "+custom.s+"\nDistorted Thought: "+custom.t+"\nRational Response:";
  const digest=createHash("sha256").update(JSON.stringify([requestId,model,prompt])).digest("hex");
  return {prompt,input:{requestId,caseId:-1,model,custom,verification:"test.custom_"+digest}};
}
test("fresh text in both languages uses exactly five canonical examples on either model",async t=>{
  const f=setup(t,{rate:limited});
  const ids=[202,37,129,1,81];
  const samples=[
    [{s:"A classmate did not reply.",t:"Maybe my message was annoying.",ids},"deepseek-flash"],
    [{s:"课堂讨论时，我一时没想出答案。",t:"大家肯定觉得我准备得很差。",ids},"deepseek-v4-pro"],
    [{s:"a".repeat(1200),t:"b".repeat(1200),ids},"deepseek-flash"]
  ];
  for(const [q,m] of samples) {
    const {prompt,input}=await customRequest(q,m);
    const r=await f.request(input);
    const data=await check(r,200);
    assert.equal(data.caseId,-1);assert.equal(data.model,m);
    assert.equal(data.requestId,input.requestId);
    assert.deepEqual(Object.keys(data).sort(),["caseId","model","requestId","text"]);
    assert.equal(f.calls.at(-1).payload.prompt,prompt);
    assert.equal(f.calls.at(-1).payload.model,m);
    assert.equal(f.calls.at(-1).url,endpoint);
    assert.ok(f.checks.at(-1).separate);
    await check(await f.request(input),409,"duplicate");
  }
  assert.equal(f.calls.length,3);
});
test("no body, model, request or example substitutions after verification",async t=>{
  const f=setup(t,{rate:limited});
  const q={s:"My draft needs revision.",t:"That means my work is terrible.",ids:[1,2,3,4,5]};
  const {input}=await customRequest(q);
  const bad=[{custom:{...q,s:"Changed"}},{custom:{...q,t:"Edited"}},{custom:{...q,ids:[1,2,3,4,6]}},
    {model:"deepseek-v4-pro"},{requestId:sample().requestId}];
  for(const edit of bad)await check(await f.request({...input,...edit}),403,"verification_failed");
  assert.equal(f.calls.length,0);
  await check(await f.request(input),200);
});
test("malformed custom requests never reach a verification or model service",async t=>{
  const f=setup(t,{rate:limited});
  const s={s:"A",t:"B",ids:[1,5,8,41,299]};
  const req=sample(-1);
  for(const custom of [null,{},[],{...s,prompt:"not allowed"},{...s,options:[]},
      {...s,s:"   "},{...s,t:"\u0000"},{...s,s:"a".repeat(1201)},{...s,t:{value:"B"}},
      ...[[0,1,2,3,3],[0,1,2,3],[0,1,2,3,300],[0,1,2,3,-1],[0,1,2,3,"4"],[]].map(ids=>({...s,ids}))]){
    await check(await f.request({...req,custom}),400,"invalid_request");
  }
  await check(await f.request({...req,custom:s,prompt:"X"}),400,"invalid_request");
  await check(await f.request({...sample(3),custom:s}),400,"invalid_request");
  assert.equal(f.checks.length+f.calls.length,0);
});
test("edge limiter also counts failed authentication",async t=>{
  const f=setup(t,{rate:{limit:3,period:60}});
  for(let i=0;i<3;i++) await check(await f.request({...sample(),verification:random()}),403);
  await check(await f.request(),429,"rate_limited");
  assert.equal(f.calls.length,0);
});
test("all eight exact prompts, pinned route and no private headers or analysis returned",async t=>{
  const f=setup(t,{clockStep:16_000,reply:()=>answer("<think>scratch text</think>\nRational Response: Demo response.")});
  for(let i=0;i<8;i++){
    const input=sample(i);
    const r=await f.request(input);
    assert.equal(r.headers.get("access-control-allow-origin"),origin);
    assert.deepEqual(await check(r,200),{caseId:i,requestId:input.requestId,model:"deepseek-flash",text:"Demo response."});
    const out=f.calls[i];
    assert.equal(out.url,endpoint);
    assert.equal(out.method,"POST");
    assert.equal(out.auth && out.separate,true);
    assert.equal(out.type,"application/json");
    assert.equal(out.payload.model,"deepseek-flash");
    assert.equal(out.payload.top_p,0.6);
    assert.equal(out.payload.max_tokens,256);
    assert.deepEqual(Object.keys(out.payload).sort(),["logprobs","max_tokens","model","prompt","stop","stream","top_p"]);
    assert.equal(out.payload.stream,false);
    assert.equal(out.payload.prompt,ref[i]);
    assert.equal(out.payload.logprobs,5);
    assert.deepEqual(out.payload.stop,["\n"]);
    assert.equal("tools" in out.payload,false);
  }
  assert.equal(f.calls.length,8);assert.ok(f.checks.length===8&&f.checks.every(x=>x.separate));
});
test("twelve simultaneous clicks with identical request ID cause one simulated call",async t=>{
  const f=setup(t);
  const req=sample();
  const responses=await Promise.all(Array.from({length:12},()=>f.request(req)));
  assert.equal(responses.filter(r=>r.status===200).length,1);
  assert.equal(responses.filter(r=>r.status===409).length,11);
  assert.equal(f.calls.length,1);
});
test("32 distinct verified requests have no shared class quota",async t=>{
  const f=setup(t,{rate:limited});
  const results=await Promise.all(Array.from({length:32},()=>f.request()));
  for(const r of results) await check(r,200);
  assert.equal(f.calls.length,32);
});
test("Pro is independently verified and an old ID expires after one day",async t=>{
  const f=setup(t,{rate:limited,clockStep:86_400_100});
  const input=sample(5,"deepseek-v4-pro");
  await check(await f.request({...input,model:"deepseek-flash"}),403);
  assert.equal((await check(await f.request(input),200)).model,"deepseek-v4-pro");
  assert.equal(f.calls[0].payload.model,"deepseek-v4-pro");
  await check(await f.request(input),200);
  assert.equal(f.calls.length,2);
});
test("no redirects, retries, debugging payloads, secrets, incomplete answers or oversized upstream bodies",async t=>{
  const replies=[
    ({token})=>new MockResponse(token,{status:401}),
    ()=>new MockResponse(null,{status:307,headers:{Location:"https://redirect.invalid/"}}),
    ()=>new MockResponse("not JSON",{headers:{"Content-Type":"application/json"}}),
    ()=>MockResponse.json({choices:[{finish_reason:"length",text:"partial"}]}),
    ()=>answer("<think>private"),
    ()=>answer("first\nsecond"),
    ({code})=>answer(code),
    ({token})=>answer(token),
    ()=>answer("x".repeat(270000)),
    ()=>MockResponse.json({error:{message:"vendor-private-error"}}),
    ()=>new MockResponse(null,{status:429}),
    ()=>new MockResponse(null,{status:400}),
    ()=>new MockResponse(null,{status:402}),
    ()=>new MockResponse(null,{status:422}),
    ()=>new MockResponse(null,{status:403})
  ];
  const f=setup(t,{clockStep:61_000,rate:limited,reply:ctx=>replies[ctx.number-1](ctx)});
  for (const [i] of replies.entries()) {
    const req=sample();
    const r=await f.request(req), data=await check(r,502);
    const expected=["model_access","model_unavailable","model_unavailable","answer_truncated",
      "no_answer","no_answer","no_answer","no_answer","model_unavailable","no_answer",
      "model_busy","model_parameters","model_quota","model_parameters","model_access"];
    assert.equal(data.error,expected[i]);
    assert.deepEqual(Object.keys(data),["error"]);
    assert.equal(f.calls.length,i+1);
    await check(await f.request(req),409,"duplicate");
    assert.equal(f.calls.length,i+1);
  }
});

test("Siteverify must match the host, action, request ID and case. Unavailable validation fails closed",async t=>{
  const changes=[{success:false},{hostname:"other.github.io"},{action:"other"},{cdata:"other"},{success:"true"},{hostname:null}];
  let i=0;
  const f=setup(t,{verifyReply:result=>i<changes.length?MockResponse.json({...result,...changes[i++]}):new MockResponse(null,{status:502})});
  for(let n=0;n<changes.length+1;n++) await check(await f.request(),403,"verification_failed");
  assert.equal(f.calls.length,0);
});
test("a valid challenge bound to one choice cannot authorize another input",async t=>{
  const f=setup(t);
  const original=sample();
  await check(await f.request({...original,caseId:3}),403,"verification_failed");
  await check(await f.request({...sample(),verification:original.verification}),403,"verification_failed");
  await check(await f.request({...original,verification:"a".repeat(2049)}),400,"invalid_request");
  assert.equal(f.calls.length,0);
  await check(await f.request(original),200);
  assert.equal(f.calls.length,1);
});
