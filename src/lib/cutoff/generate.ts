/*
 * Writes the two files a builder downloads for a cutoff policy: a Solidity library + callable guard with the feed and the
 * maximum age as constants, and a Foundry test that checks the boundary (maxAge - 1, maxAge, maxAge + 1 seconds after the
 * round) against a stand-in feed, or against the real feed when run on a Robinhood Chain fork. The output is plain text;
 * the repository's own copy of one output (contracts/src/generated, contracts/test/generated) is compiled and run by
 * `forge test`, and `npm test` checks that the generator still writes exactly that copy.
 */

export type GenInput = {
  /** Identifier prefix, e.g. "EthUsd60". Letters and digits, starts with a letter. */
  name: string;
  feed: `0x${string}`;
  /** Human label of the feed, e.g. "ETH / USD". */
  feedLabel: string;
  decimals: number;
  maxAge: number;
  /** Documented heartbeat in seconds, when known. */
  heartbeat?: number;
  /** Import path of the guard file as seen from the test file. */
  importPath?: string;
};

export type GenOutput = { guardFile: string; testFile: string; guard: string; test: string; commands: string[] };

const IDENT = /^[A-Za-z][A-Za-z0-9]{0,39}$/;

export function validName(name: string) {
  return IDENT.test(name);
}

/** "Robinhood NVDA (24/7)" + 60 -> "RhNvda247Max60"; "ETH / USD" + 60 -> "EthUsdMax60". */
export function suggestName(feedLabel: string, maxAge: number) {
  const words = feedLabel
    .replace(/^Robinhood\b/i, "Rh")
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((w) => (/^\d+$/.test(w) ? w : w[0].toUpperCase() + w.slice(1).toLowerCase()));
  let base = words.join("") || "Feed";
  if (!/^[A-Za-z]/.test(base)) base = `F${base}`;
  return `${base}Max${maxAge}`.slice(0, 40);
}

/** EIP-55 checksum is applied by the caller (viem getAddress); this only checks the shape. */
function addr(a: string) {
  if (!/^0x[0-9a-fA-F]{40}$/.test(a)) throw new Error("Feed must be a 0x address.");
  return a;
}

