// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {ComvexCutoffRegistry} from "../src/ComvexCutoffRegistry.sol";
import {ComvexPriceGate} from "../src/ComvexPriceGate.sol";
import {ComvexAgeRule} from "../src/ComvexAgeRule.sol";
import {
    ComvexTestFeed,
    ComvexShortFeed,
    ComvexGasBombFeed,
    ComvexLoopTarget,
    ComvexFloodTarget,
    ComvexNoCheckTarget,
    ComvexStrictTarget
} from "./ComvexMocks.sol";

contract ComvexAgeRuleHarness {
    function expectedBits(uint32[] memory o, uint256 m) external pure returns (uint16) {
        return ComvexAgeRule.expectedBits(o, m);
    }

    function pack(uint32[] memory o) external pure returns (uint256) {
        return ComvexAgeRule.pack(o);
    }

    function unpack(uint256 p, uint256 n) external pure returns (uint32[] memory) {
        return ComvexAgeRule.unpack(p, n);
    }
}

contract ComvexCutoffRegistryTest is Test {
    ComvexCutoffRegistry internal reg;
    ComvexPriceGate internal gate;
    ComvexTestFeed internal feed;
    ComvexAgeRuleHarness internal rule;
    uint256 internal constant T0 = 1_800_000_000;
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    uint80 internal round;

    function setUp() public {
        vm.warp(T0);
        reg = new ComvexCutoffRegistry();
        gate = new ComvexPriceGate();
        feed = new ComvexTestFeed();
        rule = new ComvexAgeRuleHarness();
        round = feed.push(2500e8, T0 - 10);
    }

    // ------------------------------------------------------------------ helpers
    function _offsets3(uint32 m) internal pure returns (uint32[] memory o) {
        o = new uint32[](3);
        o[0] = m - 1;
        o[1] = m;
        o[2] = m + 1;
    }

    function _gateCall(uint256 maxAge) internal view returns (bytes memory) {
        return abi.encodeCall(ComvexPriceGate.readFresh, (address(feed), maxAge));
    }

    function _policy(uint32 maxAge) internal returns (uint256 id) {
        vm.prank(alice);
        id = reg.registerPolicy(address(feed), maxAge, "ETH / USD 60 s");
    }

    function _sub(uint256 pid, address target, bytes memory data, uint16 bits) internal view returns (ComvexCutoffRegistry.Submission memory s) {
        s.policyId = pid;
        s.target = target;
        s.codeHash = target == address(0) ? keccak256("candidate") : target.codehash;
        s.callData = data;
        s.mode = 0;
        s.offsets = _offsets3(60);
        s.acceptedBits = bits;
        s.roundId = round;
        s.reportHash = keccak256("report");
    }

    // ------------------------------------------------------------------ policies
    function test_RegisterPolicy() public {
        vm.expectEmit(true, true, true, true);
        emit ComvexCutoffRegistry.PolicyRegistered(1, address(feed), alice, 60, 8, "ETH / USD 60 s");
        uint256 id = _policy(60);
        assertEq(id, 1);
        ComvexCutoffRegistry.Policy memory p = reg.getPolicy(1);
        assertEq(p.feed, address(feed));
        assertEq(p.maxAge, 60);
        assertEq(p.feedDecimals, 8);
        assertEq(p.author, alice);
        assertEq(p.createdAt, T0);
        assertEq(reg.policyCount(), 1);
    }

    function test_PolicyRefusals() public {
        assertEq(reg.checkPolicy(address(0xBEEF), 60, ""), reg.R_FEED_NO_CODE());
        assertEq(reg.checkPolicy(address(feed), 0, ""), reg.R_MAX_AGE_RANGE());
        assertEq(reg.checkPolicy(address(feed), 7 days + 1, ""), reg.R_MAX_AGE_RANGE());
        string memory long = "0123456789012345678901234567890123456789012345678901234567890123x";
        assertEq(reg.checkPolicy(address(feed), 60, long), reg.R_LABEL_LONG());
        assertEq(reg.checkPolicy(address(new ComvexShortFeed()), 60, ""), reg.R_FEED_UNREADABLE());
        assertEq(reg.checkPolicy(address(new ComvexGasBombFeed()), 60, ""), reg.R_FEED_UNREADABLE());
        ComvexTestFeed empty = new ComvexTestFeed();
        assertEq(reg.checkPolicy(address(empty), 60, ""), reg.R_FEED_UNREADABLE());
        vm.expectRevert(abi.encodeWithSelector(ComvexCutoffRegistry.Rejected.selector, reg.R_FEED_NO_CODE() | reg.R_MAX_AGE_RANGE()));
        reg.registerPolicy(address(0xBEEF), 0, "");
    }

    // ------------------------------------------------------------------ the reference gate itself
    function test_GateBoundary() public {
        uint256 u = T0 - 10;
        vm.warp(u + 59);
        gate.readFresh(address(feed), 60);
        vm.warp(u + 60);
        (, uint256 updatedAt, uint256 age) = gate.readFresh(address(feed), 60);
        assertEq(updatedAt, u);
        assertEq(age, 60);
        vm.warp(u + 61);
        vm.expectRevert(abi.encodeWithSelector(ComvexPriceGate.StalePrice.selector, 61, 60));
        gate.readFresh(address(feed), 60);
        (bool fresh, uint256 a2,) = gate.isFresh(address(feed), 60);
        assertFalse(fresh);
        assertEq(a2, 61);
    }

    function test_GateRefusesFutureEmptyAndNonPositive() public {
        feed.push(2500e8, T0 + 5);
        vm.expectRevert(abi.encodeWithSelector(ComvexPriceGate.FutureRound.selector, T0 + 5, T0));
        gate.readFresh(address(feed), 60);
        feed.push(-1, T0);
        vm.expectRevert(abi.encodeWithSelector(ComvexPriceGate.NonPositiveAnswer.selector, int256(-1)));
        gate.readFresh(address(feed), 60);
        feed.push(1, 0);
        vm.expectRevert(ComvexPriceGate.EmptyRound.selector);
        gate.readFresh(address(feed), 60);
        (bool fresh,,) = gate.isFresh(address(feed), 60);
        assertFalse(fresh);
    }

    // ------------------------------------------------------------------ reports
    function test_ReportPassesForCorrectGate() public {
        uint256 pid = _policy(60);
        ComvexCutoffRegistry.Submission memory s = _sub(pid, address(gate), _gateCall(60), 0x3);
        vm.prank(bob);
        uint256 id = reg.submitReport(s);
        assertEq(id, 1);
        ComvexCutoffRegistry.Report memory r = reg.getReport(1);
        assertEq(r.expectedBits, 0x3);
        assertEq(r.acceptedBits, 0x3);
        assertEq(r.reporter, bob);
        assertEq(r.codeHash, address(gate).codehash);
        assertEq(r.roundUpdatedAt, T0 - 10);
        assertTrue(r.onChainCode);
        assertTrue(r.liveRan);
        assertTrue(r.liveAccepted); // age 10 <= 60
        assertTrue(r.liveExpected);
        assertEq(r.liveAge, 10);
        assertEq(r.callDataHash, keccak256(_gateCall(60)));
        assertEq(r.chainBlock, block.number);
        assertTrue(reg.passed(1));
        uint32[] memory o = reg.reportOffsets(1);
        assertEq(o.length, 3);
        assertEq(o[2], 61);
        assertEq(reg.reportsOfCode(address(gate).codehash, 0, 10)[0], 1);
        assertEq(reg.reportsOfPolicy(pid, 0, 10)[0], 1);
    }

    function test_LiveCaseIsRunByTheContractNotTheReporter() public {
        uint256 pid = _policy(60);
        vm.warp(T0 - 10 + 90); // feed is 90 s old now: the live case must be a refusal, whatever the reporter says
        ComvexCutoffRegistry.Submission memory s = _sub(pid, address(gate), _gateCall(60), 0x3);
        uint256 id = reg.submitReport(s);
        ComvexCutoffRegistry.Report memory r = reg.getReport(id);
        assertTrue(r.liveRan);
        assertFalse(r.liveAccepted);
        assertFalse(r.liveExpected);
        assertEq(r.liveAge, 90);
        assertTrue(reg.passed(id)); // refusing a stale price is the expected behaviour
    }

    function test_NoCheckTargetFailsLiveAndBoundary() public {
        uint256 pid = _policy(60);
        ComvexNoCheckTarget bad = new ComvexNoCheckTarget(address(feed));
        vm.warp(T0 - 10 + 600);
        ComvexCutoffRegistry.Submission memory s = _sub(pid, address(bad), abi.encodeCall(ComvexNoCheckTarget.read, ()), 0x7);
        uint256 id = reg.submitReport(s);
        ComvexCutoffRegistry.Report memory r = reg.getReport(id);
        assertEq(r.expectedBits, 0x3);
        assertTrue(r.liveAccepted); // it accepted a 600 s old price
        assertFalse(r.liveExpected);
        assertFalse(reg.passed(id));
    }

    function test_OffByOneTargetIsCaught() public {
        uint256 pid = _policy(60);
        ComvexStrictTarget strict = new ComvexStrictTarget(address(feed), 60);
        // what an eth_call at updatedAt+59/60/61 gives for this code: accepts only 59
        uint256 u = T0 - 10;
        bytes memory data = abi.encodeCall(ComvexStrictTarget.read, ());
        uint16 bits;
        uint32[] memory o = _offsets3(60);
        for (uint256 i = 0; i < 3; i++) {
            vm.warp(u + o[i]);
            (bool ok,) = address(strict).staticcall(data);
            if (ok) bits |= uint16(1 << i);
        }
        assertEq(bits, 0x1);
        vm.warp(T0);
        uint256 id = reg.submitReport(_sub(pid, address(strict), data, bits));
        assertFalse(reg.passed(id));
    }

    function test_BoolMode() public {
        uint256 pid = _policy(60);
        ComvexCutoffRegistry.Submission memory s = _sub(pid, address(gate), abi.encodeCall(ComvexPriceGate.isFresh, (address(feed), 60)), 0x3);
        s.mode = 1;
        uint256 id = reg.submitReport(s);
        assertTrue(reg.getReport(id).liveAccepted);
        vm.warp(T0 + 100);
        (bool ran, bool accepted, bool expected, uint256 age,) = reg.liveCase(pid, address(gate), s.callData, 1);
        assertTrue(ran);
        assertFalse(accepted); // isFresh returns false without reverting; mode 0 would have counted it as accepted
        assertFalse(expected);
        assertEq(age, 110);
        (, bool acceptedRevertMode,,,) = reg.liveCase(pid, address(gate), s.callData, 0);
        assertTrue(acceptedRevertMode);
    }

    function test_CandidateCodeReport() public {
        uint256 pid = _policy(60);
        ComvexCutoffRegistry.Submission memory s = _sub(pid, address(0), _gateCall(60), 0x3);
        s.codeHash = keccak256(address(gate).code);
        uint256 id = reg.submitReport(s);
        ComvexCutoffRegistry.Report memory r = reg.getReport(id);
        assertFalse(r.onChainCode);
        assertFalse(r.liveRan);
        assertEq(r.target, address(0));
        assertTrue(reg.passed(id));
        // the deployed gate has the same runtime code hash, so its history includes the candidate report
        assertEq(reg.countOfCode(address(gate).codehash), 1);
    }

    function test_ReporterStatementCanBeWrongAndIsShownAsFailed() public {
        uint256 pid = _policy(60);
        uint256 id = reg.submitReport(_sub(pid, address(gate), _gateCall(60), 0x7));
        assertFalse(reg.passed(id));
    }

    function test_SubmitRefusals() public {
        uint256 pid = _policy(60);
        ComvexCutoffRegistry.Submission memory s = _sub(pid, address(gate), _gateCall(60), 0x3);

        s.policyId = 9;
        assertEq(reg.checkReport(s) & reg.R_NO_POLICY(), reg.R_NO_POLICY());
        s.policyId = pid;

        s.codeHash = keccak256("other");
        assertEq(reg.checkReport(s), reg.R_CODE_MISMATCH());
        s.codeHash = address(gate).codehash;

        s.target = address(0xC0FFEE);
        assertEq(reg.checkReport(s), reg.R_TARGET_NO_CODE());
        s.target = address(gate);

        s.acceptedBits = 0x8;
        assertEq(reg.checkReport(s), reg.R_EXTRA_BITS());
        s.acceptedBits = 0x3;

        s.mode = 2;
        assertEq(reg.checkReport(s), reg.R_BAD_MODE());
        s.mode = 0;

        s.callData = hex"aabbcc";
        assertEq(reg.checkReport(s), reg.R_CALL_SIZE());
        s.callData = new bytes(2049);
        assertEq(reg.checkReport(s), reg.R_CALL_SIZE());
        s.callData = _gateCall(60);

        s.reportHash = bytes32(0);
        assertEq(reg.checkReport(s), reg.R_ZERO_HASH());
        s.reportHash = keccak256("r");

        s.roundId = 77;
        assertEq(reg.checkReport(s), reg.R_ROUND_UNKNOWN());
        s.roundId = round;

        uint32[] memory none = new uint32[](0);
        s.offsets = none;
        assertEq(reg.checkReport(s) & reg.R_CASES_RANGE(), reg.R_CASES_RANGE());
        uint32[] memory nine = new uint32[](9);
        s.offsets = nine;
        assertEq(reg.checkReport(s) & reg.R_CASES_RANGE(), reg.R_CASES_RANGE());
        uint32[] memory far = new uint32[](1);
        far[0] = 30 days + 1;
        s.offsets = far;
        s.acceptedBits = 0;
        assertEq(reg.checkReport(s), reg.R_OFFSET_RANGE());

        vm.expectRevert(abi.encodeWithSelector(ComvexCutoffRegistry.Rejected.selector, reg.R_OFFSET_RANGE()));
        reg.submitReport(s);
        assertEq(reg.reportCount(), 0);
    }

    function test_FutureRoundIsUnknown() public {
        uint256 pid = _policy(60);
        uint80 fut = feed.push(1e8, T0 + 100);
        ComvexCutoffRegistry.Submission memory s = _sub(pid, address(gate), _gateCall(60), 0x3);
        s.roundId = fut;
        assertEq(reg.checkReport(s), reg.R_ROUND_UNKNOWN());
    }

    // ------------------------------------------------------------------ hostile targets
    function test_LoopingTargetFailsClosed() public {
        uint256 pid = _policy(60);
        ComvexLoopTarget t = new ComvexLoopTarget();
        uint256 id = reg.submitReport{gas: 2_000_000}(_sub(pid, address(t), abi.encodeCall(ComvexLoopTarget.check, ()), 0x0));
        ComvexCutoffRegistry.Report memory r = reg.getReport(id);
        assertTrue(r.liveRan);
        assertFalse(r.liveAccepted);
    }

    function test_FloodingTargetIsReadAsOneWord() public {
        uint256 pid = _policy(60);
        ComvexFloodTarget t = new ComvexFloodTarget();
        ComvexCutoffRegistry.Submission memory s = _sub(pid, address(t), abi.encodeCall(ComvexFloodTarget.check, ()), 0x3);
        uint256 g = gasleft();
        uint256 id = reg.submitReport(s);
        assertLt(g - gasleft(), 1_500_000);
        assertTrue(reg.getReport(id).liveAccepted);
    }

    function test_FeedBreaksAfterRegistration() public {
        uint256 pid = _policy(60);
        // the feed's code is replaced by one that burns gas: report checks fail closed, nothing reverts unexpectedly
        vm.etch(address(feed), address(new ComvexGasBombFeed()).code);
        ComvexCutoffRegistry.Submission memory s = _sub(pid, address(gate), _gateCall(60), 0x3);
        assertEq(reg.checkReport(s), reg.R_ROUND_UNKNOWN());
    }

    function test_NoEthAccepted() public {
        (bool ok,) = address(reg).call{value: 1}("");
        assertFalse(ok);
        (ok,) = address(gate).call{value: 1}("");
        assertFalse(ok);
    }

    function test_Paging() public {
        uint256 pid = _policy(60);
        for (uint256 i = 0; i < 5; i++) {
            reg.submitReport(_sub(pid, address(gate), _gateCall(60), 0x3));
        }
        uint256[] memory page = reg.reportsOfPolicy(pid, 3, 10);
        assertEq(page.length, 2);
        assertEq(page[0], 4);
        assertEq(reg.reportsOfPolicy(pid, 9, 10).length, 0);
        assertEq(reg.reportsOfPolicy(pid, 0, 0).length, 0);
        assertEq(reg.countOfPolicy(pid), 5);
    }

    // ------------------------------------------------------------------ fuzz
    function testFuzz_ExpectedBitsFollowTheRule(uint32 maxAge, uint32 a, uint32 b, uint32 c) public view {
        maxAge = uint32(bound(maxAge, 1, 7 days));
        uint32[] memory o = new uint32[](3);
        o[0] = a;
        o[1] = b;
        o[2] = c;
        uint16 bits = rule.expectedBits(o, maxAge);
        for (uint256 i = 0; i < 3; i++) {
            assertEq((bits >> i) & 1 == 1, o[i] <= maxAge);
        }
    }

    function testFuzz_PackRoundTrip(uint32[8] memory raw, uint8 n) public view {
        n = uint8(bound(n, 0, 8));
        uint32[] memory o = new uint32[](n);
        for (uint256 i = 0; i < n; i++) o[i] = raw[i];
        uint32[] memory back = rule.unpack(rule.pack(o), n);
        for (uint256 i = 0; i < n; i++) assertEq(back[i], o[i]);
    }

    function testFuzz_GateMatchesRule(uint32 age, uint32 maxAge) public {
        maxAge = uint32(bound(maxAge, 1, 7 days));
        age = uint32(bound(age, 0, 30 days));
        uint256 u = T0 - 10;
        vm.warp(u + age);
        (bool fresh,,) = gate.isFresh(address(feed), maxAge);
        assertEq(fresh, age <= maxAge);
        (bool ok,) = address(gate).staticcall(abi.encodeCall(ComvexPriceGate.readFresh, (address(feed), maxAge)));
        assertEq(ok, age <= maxAge);
    }

    function testFuzz_ReportExpectedBitsComputedOnChain(uint32 maxAge, uint32 o0, uint32 o1, uint16 claim) public {
        maxAge = uint32(bound(maxAge, 1, 7 days));
        vm.prank(alice);
        uint256 pid = reg.registerPolicy(address(feed), maxAge, "");
        ComvexCutoffRegistry.Submission memory s = _sub(pid, address(gate), _gateCall(maxAge), 0);
        uint32[] memory o = new uint32[](2);
        o[0] = uint32(bound(o0, 0, 30 days));
        o[1] = uint32(bound(o1, 0, 30 days));
        s.offsets = o;
        s.acceptedBits = uint16(bound(claim, 0, 3));
        uint256 id = reg.submitReport(s);
        ComvexCutoffRegistry.Report memory r = reg.getReport(id);
        assertEq(r.expectedBits & 1 == 1, o[0] <= maxAge);
        assertEq(r.expectedBits & 2 == 2, o[1] <= maxAge);
    }
}
