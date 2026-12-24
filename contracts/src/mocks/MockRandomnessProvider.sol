// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {IRandomnessAdapter, IRandomnessConsumer} from "../interfaces/IRandomnessAdapter.sol";

/// @title MockRandomnessProvider
/// @notice TEST-ONLY asynchronous randomness provider. A request returns an id; a designated
///         fulfiller later delivers an arbitrary word in a separate transaction. The fulfiller fully
///         controls the outcome, so this contract offers NO fairness and must never back a public
///         edition. `IS_MOCK()` lets deployment tooling refuse it on mainnet.
contract MockRandomnessProvider is IRandomnessAdapter {
    address public immutable fulfiller;
    uint256 public fee;
    uint256 public nextRequestId = 1;

    mapping(uint256 requestId => address) public consumerOf;
    mapping(uint256 requestId => bool) public fulfilled;

    event RandomnessRequested(uint256 indexed requestId, address indexed consumer, uint256 feePaid);
    event RandomnessFulfilled(uint256 indexed requestId, address indexed consumer, uint256 word);
    event FeeSet(uint256 fee);

    error NotFulfiller(address caller);
    error WrongFee(uint256 expected, uint256 sent);
    error UnknownRequestId(uint256 requestId);
    error AlreadyFulfilled(uint256 requestId);

    constructor(address fulfiller_, uint256 fee_) {
        fulfiller = fulfiller_;
        fee = fee_;
    }

    function IS_MOCK() external pure returns (bool) {
        return true;
    }

    function setFee(uint256 fee_) external {
        if (msg.sender != fulfiller) revert NotFulfiller(msg.sender);
        fee = fee_;
        emit FeeSet(fee_);
    }

    function requestRandomness() external payable override returns (uint256 requestId) {
        if (msg.value != fee) revert WrongFee(fee, msg.value);
        requestId = nextRequestId++;
        consumerOf[requestId] = msg.sender;
        emit RandomnessRequested(requestId, msg.sender, msg.value);
    }

    /// @notice Deliver `word` for `requestId`. Separate transaction from the request.
    function fulfill(uint256 requestId, uint256 word) external {
        if (msg.sender != fulfiller) revert NotFulfiller(msg.sender);
        address consumer = consumerOf[requestId];
        if (consumer == address(0)) revert UnknownRequestId(requestId);
        if (fulfilled[requestId]) revert AlreadyFulfilled(requestId);
        fulfilled[requestId] = true;
        IRandomnessConsumer(consumer).fulfillRandomness(requestId, word);
        emit RandomnessFulfilled(requestId, consumer, word);
    }
}
