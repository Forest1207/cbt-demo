/* Verify the eight original prompts and the 300 source rows at build time.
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
const {queries,items}=JSON.parse(section[1]);
const study={items,selected:queries[0].selected};
assert.equal(items.length,300);
assert.equal(createHash("sha256").update(JSON.stringify(study)).digest("hex"),
  "106b9f5e53578ca2b5e4a0e8cd1f09bfc5aa7f6da3cd287514de1091b3e90064",
  "Source examples or selection order changed");
assert.equal(queries.length,8);
const prompts=queries.map(({prompt,s,t})=>{
  assert.ok(prompt.endsWith("Situation: "+s+"\nDistorted Thought: "+t+"\nRational Response:"));
  return prompt;
});
assert.equal(createHash("sha256").update(JSON.stringify(prompts)).digest("hex"),expected);
mkdirSync(new URL("../src/",import.meta.url),{recursive:true});
writeFileSync(new URL("../src/cases.mjs",import.meta.url),
  "// Generated at build time from public study material.\nexport const study="+
  JSON.stringify(study)+";\nexport default "+JSON.stringify(prompts,null,2)+";\n");
console.log("Verified 8 preset prompts and 300 source rows for custom input.");
