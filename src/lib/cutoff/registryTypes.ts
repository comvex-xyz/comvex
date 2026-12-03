/* Plain shapes of ComvexCutoffRegistry's Policy and Report structs (bigints as strings/numbers), shared by server and browser. */

export type ChainPolicy = { id: number; feed: string; maxAge: number; feedDecimals: number; createdAt: number; author: string };

export type ChainReport = {
  id: number;
  policyId: number;
  caseCount: number;
  mode: number;
  acceptedBits: number;
  expectedBits: number;
  onChainCode: boolean;
  liveRan: boolean;
  liveAccepted: boolean;
  liveExpected: boolean;
  target: string;
  recordedAt: number;
  reporter: string;
  chainBlock: number;
  roundId: string;
  roundUpdatedAt: number;
  liveAge: number;
  codeHash: string;
  callDataHash: string;
  reportHash: string;
  offsets: number[];
  passed: boolean;
};

type RawPolicy = { feed: string; maxAge: number; feedDecimals: number; createdAt: bigint; author: string };
type RawReport = {
  policyId: bigint;
  caseCount: number;
  mode: number;
  acceptedBits: number;
  expectedBits: number;
  onChainCode: boolean;
  liveRan: boolean;
  liveAccepted: boolean;
  liveExpected: boolean;
  target: string;
  recordedAt: bigint;
  reporter: string;
  chainBlock: bigint;
  roundId: bigint;
  roundUpdatedAt: bigint;
  liveAge: bigint;
  codeHash: string;
  callDataHash: string;
  reportHash: string;
  offsetsPacked: bigint;
};

export function policyFromChain(id: number, p: RawPolicy): ChainPolicy {
  return { id, feed: p.feed, maxAge: Number(p.maxAge), feedDecimals: Number(p.feedDecimals), createdAt: Number(p.createdAt), author: p.author };
}

/** Same rule as the contract's passed(): every case as expected, and the live case when it ran. */
export const passedOf = (r: Pick<ChainReport, "acceptedBits" | "expectedBits" | "liveRan" | "liveAccepted" | "liveExpected">) => r.acceptedBits === r.expectedBits && (!r.liveRan || r.liveAccepted === r.liveExpected);

export function reportFromChain(id: number, r: RawReport, offsets: readonly number[]): ChainReport {
  const out = {
    id,
    policyId: Number(r.policyId),
    caseCount: Number(r.caseCount),
    mode: Number(r.mode),
    acceptedBits: Number(r.acceptedBits),
    expectedBits: Number(r.expectedBits),
    onChainCode: r.onChainCode,
    liveRan: r.liveRan,
    liveAccepted: r.liveAccepted,
    liveExpected: r.liveExpected,
    target: r.target,
    recordedAt: Number(r.recordedAt),
    reporter: r.reporter,
    chainBlock: Number(r.chainBlock),
    roundId: r.roundId.toString(),
    roundUpdatedAt: Number(r.roundUpdatedAt),
    liveAge: Number(r.liveAge),
    codeHash: r.codeHash,
    callDataHash: r.callDataHash,
    reportHash: r.reportHash,
    offsets: offsets.map(Number),
    passed: false,
  };
  out.passed = passedOf(out);
  return out;
}
