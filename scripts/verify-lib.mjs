// Checks behind `npm run verify-deployment` (pure: the caller passes the RPC function, so the rules are unit tested).
//
// How it decides that addresses run this repository's COMVEX contracts:
//   - Neither contract has constructor arguments or immutables, so the runtime code at each address must equal this build's
//     runtime byte for byte, and each creation transaction's input must equal this build's creation code byte for byte.
//   - Each contract must also answer a read the way this code does (it behaves, not only looks right).
export const CHAIN_ID = 4663;
export const NAMES = { registry: "ComvexCutoffRegistry", gate: "ComvexPriceGate" };
const SEL_POLICY_COUNT = "0xde54d429"; // policyCount()
const SEL_MAX_CASES = "0xe9eea43f"; // MAX_CASES()
// isFresh(address,uint256) with feed = the zero address: a call to an address without code reverts.
const GATE_PROBE = "0xffcfa799";

const isAddr = (a) => typeof a === "string" && /^0x[0-9a-fA-F]{40}$/.test(a);
const isTx = (h) => typeof h === "string" && /^0x[0-9a-fA-F]{64}$/.test(h);
const isHex = (h) => typeof h === "string" && /^0x[0-9a-fA-F]*$/.test(h);
const same = (a, b) => String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();

/** input: { registry, registryTx, gate, gateTx, rpc, ART, selectors? }. Returns { ok, lines }. */
export async function verifyDeployment({ registry, registryTx, gate, gateTx, rpc, ART }) {
  const lines = [];
  let failed = false;
  const ok = (m) => lines.push(`OK   ${m}`);
  const fail = (m) => {
    failed = true;
    lines.push(`FAIL ${m}`);
  };
  const done = () => ({ ok: !failed, lines });

  try {
    const id = await rpc("eth_chainId", []);
    if (Number(BigInt(id)) !== CHAIN_ID) {
      fail(`chain id ${id}, expected ${CHAIN_ID}`);
      return done();
    }
    ok(`chain id ${CHAIN_ID} (Robinhood Chain)`);
  } catch (e) {
    fail(`chain id unreadable: ${e.message}`);
    return done();
  }
  const pairs = [
    ["registry", registry, registryTx],
    ["gate", gate, gateTx],
  ];
  for (const [key, address, tx] of pairs) {
    const name = NAMES[key];
    if (!isAddr(address)) {
      fail(`${name}: give --${key} <address>`);
      continue;
    }
    try {
      const c = await rpc("eth_getCode", [address, "latest"]);
      if (!isHex(c) || c.length <= 2) throw new Error(`no code at ${address}`);
      if (String(c).toLowerCase() === ART[name].runtime.toLowerCase()) ok(`${name} at ${address}: runtime matches this build byte for byte`);
      else fail(`${name} at ${address}: runtime differs from this build`);
    } catch (e) {
      fail(`${name}: ${e.message}`);
    }
    try {
      if (key === "registry") {
        const [n, m] = await Promise.all([rpc("eth_call", [{ to: address, data: SEL_POLICY_COUNT }, "latest"]), rpc("eth_call", [{ to: address, data: SEL_MAX_CASES }, "latest"])]);
        if (isHex(n) && n.length === 66 && isHex(m) && BigInt(m) === 8n) ok(`policyCount() = ${BigInt(n)}, MAX_CASES() = 8`);
        else fail("policyCount() / MAX_CASES() did not answer as expected");
      } else {
        let reverted = false;
        try {
          await rpc("eth_call", [{ to: address, data: GATE_PROBE + "0".repeat(128) }, "latest"]);
        } catch {
          reverted = true;
        }
        if (reverted) ok("isFresh(address(0), 0) reverts as this code does (no feed at the zero address)");
        else fail("isFresh(address(0), 0) answered; this code reverts there");
      }
    } catch (e) {
      fail(`${name}: views unreadable: ${e.message}`);
    }
    if (!isTx(tx)) {
      fail(`${name}: no valid creation tx given; runtime alone is not a full match`);
      continue;
    }
    try {
      const [t, rc] = await Promise.all([rpc("eth_getTransactionByHash", [tx]), rpc("eth_getTransactionReceipt", [tx])]);
      const want = ART[name].creation.toLowerCase();
      if (!t || !rc) fail(`${name}: creation tx ${tx} not found`);
      else if (rc.status !== "0x1") fail(`${name}: creation tx failed`);
      else if (!same(rc.contractAddress, address)) fail(`${name}: tx created ${rc.contractAddress}, not ${address}`);
      else if (t.to) fail(`${name}: tx has a recipient, not a deployment`);
      else if (String(t.input).toLowerCase() === want) ok(`${name}: creation input is exactly this build's creation code (no constructor arguments)`);
      else fail(`${name}: creation input differs from this build`);
    } catch (e) {
      fail(`${name}: creation tx unreadable: ${e.message}`);
    }
  }
  return done();
}
