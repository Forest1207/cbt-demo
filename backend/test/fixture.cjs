const fs = require("node:fs");
const path = require("node:path");
const {randomBytes, randomUUID} = require("node:crypto");
const {Miniflare,Response:MockResponse} = require("miniflare");
const root = path.resolve(__dirname,"..");
const config = JSON.parse(fs.readFileSync(path.join(root,"wrangler.jsonc"),"utf8"));
const origin = "https://forest1207.github.io";
const url = "https://cbt-worker.invalid/v1/reframe";
const endpoint = "https://api.deepseek.com/beta/completions";
const sample = (caseId=5,model="deepseek-flash") => {const requestId=randomUUID();return {caseId,requestId,model,verification:"test."+caseId+"."+model+"."+requestId}};
const random = ()=>randomBytes(32).toString("base64url");
const answer = (content) => MockResponse.json({choices:[{finish_reason:"stop",text:content,logprobs:{tokens:["not-to-be-returned"]}}]});

function create({enable=true,overrides={},reply,verifyReply,clockStep=0,rate=null}={}) {
  // Ephemeral test fixtures, never read credentials or write their values.
  const code=random(),token=random(),calls=[],checks=[];
  const dir=path.join(root,"src");
  const modules=process.env.CBT_TEST_BUNDLE && !clockStep ?
    [{type:"ESModule",path:path.join(dir,"index.mjs"),contents:fs.readFileSync(process.env.CBT_TEST_BUNDLE,"utf8")}] :
    ["index","contract","cases","quota"].map(name=>{
    const file=path.join(dir,name+".mjs");
    let contents=fs.readFileSync(file,"utf8");
    if (name==="quota" && clockStep) {
      contents="let step=0;\n"+contents.replace("const now = Date.now();",
        "const now = Date.now()+step++*"+Number(clockStep)+";");
    }
    return {type:"ESModule",path:file,contents};
  });
  const mf = new Miniflare({
    modules,modulesRoot:dir,cf:false,compatibilityDate:config.compatibility_date,
    host:"127.0.0.1",port:0,verbose:false,
    bindings:{...config.vars,DEEPSEEK_API_KEY:token,TURNSTILE_SECRET_KEY:code,
       ...(enable ? {GENERATION_ENABLED:"1"} : {}),...overrides},
    durableObjects:{CLASS_LIMIT:{className:"ClassLimit",useSQLite:true}},
    ratelimits:{REQUEST_LIMIT:{simple:rate||config.ratelimits[0].simple}},
    durableObjectsPersist:false,
    outboundService:async r=>{
      // This is the only possible egress path. Nothing is forwarded.
      if (r.url==="https://challenges.cloudflare.com/turnstile/v0/siteverify"){
        const obj=await r.json();
        const parts=obj.response.split(".");
        checks.push({separate:obj.secret===code&&!r.headers.has("Authorization")&&
          Object.keys(obj).every(key=>["response","secret","remoteip"].includes(key))&&!JSON.stringify(obj).includes(token)});
        const result={success:parts[0]==="test",hostname:"forest1207.github.io",
          action:"cbt_reframe",cdata:parts[1]?.startsWith("custom_") ? parts[1] : "case_"+parts[1]+"_"+parts[2]+"_"+parts[3]};
        return verifyReply ? verifyReply(result) : MockResponse.json(result);
      }
      const event={url:r.url, method:r.method, auth:r.headers.get("Authorization")==="Bearer "+token,
        separate:!r.headers.has("Cookie")&&!r.headers.has("Origin"),
        type:r.headers.get("Content-Type"),payload:await r.json()};
      calls.push(event);
      if (event.url!==endpoint) return new MockResponse(null,{status:403});
      return reply ? reply({event,token,code,number:calls.length}) : answer("A simulated answer.");
    }
  });
  const request=(data=sample(),{at=url,method="POST",headers={},originValue=origin}={})=>{
    const h={"Content-Type":"application/json",...headers};
    if (originValue!==null) h.Origin=originValue;
    return mf.dispatchFetch(at,{method,redirect:"manual",headers:h,
      ...(method==="POST"?{body:typeof data==="string"?data:JSON.stringify(data)}:{})});
  };
  return {mf,code,token,request,calls,checks,close:()=>mf.dispose()};
}
module.exports = {create,sample,origin,url,endpoint,config,root,random,MockResponse,answer};
