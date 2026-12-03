import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FIXTURE, generate, suggestName, validName } from "./generate";

const root = join(process.cwd(), "contracts");

test("the generator still writes exactly the files forge compiles and runs", () => {
  const out = generate(FIXTURE);
  assert.equal(readFileSync(join(root, out.guardFile.replace("src/", "src/generated/")), "utf8"), out.guard);
  assert.equal(readFileSync(join(root, out.testFile.replace("test/", "test/generated/")), "utf8"), out.test);
});

test("the guard carries the policy as constants and the rule as <=", () => {
  const out = generate({ name: "BtcUsdMax3600", feed: "0xa2c5184bF03d373Dc9dE4876eb4Bce595B460251", feedLabel: "BTC / USD", decimals: 8, maxAge: 3600 });
  assert.match(out.guard, /0xa2c5184bF03d373Dc9dE4876eb4Bce595B460251/);
  assert.match(out.guard, /3600/);
  assert.match(out.guard, /age > MAX_AGE/);
  assert.match(out.test, /3599/);
  assert.match(out.test, /3601/);
});

test("names and limits are checked", () => {
  assert.equal(suggestName("ETH / USD", 60), "EthUsdMax60");
  assert.equal(suggestName("NVDA (24/7)", 60), "Nvda247Max60");
  assert.equal(validName("9abc"), false);
  assert.equal(validName("Abc_d"), false);
  assert.throws(() => generate({ ...FIXTURE, maxAge: 0 }));
  assert.throws(() => generate({ ...FIXTURE, maxAge: 604_801 }));
  assert.throws(() => generate({ ...FIXTURE, feed: "0x123" as `0x${string}` }));
  assert.throws(() => generate({ ...FIXTURE, name: "has space" }));
});
