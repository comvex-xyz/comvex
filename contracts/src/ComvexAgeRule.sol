// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title ComvexAgeRule
/// @notice The one rule COMVEX tests: a price is usable while its age is at most the policy's maximum age.
///         age = block time - the round's updatedAt. A round stamped in the future (updatedAt > block time) has no
///         age; callers treat it as unusable.
library ComvexAgeRule {
    /// @notice Age of a round at `nowTs`, and whether the round is stamped after `nowTs`.
    function ageOf(uint256 updatedAt, uint256 nowTs) internal pure returns (uint256 age, bool future) {
        if (updatedAt > nowTs) return (0, true);
        return (nowTs - updatedAt, false);
    }

    /// @notice True when a price of this age may be used under `maxAge` (inclusive: age == maxAge is accepted).
    function accepts(uint256 age, uint256 maxAge) internal pure returns (bool) {
        return age <= maxAge;
    }

    /// @notice Expected verdicts for a list of offsets (seconds after updatedAt): bit i set = case i should be accepted.
    function expectedBits(uint32[] memory offsets, uint256 maxAge) internal pure returns (uint16 bits) {
        for (uint256 i = 0; i < offsets.length; i++) {
            if (accepts(offsets[i], maxAge)) bits |= uint16(1 << i);
        }
    }

    /// @notice Packs up to eight offsets into one word, 32 bits each, case 0 in the lowest bits.
    function pack(uint32[] memory offsets) internal pure returns (uint256 packed) {
        for (uint256 i = 0; i < offsets.length; i++) {
            packed |= uint256(offsets[i]) << (32 * i);
        }
    }

    /// @notice Reverses pack() for `count` offsets.
    function unpack(uint256 packed, uint256 count) internal pure returns (uint32[] memory offsets) {
        offsets = new uint32[](count);
        for (uint256 i = 0; i < count; i++) {
            offsets[i] = uint32(packed >> (32 * i));
        }
    }
}
