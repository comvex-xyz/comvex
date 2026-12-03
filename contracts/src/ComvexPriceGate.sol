// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ComvexAgeRule} from "./ComvexAgeRule.sol";

/// @notice The read every Chainlink-style aggregator answers.
interface IComvexFeed {
    function latestRoundData() external view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound);
    function getRoundData(uint80 roundId) external view returns (uint80, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound);
    function decimals() external view returns (uint8);
}

/// @title ComvexPriceGate
/// @notice Reference cutoff guard. It reads a feed's latest round and refuses the price when the round is older than
///         `maxAge` seconds, stamped in the future, empty or not positive. It holds nothing, has no owner and no state:
///         the same code answers every caller. COMVEX runs its boundary cases (updatedAt + maxAge - 1, + maxAge,
///         + maxAge + 1) against this contract, or against any contract a builder names.
contract ComvexPriceGate {
    error StalePrice(uint256 age, uint256 maxAge);
    error FutureRound(uint256 updatedAt, uint256 blockTime);
    error EmptyRound();
    error NonPositiveAnswer(int256 answer);

    /// @notice The latest answer when it is fresh enough; reverts with the reason otherwise.
    function readFresh(address feed, uint256 maxAge) external view returns (int256 answer, uint256 updatedAt, uint256 age) {
        (, answer,, updatedAt,) = IComvexFeed(feed).latestRoundData();
        if (updatedAt == 0) revert EmptyRound();
        bool future;
        (age, future) = ComvexAgeRule.ageOf(updatedAt, block.timestamp);
        if (future) revert FutureRound(updatedAt, block.timestamp);
        if (!ComvexAgeRule.accepts(age, maxAge)) revert StalePrice(age, maxAge);
        if (answer <= 0) revert NonPositiveAnswer(answer);
    }

    /// @notice The same rule without reverting: fresh is false wherever readFresh() would revert.
    function isFresh(address feed, uint256 maxAge) external view returns (bool fresh, uint256 age, uint256 updatedAt) {
        int256 answer;
        (, answer,, updatedAt,) = IComvexFeed(feed).latestRoundData();
        bool future;
        (age, future) = ComvexAgeRule.ageOf(updatedAt, block.timestamp);
        fresh = updatedAt != 0 && !future && answer > 0 && ComvexAgeRule.accepts(age, maxAge);
    }
}