export function generate(input: GenInput): GenOutput {
  const { name, feedLabel, decimals, maxAge } = input;
  if (!validName(name)) throw new Error("Name: letters and digits only, starting with a letter, at most 40 characters.");
  if (!Number.isInteger(maxAge) || maxAge < 1 || maxAge > 604_800) throw new Error("Maximum age must be a whole number of seconds from 1 to 604800.");
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) throw new Error("Decimals must be 0 to 36.");
  const feed = addr(input.feed);
  const label = feedLabel.replace(/[^\x20-\x7e]/g, "").slice(0, 60);
  const lib = `${name}Cutoff`;
  const guard = `${lib}Guard`;
  const iface = `I${name}Feed`;
  const stub = `${name}StepFeed`;
  const tst = `${lib}Test`;
  const guardFile = `src/${lib}.sol`;
  const testFile = `test/${lib}.t.sol`;
  const importPath = input.importPath ?? `../src/${lib}.sol`;
  const hb = input.heartbeat ? ` Documented heartbeat ${input.heartbeat} s.` : "";

  const guardSrc = `// SPDX-License-Identifier: MIT
// Cutoff policy for Robinhood Chain (chain id 4663), written by the COMVEX policy page.
// Feed ${label} at ${feed} (${decimals} decimals).${hb}
// Rule: a price whose round is older than ${maxAge} seconds is refused (age == ${maxAge} is still accepted).
pragma solidity ^0.8.20;

interface ${iface} {
    function latestRoundData() external view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound);
}

/// @notice ${label}, maximum age ${maxAge} seconds. Call freshPrice() wherever your contract reads this feed.
library ${lib} {
    address internal constant FEED = ${feed};
    uint256 internal constant MAX_AGE = ${maxAge};
    uint8 internal constant DECIMALS = ${decimals};

    error StalePrice(uint256 age, uint256 maxAge);
    error FutureRound(uint256 updatedAt, uint256 blockTime);
    error EmptyRound();
    error NonPositiveAnswer(int256 answer);

    /// @notice The latest answer and its round time, or a revert that names the reason.
    function freshPrice() internal view returns (int256 answer, uint256 updatedAt) {
        (, answer,, updatedAt,) = ${iface}(FEED).latestRoundData();
        if (updatedAt == 0) revert EmptyRound();
        if (updatedAt > block.timestamp) revert FutureRound(updatedAt, block.timestamp);
        uint256 age = block.timestamp - updatedAt;
        if (age > MAX_AGE) revert StalePrice(age, MAX_AGE);
        if (answer <= 0) revert NonPositiveAnswer(answer);
    }
}

/// @notice Callable form of the rule. Deploy it, or compile it and paste its runtime bytecode into a COMVEX boundary run
///         (it has no constructor and no storage, so the runtime code alone behaves exactly like a deployment).
contract ${guard} {
    function readFresh() external view returns (int256 answer, uint256 updatedAt) {
        return ${lib}.freshPrice();
    }
}
`;

  const testSrc = `// SPDX-License-Identifier: MIT
// Boundary test for ${lib}: ${maxAge - 1} s and ${maxAge} s after the round are accepted, ${maxAge + 1} s is refused.
// Without a fork the feed is replaced by a stand-in at the same address. On a Robinhood Chain fork the real feed's latest
// round is used and only the block time moves:
//   forge test --match-contract ${tst} --fork-url https://rpc.mainnet.chain.robinhood.com --evm-version cancun -vv
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {${lib}, ${guard}, ${iface}} from "${importPath}";

/// @notice Stand-in feed with one settable round, used only when the test does not run on a fork.
contract ${stub} {
    int256 internal _answer;
    uint256 internal _updatedAt;

    function set(int256 answer_, uint256 updatedAt_) external {
        _answer = answer_;
        _updatedAt = updatedAt_;
    }

    function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80) {
        return (1, _answer, _updatedAt, _updatedAt, 1);
    }
}

contract ${tst} is Test {
    ${guard} internal guard;
    uint256 internal roundTime;

    function setUp() public {
        guard = new ${guard}();
        if (block.chainid == 4663 && ${lib}.FEED.code.length > 0) {
            (,,, roundTime,) = ${iface}(${lib}.FEED).latestRoundData();
            emit log_named_uint("fork: real round updatedAt", roundTime);
        } else {
            roundTime = 1_000_000;
            vm.etch(${lib}.FEED, address(new ${stub}()).code);
            ${stub}(${lib}.FEED).set(1, roundTime);
        }
    }

    function _at(uint256 offset) internal {
        vm.warp(roundTime + offset);
    }

    function test_AcceptsOneSecondBeforeCutoff() public {
        _at(${maxAge - 1});
        (, uint256 updatedAt) = guard.readFresh();
        assertEq(updatedAt, roundTime);
    }

    function test_AcceptsAtCutoff() public {
        _at(${maxAge});
        guard.readFresh();
    }

    function test_RefusesOneSecondAfterCutoff() public {
        _at(${maxAge + 1});
        vm.expectRevert(abi.encodeWithSelector(${lib}.StalePrice.selector, ${maxAge + 1}, ${maxAge}));
        guard.readFresh();
    }

    function testFuzz_RuleHoldsForAnyAge(uint32 offset) public {
        uint256 o = bound(uint256(offset), 0, ${maxAge * 3});
        _at(o);
        if (o <= ${maxAge}) {
            guard.readFresh();
        } else {
            vm.expectRevert(abi.encodeWithSelector(${lib}.StalePrice.selector, o, ${maxAge}));
            guard.readFresh();
        }
    }
}
`;

  return {
    guardFile,
    testFile,
    guard: guardSrc,
    test: testSrc,
    commands: [
      "forge init cutoff-check && cd cutoff-check",
      `# save the two files as ${guardFile} and ${testFile}`,
      `forge test --match-contract ${tst} -vv`,
      `forge test --match-contract ${tst} --fork-url https://rpc.mainnet.chain.robinhood.com --evm-version cancun -vv`,
    ],
  };
}

/** The input the repository's compiled copy was written from (contracts/src/generated + contracts/test/generated). */
export const FIXTURE: GenInput = {
  name: "ComvexGenEthUsd60",
  feed: "0x78F3556b67E17Df817D51Ef5a990cDaF09E8d3A9",
  feedLabel: "ETH / USD",
  decimals: 8,
  maxAge: 60,
  heartbeat: 86400,
  importPath: "../../src/generated/ComvexGenEthUsd60Cutoff.sol",
};
