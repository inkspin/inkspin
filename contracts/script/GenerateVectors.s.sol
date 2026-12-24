// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Script} from "forge-std/Script.sol";
import {SelectionLib} from "../src/SelectionLib.sol";

/// @notice Writes `test/vectors/selection.json` using the Solidity implementation as the reference.
///         Run from the `contracts` directory:  forge script script/GenerateVectors.s.sol
/// @dev    No transactions are sent. The TypeScript verifier must reproduce every value.
///
///         Keys (flat):
///           seed          bytes32  keccak256("inkspin-first-press") (UTF-8 bytes)
///           initialCounts uint[]   First Press slot counts, in slot order
///           runWords      bytes32[200]  runWords[0] = keccak256(abi.encode(seed)),
///                                       runWords[i] = keccak256(abi.encode(runWords[i-1]))
///           runIndexes    uint[200]     toIndex(runWords[i], totalRemainingBeforeDraw_i)
///           runSlots      uint[200]     selectSlot(remainingCountsBeforeDraw_i, runIndexes[i])
///           rangeWords / rangeNs / rangeIndexes   toIndex(rangeWords[i], rangeNs[i]) == rangeIndexes[i]
contract GenerateVectors is Script {
    string internal constant PATH = "./test/vectors/selection.json";
    uint256 internal constant RUN = 200;

    uint256[] internal _rw;
    uint256[] internal _rn;

    function firstPressCounts() public pure returns (uint32[] memory c) {
        uint8[14] memory raw = [22, 22, 22, 22, 22, 22, 13, 13, 13, 13, 5, 5, 5, 1];
        c = new uint32[](14);
        for (uint256 i = 0; i < 14; ++i) {
            c[i] = raw[i];
        }
    }

    function seed() public pure returns (bytes32) {
        return keccak256("inkspin-first-press");
    }

    function _case(uint256 word, uint256 n) internal {
        _rw.push(word);
        _rn.push(n);
    }

    function _threshold(uint256 n) internal pure returns (uint256) {
        unchecked {
            return (0 - n) % n;
        }
    }

    function run() external {
        string memory json = build();
        vm.writeJson(json, PATH);
    }

    uint256[] internal _initial;
    bytes32[] internal _words;
    uint256[] internal _indexes;
    uint256[] internal _slots;

    function build() public returns (string memory json) {
        _buildRun();
        _buildRangeCases();
        return _serialize();
    }

    function _buildRun() internal {
        delete _initial;
        delete _words;
        delete _indexes;
        delete _slots;
        uint32[] memory counts = firstPressCounts();
        for (uint256 i = 0; i < counts.length; ++i) {
            _initial.push(counts[i]);
        }
        uint256 total = 200;
        bytes32 w = seed();
        for (uint256 d = 0; d < RUN; ++d) {
            w = keccak256(abi.encode(w));
            uint256 index = SelectionLib.toIndex(uint256(w), total);
            uint256 slot = SelectionLib.selectSlot(counts, index);
            _words.push(w);
            _indexes.push(index);
            _slots.push(slot);
            counts[slot] -= 1;
            total -= 1;
        }
    }

    function _buildRangeCases() internal {
        delete _rw;
        delete _rn;
        uint256 max = type(uint256).max;
        // n = 200: threshold 136, so 0..135 rehash
        _case(0, 200);
        _case(1, 200);
        _case(2, 200);
        _case(64, 200);
        _case(134, 200);
        _case(135, 200);
        _case(136, 200);
        _case(137, 200);
        _case(199, 200);
        _case(200, 200);
        _case(335, 200);
        _case(336, 200);
        _case(max, 200);
        _case(max - 1, 200);
        _case(max - 199, 200);
        _case(uint256(1) << 255, 200);
        // n = 1
        _case(0, 1);
        _case(1, 1);
        _case(max, 1);
        // n = 199
        uint256 t199 = _threshold(199);
        _case(0, 199);
        _case(t199 - 1, 199);
        _case(t199, 199);
        _case(t199 + 1, 199);
        _case(198, 199);
        _case(199, 199);
        _case(max, 199);
        // n = 3 (threshold 1)
        _case(0, 3);
        _case(1, 3);
        _case(2, 3);
        _case(3, 3);
        _case(max, 3);
        _case(max - 1, 3);
        // powers of two (threshold 0, never rehash)
        _case(0, 2);
        _case(max, 2);
        _case(12345, 256);
        // n = 10_000 (threshold 9_936)
        _case(0, 10_000);
        _case(9_935, 10_000);
        _case(9_936, 10_000);
        _case(max, 10_000);
        // n = 7, 14, 15, 132 and huge n
        _case(0, 7);
        _case(1, 7);
        _case(2, 7);
        _case(max, 7);
        _case(0, 14);
        _case(3, 14);
        _case(4, 14);
        _case(max, 15);
        _case(0, 132);
        _case(max, max);
        _case(0, max);
        _case(max - 1, max);
        _case(5, (uint256(1) << 255) + 1); // threshold 2^255 - 1: about half of all words rehash
        // pseudo-random words over assorted n
        bytes32 r = keccak256("inkspin-range-cases");
        for (uint256 i = 0; i < 16; ++i) {
            r = keccak256(abi.encode(r));
            _case(uint256(r), 1 + (uint256(keccak256(abi.encode(r, i))) % 200));
        }
    }

    function _serialize() internal returns (string memory json) {
        uint256 nCases = _rw.length;
        bytes32[] memory rangeWords = new bytes32[](nCases);
        string[] memory rangeNs = new string[](nCases);
        string[] memory rangeIdx = new string[](nCases);
        for (uint256 i = 0; i < nCases; ++i) {
            rangeWords[i] = bytes32(_rw[i]);
            rangeNs[i] = vm.toString(_rn[i]);
            rangeIdx[i] = vm.toString(SelectionLib.toIndex(_rw[i], _rn[i]));
        }
        string memory k = "selection";
        vm.serializeBytes32(k, "seed", seed());
        vm.serializeUint(k, "initialCounts", _initial);
        vm.serializeBytes32(k, "runWords", _words);
        vm.serializeUint(k, "runIndexes", _indexes);
        vm.serializeUint(k, "runSlots", _slots);
        vm.serializeBytes32(k, "rangeWords", rangeWords);
        // rangeNs / rangeIndexes can exceed 2^53, so they are decimal STRINGS (parse with BigInt).
        vm.serializeString(k, "rangeNs", rangeNs);
        json = vm.serializeString(k, "rangeIndexes", rangeIdx);
    }
}
