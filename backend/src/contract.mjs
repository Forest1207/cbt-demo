export const MODEL = "intern-s2";
export const ENDPOINT = "https://discovery-api.intern-ai.org.cn/v1/chat/completions";
export const PAGES_ORIGIN = "https://forest1207.github.io";
export const INSTRUCTION = "Complete the last Rational Response in the same style as the examples. Return only one concise English reframe in the first person, without a heading, explanation, or analysis.";
export const MAX_TOKENS = 2048;

export function payload(prompt) {
  return {
    model: MODEL,
    messages: [
      { role: "system", content: INSTRUCTION },
      { role: "user", content: prompt }
    ],
    top_p: 0.6,
    chat_template_kwargs: {enable_thinking:false},
    max_tokens: MAX_TOKENS,
    stream: false
  };
}
