/* Build a fixed lookup from the eight examples that already ship with this repo.
 * Fail the build if the study prompts change. No external downloads.
 */
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";

const expected="f45ed9cefc4a01ac958e265b6908b06f834915cbe4702e36163d716e79cff2a7";
const source=process.argv[2]||fileURLToPath(new URL("../../index.html",import.meta.url));
const html=readFileSync(source,"utf8");
const section=html.match(/<script id="study-data" type="application\/json">([^]*?)<\/script>/);
assert.ok(section,"Missing study data in the site export");
const {queries}=JSON.parse(section[1]);
assert.equal(queries.length,8);
const prompts=queries.map(({prompt,s,t})=>{
  assert.ok(prompt.endsWith("Situation: "+s+"\nDistorted Thought: "+t+"\nRational Response:"));
  return prompt;
});
assert.equal(createHash("sha256").update(JSON.stringify(prompts)).digest("hex"),expected);
mkdirSync(new URL("../src/",import.meta.url),{recursive:true});
writeFileSync(new URL("../src/cases.mjs",import.meta.url),
  "// Generated from the existing site at build time. Do not edit.\nexport default "+JSON.stringify(prompts,null,2)+";\n");
console.log("Verified all 8 approved classroom and research prompts.");
