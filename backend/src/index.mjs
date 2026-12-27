import prompts, { study } from "./cases.mjs";
import { payload, PAGES_ORIGIN, ENDPOINT, MODELS, challengeData } from "./contract.mjs";
import { validID } from "./quota.mjs";
export { ClassLimit } from "./quota.mjs";

const GENERATE = "/v1/reframe";
const BODY_LIMIT = 18_432;
const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const jsonType = (s) => /^application\/json(?:\s*;\s*charset\s*=\s*"?utf-8"?)?$/i.test(s || "");

function ready(env) {
  const key=env.DEEPSEEK_API_KEY, secret=env.TURNSTILE_SECRET_KEY;
  return env.GENERATION_ENABLED==="1" && typeof key==="string" && typeof secret==="string" &&
    /^[\x21-\x7e]{16,512}$/.test(key) && /^[\x21-\x7e]{16,512}$/.test(secret) &&
    key!==secret && !!env.REQUEST_LIMIT && !!env.CLASS_LIMIT;
}
async function verified(input,env,ip,prompt) {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),7000);
  try {
    const message={secret:env.TURNSTILE_SECRET_KEY,response:input.verification};
    if(ip && ip!=="unknown") message.remoteip=ip;
    const r=await fetch(SITEVERIFY,{
      method:"POST",redirect:"manual",signal:controller.signal,
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify(message)
    });
    if (r.status!==200 || !jsonType(r.headers.get("Content-Type"))) {
      if(r.body) await r.body.cancel();
      return false;
    }
    const v=await readLimited(r,8192);
    return v.success===true && v.hostname==="forest1207.github.io" && v.action==="cbt_reframe"
      && v.cdata===await challengeData(input.caseId,input.model,input.requestId,prompt);
  }catch{return false}
  finally{clearTimeout(timer)}
}

function response(status, body, cors=false, extra={}) {
  const headers = new Headers({
    "Cache-Control":"no-store",
    "Content-Type":"application/json; charset=utf-8",
    "X-Content-Type-Options":"nosniff",
    "Referrer-Policy":"no-referrer",
    "Vary":"Origin",
    ...extra
  });
  if (cors) headers.set("Access-Control-Allow-Origin", PAGES_ORIGIN);
  return new Response(status===204 ? null : JSON.stringify(body), {status,headers});
}
function preflight(req) {
  const requested = (req.headers.get("Access-Control-Request-Headers")||"")
    .toLowerCase().split(",").map(x=>x.trim()).sort().join(",");
  if (req.headers.get("Access-Control-Request-Method")!=="POST" || requested!=="content-type")
    return response(403,{error:"denied"});
  return response(204,null,true,{
    "Access-Control-Allow-Methods":"POST",
    "Access-Control-Allow-Headers":"Content-Type",
    "Access-Control-Max-Age":"300",
    "Vary":"Origin, Access-Control-Request-Headers, Access-Control-Request-Method"
  });
}

async function readLimited(message, maxBytes) {
  if (Number(message.headers.get("Content-Length")) > maxBytes) throw new RangeError();
  if (!message.body) throw new SyntaxError();
  const reader = message.body.getReader();
  const decoder = new TextDecoder("utf-8",{fatal:true});
  let n=0, raw="";
  try {
    while (true) {
      const {done,value}=await reader.read();
      if (done) break;
      n += value.byteLength;
      if (n>maxBytes) throw new RangeError();
      raw += decoder.decode(value,{stream:true});
    }
    return JSON.parse(raw+decoder.decode());
  } catch(e) {
    try { await reader.cancel(); } catch {}
    throw e;
  } finally { reader.releaseLock(); }
}

