// SPDX-License-Identifier: MIT
// Boundary test for ComvexGenEthUsd60Cutoff: 59 s and 60 s after the round are accepted, 61 s is refused.
// Without a fork the feed is replaced by a stand-in at the same address. On a Robinhood Chain fork the real feed's latest
// round is used and only the block time moves:
//   forge test --match-contract ComvexGenEthUsd60CutoffTest --fork-url https://rpc.mainnet.chain.robinhood.com --evm-version cancun -vv
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {ComvexGenEthUsd60Cutoff, ComvexGenEthUsd60CutoffGuard, IComvexGenEthUsd60Feed} from "../../src/generated/ComvexGenEthUsd60Cutoff.sol";

/// @notice Stand-in feed with one settable round, used only when the test does not run on a fork.
contract ComvexGenEthUsd60StepFeed {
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

contract ComvexGenEthUsd60CutoffTest is Test {
    ComvexGenEthUsd60CutoffGuard internal guard;
    uint256 internal roundTime;

    function setUp() public {
        guard = new ComvexGenEthUsd60CutoffGuard();
        if (block.chainid == 4663 && ComvexGenEthUsd60Cutoff.FEED.code.length > 0) {
            (,,, roundTime,) = IComvexGenEthUsd60Feed(ComvexGenEthUsd60Cutoff.FEED).latestRoundData();
            emit log_named_uint("fork: real round updatedAt", roundTime);
        } else {
            roundTime = 1_000_000;
            vm.etch(ComvexGenEthUsd60Cutoff.FEED, address(new ComvexGenEthUsd60StepFeed()).code);
            ComvexGenEthUsd60StepFeed(ComvexGenEthUsd60Cutoff.FEED).set(1, roundTime);
        }
    }

    function _at(uint256 offset) internal {
        vm.warp(roundTime + offset);
    }

    function test_AcceptsOneSecondBeforeCutoff() public {
        _at(59);
        (, uint256 updatedAt) = guard.readFresh();
        assertEq(updatedAt, roundTime);
    }

    function test_AcceptsAtCutoff() public {
        _at(60);
        guard.readFresh();
    }

    function test_RefusesOneSecondAfterCutoff() public {
        _at(61);
        vm.expectRevert(abi.encodeWithSelector(ComvexGenEthUsd60Cutoff.StalePrice.selector, 61, 60));
        guard.readFresh();
    }

    function testFuzz_RuleHoldsForAnyAge(uint32 offset) public {
        uint256 o = bound(uint256(offset), 0, 180);
        _at(o);
        if (o <= 60) {
            guard.readFresh();
        } else {
            vm.expectRevert(abi.encodeWithSelector(ComvexGenEthUsd60Cutoff.StalePrice.selector, o, 60));
            guard.readFresh();
        }
    }
}
