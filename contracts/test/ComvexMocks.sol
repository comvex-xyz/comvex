// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// Test doubles for the COMVEX suites. Names are prefixed so they stay unique across the workspace.

/// A Chainlink-style feed with settable rounds (phase-free round ids).
contract ComvexTestFeed {
    struct R {
        int256 answer;
        uint256 updatedAt;
    }

    mapping(uint80 => R) internal _rounds;
    uint80 public latest;
    uint8 public decimals = 8;

    function push(int256 answer, uint256 updatedAt) external returns (uint80 id) {
        id = ++latest;
        _rounds[id] = R(answer, updatedAt);
    }

    function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80) {
        R memory r = _rounds[latest];
        return (latest, r.answer, r.updatedAt, r.updatedAt, latest);
    }

    function getRoundData(uint80 id) external view returns (uint80, int256, uint256, uint256, uint80) {
        require(id != 0 && id <= latest, "No data present");
        R memory r = _rounds[id];
        return (id, r.answer, r.updatedAt, r.updatedAt, id);
    }
}

/// Answers latestRoundData with fewer bytes than a round.
contract ComvexShortFeed {
    uint8 public decimals = 8;

    fallback() external {
        assembly {
            mstore(0, 1)
            return(0, 64)
        }
    }
}

/// Burns all gas it is given in every read.
contract ComvexGasBombFeed {
    function decimals() external pure returns (uint8) {
        return 8;
    }

    function latestRoundData() external pure returns (uint80, int256, uint256, uint256, uint80) {
        uint256 x;
        while (true) {
            x++;
        }
        return (0, 0, 0, 0, 0);
    }
}

/// A target that loops forever (live case must fail closed, the transaction must still succeed).
contract ComvexLoopTarget {
    function check() external pure returns (bool) {
        uint256 x;
        while (true) {
            x++;
        }
        return true;
    }
}

/// A target that returns a very large answer.
contract ComvexFloodTarget {
    function check() external pure {
        assembly {
            return(0, 100000)
        }
    }
}

/// A target that always accepts (a guard with no age check at all: the bug COMVEX exists to catch).
contract ComvexNoCheckTarget {
    address public feed;

    constructor(address f) {
        feed = f;
    }

    function read() external view returns (int256 answer) {
        (bool ok, bytes memory ret) = feed.staticcall(abi.encodeWithSignature("latestRoundData()"));
        require(ok);
        (, answer,,,) = abi.decode(ret, (uint80, int256, uint256, uint256, uint80));
    }
}

/// A guard with an off-by-one (refuses age == maxAge), a common mistake.
contract ComvexStrictTarget {
    address public feed;
    uint256 public maxAge;

    constructor(address f, uint256 m) {
        feed = f;
        maxAge = m;
    }

    function read() external view returns (int256 answer) {
        (bool ok, bytes memory ret) = feed.staticcall(abi.encodeWithSignature("latestRoundData()"));
        require(ok);
        uint256 updatedAt;
        (, answer,, updatedAt,) = abi.decode(ret, (uint80, int256, uint256, uint256, uint80));
        require(block.timestamp - updatedAt < maxAge, "stale");
    }
}