function hasFields(value,keys) {
  return value!==null && typeof value==="object" && !Array.isArray(value)
    && Object.keys(value).sort().join(",")===keys;
}
function validText(text) {
  return typeof text==="string" && text.length>0 && text.length<=1200 && text===text.trim()
    && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\p{Cs}]/u.test(text);
}
function casePrompt(x) {
  const custom=x?.caseId===-1;
  const keys=custom?"caseId,custom,model,requestId,verification":"caseId,model,requestId,verification";
  if (!hasFields(x,keys) || !MODELS.includes(x.model) || !validID(x.requestId)
      || typeof x.verification!=="string" || !/^[\x21-\x7e]{1,2048}$/.test(x.verification)) return null;
  if(!custom) return Number.isInteger(x.caseId) && x.caseId>=0 && x.caseId<prompts.length
    ? prompts[x.caseId] : null;
  if(!hasFields(x.custom,"ids,s,t")) return null;
  const {s,t,ids}=x.custom;
  if(!validText(s)||!validText(t)||!Array.isArray(ids)||ids.length!==5||new Set(ids).size!==5 ||
     !ids.every(id=>Number.isInteger(id)&&id>=0&&id<study.items.length)) return null;
  // Retrieved indices arrive in similarity order. The study reads the five rows
  // in source order, using the first fixed selection for a new case.
  const examples=[...ids].sort((a,b)=>a-b).map((id,i)=>{
    const [situation,thought,responses]=study.items[id];
    return "Situation: "+situation+"\nDistorted Thought: "+thought+
      "\nRational Response: "+responses[study.selected[i]]+"\n\n";
  });
  return examples.join("")+"\n\nSituation: "+s+"\nDistorted Thought: "+t+"\nRational Response:";
}
function answer(data,env) {
  const ch = data?.choices?.[0], text = ch?.text;
  if (ch?.finish_reason!=="stop" || typeof text!=="string") return null;
  const line = text.replace(/^\s*<think>[\s\S]*?<\/think>\s*/i,"")
    .replace(/^\s*Rational Response:\s*/i,"").trim();
  if (!line || line.length>1200 || /[\u0000-\u001f\u007f]|<\/?(?:think|analysis|reasoning)\b/i.test(line)
      || line.includes(env.DEEPSEEK_API_KEY) || line.includes(env.TURNSTILE_SECRET_KEY)) return null;
  return line;
}

async function generate(input,env,prompt) {
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),60_000);
  try {
    const result = await fetch(ENDPOINT,{
      method:"POST",redirect:"manual",signal:controller.signal,
      headers:{"Authorization":"Bearer "+env.DEEPSEEK_API_KEY,"Content-Type":"application/json"},
      body:JSON.stringify(payload(prompt,input.model))
    });
    if (result.status!==200 || !jsonType(result.headers.get("Content-Type"))) {
      if (result.body) await result.body.cancel();
      const reason=({400:"model_parameters",422:"model_parameters",401:"model_access",
        402:"model_quota",403:"model_access",429:"model_busy"})[result.status];
      return response(502,{error:reason||"model_unavailable"},true);
    }
    const data=await readLimited(result,262_144);
    if (data?.choices?.[0]?.finish_reason==="length")
      return response(502,{error:"answer_truncated"},true);
    const text = answer(data,env);
    if (!text) return response(502,{error:"no_answer"},true);
    return response(200,{caseId:input.caseId,requestId:input.requestId,model:input.model,text},true);
  } catch {
    return controller.signal.aborted
      ? response(504,{error:"timeout"},true)
      : response(502,{error:"model_unavailable"},true);
  } finally { clearTimeout(timer); }
}

async function route(req,env) {
  const url = new URL(req.url);
  const origin = req.headers.get("Origin");
  const allowed = origin===PAGES_ORIGIN;
  if (url.protocol!=="https:" || url.search || url.hash) return response(400,{error:"invalid_url"});
  if (url.pathname==="/health" && req.method==="GET") {
    return response(200,{ok:true,enabled:ready(env)},allowed);
  }
  if (url.pathname!==GENERATE) return response(404,{error:"not_found"});
  if (!allowed) return response(403,{error:"denied"});
  if (req.method==="OPTIONS") return preflight(req);
  if (req.method!=="POST") return response(405,{error:"method"},true,{"Allow":"POST, OPTIONS"});
  if (!ready(env)) return response(503,{error:"disabled"},true);
  if (!jsonType(req.headers.get("Content-Type")) || req.headers.has("Content-Encoding"))
    return response(415,{error:"json_required"},true);
  const peer = req.headers.get("CF-Connecting-IP")||"unknown";
  const {success} = await env.REQUEST_LIMIT.limit({key:"class:"+peer});
  if (!success) return response(429,{error:"rate_limited"},true,{"Retry-After":"60"});
  let input;
  try { input = await readLimited(req,BODY_LIMIT); }
  catch(e) { return response(e instanceof RangeError ? 413 : 400,{error:"invalid_request"},true); }
  const prompt=casePrompt(input);
  if (!prompt) return response(400,{error:"invalid_request"},true);
  if (!(await verified(input,env,peer,prompt))) return response(403,{error:"verification_failed"},true);
  const quota = env.CLASS_LIMIT.get(env.CLASS_LIMIT.idFromName("cbt-classroom"));
  const grant = await quota.reserve(input.requestId);
  if (grant.status===409) return response(409,{error:"duplicate"},true);
  if (grant.status!==200) return response(503,{error:"disabled"},true);
  return generate(input,env,prompt);
}
export default {
  async fetch(req,env) {
    try { return await route(req,env); }
    catch { return response(503,{error:"unavailable"},req.headers.get("Origin")===PAGES_ORIGIN); }
  }
};
