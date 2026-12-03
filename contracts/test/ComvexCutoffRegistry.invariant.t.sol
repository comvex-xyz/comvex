// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {ComvexCutoffRegistry} from "../src/ComvexCutoffRegistry.sol";
import {ComvexPriceGate} from "../src/ComvexPriceGate.sol";
import {ComvexTestFeed} from "./ComvexMocks.sol";

/// Random registrations, submissions (valid and not), feed updates and time moves.
contract ComvexRegistryHandler is Test {
    ComvexCutoffRegistry public reg;
    ComvexPriceGate public gate;
    ComvexTestFeed public feed;
    uint256 public submitted;
    /// First recorded fields of each report, to prove nothing changes afterwards.
    mapping(uint256 => bytes32) public fingerprint;

    constructor(ComvexCutoffRegistry r, ComvexPriceGate g, ComvexTestFeed f) {
        reg = r;
        gate = g;
        feed = f;
    }

    function register(uint32 maxAge) external {
        maxAge = uint32(bound(maxAge, 1, 7 days));
        reg.registerPolicy(address(feed), maxAge, "inv");
    }

    function tick(uint32 dt, bool newRound) external {
        vm.warp(block.timestamp + bound(dt, 0, 3 days));
        if (newRound) feed.push(int256(1e8 + (block.timestamp % 1000)), block.timestamp);
    }

    function submit(uint256 pidSeed, uint32 o0, uint32 o1, uint32 o2, uint16 bits, bool candidate) external {
        uint256 n = reg.policyCount();
        if (n == 0 || feed.latest() == 0) return;
        ComvexCutoffRegistry.Submission memory s;
        s.policyId = bound(pidSeed, 1, n);
        uint32 m = reg.getPolicy(s.policyId).maxAge;
        s.target = candidate ? address(0) : address(gate);
        s.codeHash = candidate ? keccak256(abi.encode(pidSeed)) : address(gate).codehash;
        s.callData = abi.encodeCall(ComvexPriceGate.readFresh, (address(feed), m));
        s.offsets = new uint32[](3);
        s.offsets[0] = uint32(bound(o0, 0, 30 days));
        s.offsets[1] = uint32(bound(o1, 0, 30 days));
        s.offsets[2] = uint32(bound(o2, 0, 30 days));
        s.acceptedBits = uint16(bound(bits, 0, 7));
        s.roundId = feed.latest();
        s.reportHash = keccak256(abi.encode(submitted, pidSeed));
        uint256 id = reg.submitReport(s);
        submitted++;
        ComvexCutoffRegistry.Report memory r = reg.getReport(id);
        fingerprint[id] = keccak256(abi.encode(r));
    }

    function submitBroken(uint8 which) external {
        ComvexCutoffRegistry.Submission memory s;
        s.policyId = which % 2 == 0 ? 999 : 1;
        s.target = address(gate);
        s.codeHash = keccak256("wrong");
        s.callData = hex"00";
        s.offsets = new uint32[](0);
        s.reportHash = bytes32(0);
        try reg.submitReport(s) {
            revert("a broken submission was recorded");
        } catch {}
    }
}

contract ComvexCutoffRegistryInvariantTest is Test {
    ComvexCutoffRegistry internal reg;
    ComvexPriceGate internal gate;
    ComvexTestFeed internal feed;
    ComvexRegistryHandler internal h;

    function setUp() public {
        vm.warp(1_800_000_000);
        reg = new ComvexCutoffRegistry();
        gate = new ComvexPriceGate();
        feed = new ComvexTestFeed();
        feed.push(1e8, block.timestamp);
        h = new ComvexRegistryHandler(reg, gate, feed);
        targetContract(address(h));
    }

    /// Every report is recorded once; the per-policy and per-code indexes add up to the total.
    function invariant_CountsAgree() public view {
        assertEq(reg.reportCount(), h.submitted());
        uint256 sum;
        for (uint256 p = 1; p <= reg.policyCount(); p++) sum += reg.countOfPolicy(p);
        assertEq(sum, reg.reportCount());
    }

    /// Expected verdicts are the rule applied to the stored offsets and the policy's maximum age; reports never change.
    function invariant_ExpectedBitsAndImmutability() public view {
        for (uint256 id = 1; id <= reg.reportCount(); id++) {
            ComvexCutoffRegistry.Report memory r = reg.getReport(id);
            uint32 m = reg.getPolicy(r.policyId).maxAge;
            uint32[] memory o = reg.reportOffsets(id);
            uint16 bits;
            for (uint256 i = 0; i < o.length; i++) if (o[i] <= m) bits |= uint16(1 << i);
            assertEq(r.expectedBits, bits);
            assertEq(keccak256(abi.encode(r)), h.fingerprint(id));
            if (!r.onChainCode) assertFalse(r.liveRan);
        }
    }

    function invariant_HoldsNoFunds() public view {
        assertEq(address(reg).balance, 0);
        assertEq(address(gate).balance, 0);
    }
}
