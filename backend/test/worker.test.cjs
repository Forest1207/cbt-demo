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
  ["missing model key",{TOKENPLAN_API_KEY:""}],
  ["empty Turnstile secret",{TURNSTILE_SECRET_KEY:""}],
  ["short Turnstile secret",{TURNSTILE_SECRET_KEY:"short"}],
  ["ambiguous switch",{GENERATION_ENABLED:"true"}],
  ["shared secret for both roles",(()=>{const value=random();return {TOKENPLAN_API_KEY:value,TURNSTILE_SECRET_KEY:value}})()]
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
test("schema rejects custom cases, models, URLs, malicious extra keys, corrupt and large bodies",async t=>{
  const f=setup(t,{rate:limited});
  const s=sample();
  for (const data of [null,[],{},42,"{"," ",{...s,prompt:"example"},{...s,url:"https://example.invalid"},
    {...s,model:"other"},{...s,messages:[]},{...s,requestId:"1"},...[-1,8,"5",1.5,null,true].map(sample)]) {
    await check(await f.request(data),400,"invalid_request");
  }
  await check(await f.request("a".repeat(2401)),413,"invalid_request");
  await check(await f.request(s,{headers:{"Content-Type":"text/plain"}}),415);
  await check(await f.request(s,{headers:{"Content-Encoding":"gzip"}}),415);
  assert.equal(f.calls.length,0);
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
    assert.deepEqual(await check(r,200),{caseId:i,requestId:input.requestId,model:"intern-s2",text:"Demo response."});
    const out=f.calls[i];
    assert.equal(out.url,endpoint);
    assert.equal(out.method,"POST");
    assert.equal(out.auth && out.separate,true);
    assert.equal(out.type,"application/json");
    assert.equal(out.payload.model,"intern-s2");
    assert.equal(out.payload.top_p,0.6);
    assert.equal(out.payload.max_tokens,2048);
    assert.deepEqual(Object.keys(out.payload).sort(),["max_tokens","messages","model","stream","top_p"]);
    assert.equal(out.payload.stream,false);
    assert.equal(out.payload.messages.length,2);
    assert.equal(out.payload.messages[0].role,"system");
    assert.deepEqual(out.payload.messages[1],{role:"user",content:ref[i]});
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
test("simultaneous distinct requests respect the shared rolling minute budget",async t=>{
  const f=setup(t);
  const responses=await Promise.all(Array.from({length:12},()=>f.request()));
  assert.equal(responses.filter(r=>r.status===200).length,4);
  assert.equal(responses.filter(r=>r.status===429).length,8);
  for(const r of responses.filter(r=>r.status===429)){
    assert.ok(Number(r.headers.get("retry-after"))>0);
    await check(r,429,"class_limit");
  }
  assert.equal(f.calls.length,4);
});
test("rolling day budget, then expiry of the first slot using an isolated virtual clock",async t=>{
  const f=setup(t,{rate:limited,clockStep:3_500_000});
  for (let i=0;i<24;i++) await check(await f.request(),200);
  const r=await f.request();
  await check(r,429,"class_limit");
  assert.ok(Number(r.headers.get("retry-after"))>60);
  assert.equal(f.calls.length,24);
  await check(await f.request(),200);
  assert.equal(f.calls.length,25);
});
test("no redirects, retries, debugging payloads, secrets, incomplete answers or oversized upstream bodies",async t=>{
  const replies=[
    ({token})=>new MockResponse(token,{status:401}),
    ()=>new MockResponse(null,{status:307,headers:{Location:"https://redirect.invalid/"}}),
    ()=>new MockResponse("not JSON",{headers:{"Content-Type":"application/json"}}),
    ()=>MockResponse.json({choices:[{finish_reason:"length",message:{content:"partial"}}]}),
    ()=>answer("<think>private"),
    ()=>answer("first\nsecond"),
    ({code})=>answer(code),
    ({token})=>answer(token),
    ()=>answer("x".repeat(66000)),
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
