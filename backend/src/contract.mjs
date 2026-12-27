export const MODEL = "deepseek-flash";
export const MODELS = Object.freeze([MODEL,"deepseek-v4-pro"]);
export const ENDPOINT = "https://api.deepseek.com/beta/completions";
export const PAGES_ORIGIN = "https://forest1207.github.io";
export function payload(prompt,model=MODEL) {
  if(!MODELS.includes(model)) throw new TypeError("Unsupported model");
  return {model,prompt,max_tokens:256,top_p:0.6,logprobs:5,stop:["\n"],stream:false};
}
