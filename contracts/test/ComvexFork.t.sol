// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {ComvexCutoffRegistry} from "../src/ComvexCutoffRegistry.sol";
import {ComvexPriceGate, IComvexFeed} from "../src/ComvexPriceGate.sol";

/// Runs against a Robinhood Chain fork (skipped otherwise):
///   forge test --match-contract Fork --fork-url <rpc> --evm-version cancun -vv
/// Real Chainlink feeds, real rounds; only the block time is moved for the boundary cases.
contract ComvexForkTest is Test {
    address internal constant ETH_USD = 0x78F3556b67E17Df817D51Ef5a990cDaF09E8d3A9;
    address internal constant NVDA_USD = 0x379EC4f7C378F34a1B47E4F3cbeBCbAC3E8E9F15;
    address internal constant BTC_USD = 0xa2c5184bF03d373Dc9dE4876eb4Bce595B460251;

    function _onRobinhood() internal view returns (bool) {
        return block.chainid == 4663;
    }

    function test_Fork_DeployGas() public {
        if (!_onRobinhood()) return;
        uint256 g0 = gasleft();
        ComvexCutoffRegistry reg = new ComvexCutoffRegistry();
        uint256 g1 = gasleft();
        ComvexPriceGate gate = new ComvexPriceGate();
        uint256 g2 = gasleft();
        emit log_named_uint("registry deploy gas (in-test)", g0 - g1);
        emit log_named_uint("gate deploy gas (in-test)", g1 - g2);
        assertLt(address(reg).code.length, 24_576);
        assertGt(address(gate).code.length, 0);
    }

    function _boundary(address feed, uint32 maxAge) internal {
        ComvexCutoffRegistry reg = new ComvexCutoffRegistry();
        ComvexPriceGate gate = new ComvexPriceGate();
        uint256 pid = reg.registerPolicy(feed, maxAge, "fork");
        (uint80 roundId,,, uint256 updatedAt,) = IComvexFeed(feed).latestRoundData();
        assertGt(updatedAt, 0);
        uint256 realNow = block.timestamp;
        emit log_named_uint("feed age at fork block (s)", realNow - updatedAt);
        uint32[] memory o = new uint32[](3);
        o[0] = maxAge - 1;
        o[1] = maxAge;
        o[2] = maxAge + 1;
        bytes memory data = abi.encodeCall(ComvexPriceGate.readFresh, (feed, maxAge));
        uint16 bits;
        for (uint256 i = 0; i < 3; i++) {
            vm.warp(updatedAt + o[i]);
            (bool ok,) = address(gate).staticcall(data);
            if (ok) bits |= uint16(1 << i);
        }
        assertEq(bits, 0x3, "59/60 accepted, 61 refused");
        vm.warp(realNow);
        ComvexCutoffRegistry.Submission memory s;
        s.policyId = pid;
        s.target = address(gate);
        s.codeHash = address(gate).codehash;
        s.callData = data;
        s.offsets = o;
        s.acceptedBits = bits;
        s.roundId = roundId;
        s.reportHash = keccak256("fork report");
        uint256 id = reg.submitReport(s);
        ComvexCutoffRegistry.Report memory r = reg.getReport(id);
        assertEq(r.roundUpdatedAt, updatedAt);
        assertTrue(r.liveRan);
        assertEq(r.liveAccepted, r.liveExpected);
        assertTrue(reg.passed(id));
        assertGt(r.chainBlock, 0);
        emit log_named_uint("report chain block (ArbSys)", r.chainBlock);
    }

    function test_Fork_EthUsdBoundary() public {
        if (!_onRobinhood()) return;
        _boundary(ETH_USD, 60);
    }

    function test_Fork_NvdaBoundary() public {
        if (!_onRobinhood()) return;
        _boundary(NVDA_USD, 60);
    }

    function test_Fork_BtcBoundaryHourPolicy() public {
        if (!_onRobinhood()) return;
        _boundary(BTC_USD, 3600);
    }

    function test_Fork_RoundHistoryIsReadable() public {
        if (!_onRobinhood()) return;
        (uint80 rid,,, uint256 t,) = IComvexFeed(ETH_USD).latestRoundData();
        (,,, uint256 tPrev,) = IComvexFeed(ETH_USD).getRoundData(rid - 1);
        assertGt(t, tPrev);
        emit log_named_uint("ETH/USD last interval (s)", t - tPrev);
    }
}
