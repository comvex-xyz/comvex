// SPDX-License-Identifier: MIT
// Cutoff policy for Robinhood Chain (chain id 4663), written by the COMVEX policy page.
// Feed ETH / USD at 0x78F3556b67E17Df817D51Ef5a990cDaF09E8d3A9 (8 decimals). Documented heartbeat 86400 s.
// Rule: a price whose round is older than 60 seconds is refused (age == 60 is still accepted).
pragma solidity ^0.8.20;

interface IComvexGenEthUsd60Feed {
    function latestRoundData() external view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound);
}

/// @notice ETH / USD, maximum age 60 seconds. Call freshPrice() wherever your contract reads this feed.
library ComvexGenEthUsd60Cutoff {
    address internal constant FEED = 0x78F3556b67E17Df817D51Ef5a990cDaF09E8d3A9;
    uint256 internal constant MAX_AGE = 60;
    uint8 internal constant DECIMALS = 8;

    error StalePrice(uint256 age, uint256 maxAge);
    error FutureRound(uint256 updatedAt, uint256 blockTime);
    error EmptyRound();
    error NonPositiveAnswer(int256 answer);

    /// @notice The latest answer and its round time, or a revert that names the reason.
    function freshPrice() internal view returns (int256 answer, uint256 updatedAt) {
        (, answer,, updatedAt,) = IComvexGenEthUsd60Feed(FEED).latestRoundData();
        if (updatedAt == 0) revert EmptyRound();
        if (updatedAt > block.timestamp) revert FutureRound(updatedAt, block.timestamp);
        uint256 age = block.timestamp - updatedAt;
        if (age > MAX_AGE) revert StalePrice(age, MAX_AGE);
        if (answer <= 0) revert NonPositiveAnswer(answer);
    }
}

/// @notice Callable form of the rule. Deploy it, or compile it and paste its runtime bytecode into a COMVEX boundary run
///         (it has no constructor and no storage, so the runtime code alone behaves exactly like a deployment).
contract ComvexGenEthUsd60CutoffGuard {
    function readFresh() external view returns (int256 answer, uint256 updatedAt) {
        return ComvexGenEthUsd60Cutoff.freshPrice();
    }
}
