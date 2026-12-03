/* Reason bits of ComvexCutoffRegistry (checkPolicy / checkReport), mirrored from contracts/src/ComvexCutoffRegistry.sol. */
export const REASONS = [
  { bit: 0, name: "R_FEED_NO_CODE", text: "There is no contract at the feed address" },
  { bit: 1, name: "R_FEED_UNREADABLE", text: "The feed does not answer latestRoundData() and decimals() like a price feed" },
  { bit: 2, name: "R_MAX_AGE_RANGE", text: "Maximum age must be 1 second to 7 days" },
  { bit: 3, name: "R_LABEL_LONG", text: "Label longer than 64 bytes" },
  { bit: 4, name: "R_NO_POLICY", text: "No policy with this number" },
  { bit: 5, name: "R_CASES_RANGE", text: "A report needs 1 to 8 cases" },
  { bit: 6, name: "R_OFFSET_RANGE", text: "A case is more than 30 days after the round" },
  { bit: 7, name: "R_EXTRA_BITS", text: "Results given for cases that do not exist" },
  { bit: 8, name: "R_BAD_MODE", text: "Unknown verdict mode" },
  { bit: 9, name: "R_CALL_SIZE", text: "Call data must be 4 to 2,048 bytes" },
  { bit: 10, name: "R_TARGET_NO_CODE", text: "There is no contract at the target address" },
  { bit: 11, name: "R_CODE_MISMATCH", text: "The target's code hash on chain is not the one in the report" },
  { bit: 12, name: "R_ZERO_HASH", text: "Report hash or code hash is empty" },
  { bit: 13, name: "R_ROUND_UNKNOWN", text: "The feed does not know this round, or it is stamped in the future" },
] as const;

export function reasonsOf(bits: bigint) {
  return REASONS.filter((r) => (bits >> BigInt(r.bit)) & 1n);
}
