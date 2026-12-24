// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/// @title IRandomnessAdapter
/// @notice Boundary between an InkSpin machine and a randomness provider.
/// @dev The provider MUST be asynchronous: `requestRandomness` returns an id and the word is
///      delivered later, in a separate transaction, by calling `fulfillRandomness(requestId, word)`
///      on the requesting machine from this adapter's own address. Request ids MUST be unique per
///      adapter. A synchronous callback inside `requestRandomness` is rejected by the machine.
interface IRandomnessAdapter {
    /// @notice Request one random word for `msg.sender`. `msg.value` must cover `fee()`.
    function requestRandomness() external payable returns (uint256 requestId);

    /// @notice Current fee in wei charged per request.
    function fee() external view returns (uint256);
}

/// @notice Callback surface a machine exposes to its provider.
interface IRandomnessConsumer {
    function fulfillRandomness(uint256 requestId, uint256 word) external;
}
