// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/// @title SelectionLib
/// @notice The single canonical word -> index -> slot mapping used by the machine, the vector
///         generator and (re-implemented from the shared vectors) the TypeScript verifier.
library SelectionLib {
    error EmptyRange();
    error IndexOutOfRange(uint256 index, uint256 total);

    /// @notice Unbiased conversion of a 256-bit word into an index in `[0, n)`.
    /// @dev Rejection sampling with deterministic rehash (the arc4random_uniform construction):
    ///      `threshold = 2^256 mod n`, computed as `(0 - n) % n` in wrapping arithmetic. The
    ///      `threshold` lowest words are the excess values that would bias low residues, so a word
    ///      below the threshold is replaced by `keccak256(abi.encode(word))` (keccak-256 of its
    ///      32-byte big-endian encoding) and re-tested. The accepted range `[threshold, 2^256)` has a
    ///      size that is an exact multiple of `n`, hence `word % n` is uniform when the word is.
    ///      The result depends only on `(word, n)`. For n <= 10_000 a uniform word is rehashed with
    ///      probability below 2^-242. Reverts with `EmptyRange` when `n == 0`.
    function toIndex(uint256 word, uint256 n) internal pure returns (uint256) {
        if (n == 0) revert EmptyRange();
        unchecked {
            uint256 threshold = (0 - n) % n; // 2^256 mod n
            while (word < threshold) {
                word = uint256(keccak256(abi.encode(word)));
            }
            return word % n;
        }
    }

    /// @notice Walk cumulative counts in order; return the first position whose cumulative count is
    ///         strictly greater than `index`. Reverts when `index >= sum(counts)`.
    function selectSlot(uint32[] memory counts, uint256 index) internal pure returns (uint256) {
        uint256 cumulative;
        uint256 n = counts.length;
        for (uint256 i = 0; i < n; ++i) {
            cumulative += counts[i];
            if (cumulative > index) return i;
        }
        revert IndexOutOfRange(index, cumulative);
    }
}
