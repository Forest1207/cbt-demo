export const MODEL = "deepseek-flash";
export const MODELS = Object.freeze([MODEL,"deepseek-v4-pro"]);
export const ENDPOINT = "https://api.deepseek.com/beta/completions";
export const PAGES_ORIGIN = "https://forest1207.github.io";

// Shared with the browser build. The widget never receives case text.
export async function challengeData(caseId,model,requestId,prompt) {
  if (caseId!==-1) return "case_"+caseId+"_"+model+"_"+requestId;
  const bytes=new TextEncoder().encode(JSON.stringify([requestId,model,prompt]));
  const hash=await crypto.subtle.digest("SHA-256",bytes);
  return "custom_"+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");
}
export function payload(prompt,model=MODEL) {
  if(!MODELS.includes(model)) throw new TypeError("Unsupported model");
  return {model,prompt,max_tokens:256,top_p:0.6,logprobs:5,stop:["\n"],stream:false};
}
