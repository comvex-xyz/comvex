// Writes the generator's output for FIXTURE into contracts/ so forge compiles and runs it. `npm test` checks it stays identical.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { FIXTURE, generate } from "../src/lib/cutoff/generate";

const out = generate(FIXTURE);
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "contracts");
for (const [rel, text] of [[out.guardFile.replace("src/", "src/generated/"), out.guard], [out.testFile.replace("test/", "test/generated/"), out.test]]) {
  const p = join(root, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, text);
  console.log("wrote", rel);
}
