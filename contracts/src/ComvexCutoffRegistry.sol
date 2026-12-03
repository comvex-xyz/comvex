// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ComvexAgeRule} from "./ComvexAgeRule.sol";

/// @notice Robinhood Chain (Arbitrum Nitro) precompile for the L2 block number; block.number there is the L1 number.
interface IComvexArbSys {
    function arbBlockNumber() external view returns (uint256);
}

/// @title ComvexCutoffRegistry
/// @notice Public record of price cutoff policies and the boundary reports run against them on Robinhood Chain.
///
///  A POLICY is a feed and a maximum age in seconds. A REPORT says how one piece of code behaved at chosen ages of that
///  feed's data (for example maxAge - 1, maxAge and maxAge + 1 seconds after the round's updatedAt): bit i of
///  acceptedBits is set when case i was accepted (the call did not revert, or returned true in bool mode).
///
///  What this contract checks itself, at the moment a report is recorded:
///  - the policy exists; the expected verdict of every case (age <= maxAge), computed here, not supplied;
///  - the round the cases were run on exists on the feed, and its updatedAt (read from the feed, not supplied);
///  - for code on chain: the target's code hash equals the hash in the report (so a report names one code version);
///  - the LIVE case: it calls the target itself with the report's call data at the current block and records whether
///    the target accepted, the live age of the feed and what the rule expects. Nobody can supply that result.
///  What it cannot check: the boundary cases need a block time that is not the current one, so they are run off chain
///  with eth_call block overrides and their results (acceptedBits) are the reporter's statement. Anyone can repeat them
///  with the stored round, call data and offsets; the report hash commits to the full report file.
///
///  Roles: anyone may register a policy or record a report (the reporter is msg.sender, stored). Nothing can be edited
///  or deleted afterwards, by anyone. No owner, no admin, no fee, no pause, no upgrade, and the contract holds no funds.
contract ComvexCutoffRegistry {
    // ------------------------------------------------------------------ limits
    uint32 public constant MIN_MAX_AGE = 1;
    uint32 public constant MAX_MAX_AGE = 7 days;
    uint256 public constant MAX_CASES = 8;
    uint32 public constant MAX_OFFSET = 30 days;
    uint256 public constant MIN_CALL_BYTES = 4;
    uint256 public constant MAX_CALL_BYTES = 2048;
    uint256 public constant MAX_LABEL_BYTES = 64;
    /// @notice Gas given to each feed read and to the live call of a target (callers pay; a target cannot use more).
    uint256 public constant FEED_GAS = 150_000;
    uint256 public constant TARGET_GAS = 500_000;

    uint8 public constant MODE_REVERT = 0; // accepted = the call did not revert
    uint8 public constant MODE_BOOL = 1; // accepted = the call did not revert and its first return word is non-zero

    address internal constant ARBSYS = address(100);

    // ------------------------------------------------------------------ reason bits (mirrored in src/lib/cutoff/reasons.ts)
    uint256 public constant R_FEED_NO_CODE = 1 << 0;
    uint256 public constant R_FEED_UNREADABLE = 1 << 1;
    uint256 public constant R_MAX_AGE_RANGE = 1 << 2;
    uint256 public constant R_LABEL_LONG = 1 << 3;
    uint256 public constant R_NO_POLICY = 1 << 4;
    uint256 public constant R_CASES_RANGE = 1 << 5;
    uint256 public constant R_OFFSET_RANGE = 1 << 6;
    uint256 public constant R_EXTRA_BITS = 1 << 7;
    uint256 public constant R_BAD_MODE = 1 << 8;
    uint256 public constant R_CALL_SIZE = 1 << 9;
    uint256 public constant R_TARGET_NO_CODE = 1 << 10;
    uint256 public constant R_CODE_MISMATCH = 1 << 11;
    uint256 public constant R_ZERO_HASH = 1 << 12;
    uint256 public constant R_ROUND_UNKNOWN = 1 << 13;

    // ------------------------------------------------------------------ storage
    struct Policy {
        address feed;
        uint32 maxAge;
        uint8 feedDecimals;
        uint64 createdAt;
        address author;
    }

    struct Report {
        uint64 policyId;
        uint8 caseCount;
        uint8 mode;
        uint16 acceptedBits;
        uint16 expectedBits;
        bool onChainCode; // false = candidate code run from bytecode before deployment (hash stated by the reporter)
        bool liveRan;
        bool liveAccepted;
        bool liveExpected;
        address target; // zero for candidate code
        uint64 recordedAt;
        address reporter;
        uint64 chainBlock;
        uint80 roundId;
        uint64 roundUpdatedAt;
        uint64 liveAge;
        bytes32 codeHash;
        bytes32 callDataHash;
        bytes32 reportHash;
        uint256 offsetsPacked;
    }

    struct Submission {
        uint256 policyId;
        address target; // zero for candidate code
        bytes32 codeHash; // must equal target.codehash when target is set
        bytes callData;
        uint8 mode;
        uint32[] offsets; // seconds after the round's updatedAt, one per case
        uint16 acceptedBits;
        uint80 roundId; // round the boundary cases were run on
        bytes32 reportHash;
    }

    Policy[] internal _policies;
    Report[] internal _reports;
    mapping(uint256 => uint256[]) internal _byPolicy;
    mapping(bytes32 => uint256[]) internal _byCode;

    // ------------------------------------------------------------------ events
    event PolicyRegistered(uint256 indexed policyId, address indexed feed, address indexed author, uint32 maxAge, uint8 feedDecimals, string label);
    event ReportRecorded(
        uint256 indexed reportId,
        uint256 indexed policyId,
        bytes32 indexed codeHash,
        address target,
        address reporter,
        uint16 acceptedBits,
        uint16 expectedBits,
        uint8 caseCount,
        bool passed,
        bytes32 reportHash
    );
    event LiveCaseRun(uint256 indexed reportId, bool accepted, bool expected, uint64 age, uint80 roundId);

    error Rejected(uint256 reasons);

    // ------------------------------------------------------------------ policies
    /// @notice Reason bits that would make registerPolicy() revert (0 = it would succeed).
    function checkPolicy(address feed, uint32 maxAge, string calldata label) public view returns (uint256 reasons) {
        if (maxAge < MIN_MAX_AGE || maxAge > MAX_MAX_AGE) reasons |= R_MAX_AGE_RANGE;
        if (bytes(label).length > MAX_LABEL_BYTES) reasons |= R_LABEL_LONG;
        if (feed.code.length == 0) {
            reasons |= R_FEED_NO_CODE;
        } else {
            (bool ok,, uint256 updatedAt) = _latest(feed);
            (bool dok,) = _decimals(feed);
            if (!ok || updatedAt == 0 || !dok) reasons |= R_FEED_UNREADABLE;
        }
    }

    /// @notice Registers a cutoff policy: prices from `feed` older than `maxAge` seconds must be refused.
    function registerPolicy(address feed, uint32 maxAge, string calldata label) external returns (uint256 policyId) {
        uint256 reasons = checkPolicy(feed, maxAge, label);
        if (reasons != 0) revert Rejected(reasons);
        (, uint8 dec) = _decimals(feed);
        policyId = _policies.length + 1;
        _policies.push(Policy({feed: feed, maxAge: maxAge, feedDecimals: dec, createdAt: uint64(block.timestamp), author: msg.sender}));
        emit PolicyRegistered(policyId, feed, msg.sender, maxAge, dec, label);
    }

    // ------------------------------------------------------------------ reports
    /// @notice Reason bits that would make submitReport() revert (0 = it would succeed).
    function checkReport(Submission calldata s) public view returns (uint256 reasons) {
        Policy memory p;
        if (s.policyId == 0 || s.policyId > _policies.length) {
            reasons |= R_NO_POLICY;
        } else {
            p = _policies[s.policyId - 1];
        }
        uint256 n = s.offsets.length;
        if (n == 0 || n > MAX_CASES) reasons |= R_CASES_RANGE;
        for (uint256 i = 0; i < n && i < MAX_CASES; i++) {
            if (s.offsets[i] > MAX_OFFSET) reasons |= R_OFFSET_RANGE;
        }
        if (n <= MAX_CASES && (uint256(s.acceptedBits) >> n) != 0) reasons |= R_EXTRA_BITS;
        if (s.mode > MODE_BOOL) reasons |= R_BAD_MODE;
        if (s.callData.length < MIN_CALL_BYTES || s.callData.length > MAX_CALL_BYTES) reasons |= R_CALL_SIZE;
        if (s.reportHash == bytes32(0) || s.codeHash == bytes32(0)) reasons |= R_ZERO_HASH;
        if (s.target != address(0)) {
            if (s.target.code.length == 0) reasons |= R_TARGET_NO_CODE;
            else if (s.target.codehash != s.codeHash) reasons |= R_CODE_MISMATCH;
        }
        if (p.feed != address(0)) {
            (bool ok, uint256 updatedAt) = _round(p.feed, s.roundId);
            if (!ok || updatedAt == 0 || updatedAt > block.timestamp) reasons |= R_ROUND_UNKNOWN;
        }
    }

    /// @notice Records a boundary report. See the contract notes for what is checked here and what is the reporter's statement.
    function submitReport(Submission calldata s) external returns (uint256 reportId) {
        uint256 reasons = checkReport(s);
        if (reasons != 0) revert Rejected(reasons);
        reportId = _store(s);
        Report storage r = _reports[reportId - 1];
        if (r.onChainCode) _recordLive(reportId, r, s);
        _byPolicy[s.policyId].push(reportId);
        _byCode[s.codeHash].push(reportId);
        emit ReportRecorded(reportId, s.policyId, s.codeHash, s.target, msg.sender, r.acceptedBits, r.expectedBits, r.caseCount, _passed(r), s.reportHash);
    }

    function _store(Submission calldata s) internal returns (uint256 reportId) {
        Policy storage p = _policies[s.policyId - 1];
        (, uint256 roundUpdatedAt) = _round(p.feed, s.roundId);
        uint32[] memory offsets = s.offsets;
        reportId = _reports.length + 1;
        Report storage r = _reports.push();
        r.policyId = uint64(s.policyId);
        r.caseCount = uint8(offsets.length);
        r.mode = s.mode;
        r.acceptedBits = s.acceptedBits;
        r.expectedBits = ComvexAgeRule.expectedBits(offsets, p.maxAge);
        r.onChainCode = s.target != address(0);
        r.target = s.target;
        r.recordedAt = uint64(block.timestamp);
        r.reporter = msg.sender;
        r.chainBlock = uint64(_chainBlock());
        r.roundId = s.roundId;
        r.roundUpdatedAt = uint64(roundUpdatedAt);
        r.codeHash = s.codeHash;
        r.callDataHash = keccak256(s.callData);
        r.reportHash = s.reportHash;
        r.offsetsPacked = ComvexAgeRule.pack(offsets);
    }

    function _recordLive(uint256 reportId, Report storage r, Submission calldata s) internal {
        (bool ran, bool accepted, bool expected, uint256 age, uint80 liveRound) = _live(_policies[s.policyId - 1], s.target, s.callData, s.mode);
        if (!ran) return;
        r.liveRan = true;
        r.liveAccepted = accepted;
        r.liveExpected = expected;
        r.liveAge = uint64(age);
        emit LiveCaseRun(reportId, accepted, expected, uint64(age), liveRound);
    }

    /// @notice Runs the live case without recording anything: what submitReport() would store for it right now.
    function liveCase(uint256 policyId, address target, bytes calldata callData, uint8 mode)
        external
        view
        returns (bool ran, bool accepted, bool expected, uint256 age, uint80 roundId)
    {
        if (policyId == 0 || policyId > _policies.length || target.code.length == 0 || mode > MODE_BOOL) return (false, false, false, 0, 0);
        return _live(_policies[policyId - 1], target, callData, mode);
    }

    // ------------------------------------------------------------------ reads
    function policyCount() external view returns (uint256) {
        return _policies.length;
    }

    function reportCount() external view returns (uint256) {
        return _reports.length;
    }

    function getPolicy(uint256 policyId) external view returns (Policy memory) {
        return _policies[policyId - 1];
    }

    function getReport(uint256 reportId) external view returns (Report memory) {
        return _reports[reportId - 1];
    }

    /// @notice Offsets of a report's cases, in case order.
    function reportOffsets(uint256 reportId) external view returns (uint32[] memory) {
        Report storage r = _reports[reportId - 1];
        return ComvexAgeRule.unpack(r.offsetsPacked, r.caseCount);
    }

    /// @notice True when every case matched the rule, the live case included when it ran.
    function passed(uint256 reportId) external view returns (bool) {
        return _passed(_reports[reportId - 1]);
    }

    function reportsOfPolicy(uint256 policyId, uint256 start, uint256 limit) external view returns (uint256[] memory) {
        return _page(_byPolicy[policyId], start, limit);
    }

    /// @notice Reports recorded for one code version (deployed or candidate), oldest first.
    function reportsOfCode(bytes32 codeHash, uint256 start, uint256 limit) external view returns (uint256[] memory) {
        return _page(_byCode[codeHash], start, limit);
    }

    function countOfCode(bytes32 codeHash) external view returns (uint256) {
        return _byCode[codeHash].length;
    }

    function countOfPolicy(uint256 policyId) external view returns (uint256) {
        return _byPolicy[policyId].length;
    }

    // ------------------------------------------------------------------ internals
    function _passed(Report memory r) internal pure returns (bool) {
        return r.acceptedBits == r.expectedBits && (!r.liveRan || r.liveAccepted == r.liveExpected);
    }

    function _page(uint256[] storage list, uint256 start, uint256 limit) internal view returns (uint256[] memory out) {
        uint256 len = list.length;
        if (start >= len || limit == 0) return new uint256[](0);
        uint256 end = start + limit > len ? len : start + limit;
        out = new uint256[](end - start);
        for (uint256 i = start; i < end; i++) out[i - start] = list[i];
    }

    function _live(Policy memory p, address target, bytes calldata callData, uint8 mode)
        internal
        view
        returns (bool ran, bool accepted, bool expected, uint256 age, uint80 roundId)
    {
        (bool ok, uint80 rid, uint256 updatedAt) = _latest(p.feed);
        if (!ok || updatedAt == 0) return (false, false, false, 0, 0);
        bool future;
        (age, future) = ComvexAgeRule.ageOf(updatedAt, block.timestamp);
        expected = !future && ComvexAgeRule.accepts(age, p.maxAge);
        roundId = rid;
        ran = true;
        accepted = _accepts(target, callData, mode);
    }

    /// @dev Calls the target with a gas cap and reads at most one return word, so a target cannot flood memory.
    function _accepts(address target, bytes calldata callData, uint8 mode) internal view returns (bool) {
        bytes memory data = callData;
        bool success;
        uint256 word;
        uint256 size;
        uint256 gasCap = TARGET_GAS;
        assembly ("memory-safe") {
            let ptr := mload(0x40)
            success := staticcall(gasCap, target, add(data, 0x20), mload(data), ptr, 0x20)
            size := returndatasize()
            word := mload(ptr)
        }
        if (!success) return false;
        if (mode == MODE_REVERT) return true;
        return size >= 32 && word != 0;
    }

    /// @dev latestRoundData() with a gas cap; ok is false when the call fails or answers short.
    function _latest(address feed) internal view returns (bool ok, uint80 roundId, uint256 updatedAt) {
        (bool success, bytes memory ret) = _call160(feed, abi.encodeWithSelector(0xfeaf968c));
        if (!success) return (false, 0, 0);
        uint256 r0;
        assembly ("memory-safe") {
            r0 := mload(add(ret, 0x20))
            updatedAt := mload(add(ret, 0x80))
        }
        if (r0 > type(uint80).max) return (false, 0, 0);
        return (true, uint80(r0), updatedAt);
    }

    /// @dev getRoundData(roundId); ok is false when the call fails or answers short.
    function _round(address feed, uint80 roundId) internal view returns (bool ok, uint256 updatedAt) {
        (bool success, bytes memory ret) = _call160(feed, abi.encodeWithSelector(0x9a6fc8f5, roundId));
        if (!success) return (false, 0);
        assembly ("memory-safe") {
            updatedAt := mload(add(ret, 0x80))
        }
        return (true, updatedAt);
    }

    function _decimals(address feed) internal view returns (bool ok, uint8 dec) {
        bytes memory data = abi.encodeWithSelector(0x313ce567);
        bool success;
        uint256 size;
        uint256 word;
        uint256 gasCap = FEED_GAS;
        assembly ("memory-safe") {
            let ptr := mload(0x40)
            success := staticcall(gasCap, feed, add(data, 0x20), mload(data), ptr, 0x20)
            size := returndatasize()
            word := mload(ptr)
        }
        if (!success || size < 32 || word > 36) return (false, 0);
        return (true, uint8(word));
    }

    /// @dev A capped staticcall that keeps the first five words of the answer (the shape of a round).
    function _call160(address feed, bytes memory data) internal view returns (bool success, bytes memory ret) {
        ret = new bytes(160);
        uint256 size;
        uint256 gasCap = FEED_GAS;
        assembly ("memory-safe") {
            success := staticcall(gasCap, feed, add(data, 0x20), mload(data), add(ret, 0x20), 160)
            size := returndatasize()
        }
        if (size < 160) success = false;
    }

    /// @dev The Robinhood Chain block number (ArbSys); block.number where the precompile does not answer (local test chains).
    function _chainBlock() internal view returns (uint256) {
        (bool ok, bytes memory ret) = ARBSYS.staticcall{gas: 20_000}(abi.encodeWithSelector(IComvexArbSys.arbBlockNumber.selector));
        if (ok && ret.length >= 32) return abi.decode(ret, (uint256));
        return block.number;
    }
}
