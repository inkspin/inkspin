// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Test} from "forge-std/Test.sol";
import {SelectionLib} from "../src/SelectionLib.sol";
import {GenerateVectors} from "../script/GenerateVectors.s.sol";

/// @notice Re-reads the committed shared vectors and checks them against the Solidity reference.
contract VectorsTest is Test {
    string internal constant PATH = "./test/vectors/selection.json";

    function _toIndex(uint256 w, uint256 n) external pure returns (uint256) {
        return SelectionLib.toIndex(w, n);
    }

    function test_vectorFile_runIsConsistent() public view {
        string memory json = vm.readFile(PATH);
        assertEq(vm.parseJsonBytes32(json, ".seed"), keccak256("inkspin-first-press"));

        uint256[] memory initial = vm.parseJsonUintArray(json, ".initialCounts");
        bytes32[] memory words = vm.parseJsonBytes32Array(json, ".runWords");
        uint256[] memory indexes = vm.parseJsonUintArray(json, ".runIndexes");
        uint256[] memory slots = vm.parseJsonUintArray(json, ".runSlots");

        uint8[14] memory expected = [22, 22, 22, 22, 22, 22, 13, 13, 13, 13, 5, 5, 5, 1];
        assertEq(initial.length, 14);
        uint32[] memory counts = new uint32[](14);
        uint256 total;
        for (uint256 i = 0; i < 14; ++i) {
            assertEq(initial[i], expected[i]);
            counts[i] = uint32(initial[i]);
            total += initial[i];
        }
        assertEq(total, 200);
        assertEq(words.length, 200);
        assertEq(indexes.length, 200);
        assertEq(slots.length, 200);

        bytes32 w = keccak256("inkspin-first-press");
        for (uint256 d = 0; d < 200; ++d) {
            w = keccak256(abi.encode(w));
            assertEq(words[d], w, "keccak chain");
            uint256 idx = SelectionLib.toIndex(uint256(words[d]), total);
            assertEq(indexes[d], idx, "index");
            assertLt(idx, total);
            uint256 slot = SelectionLib.selectSlot(counts, idx);
            assertEq(slots[d], slot, "slot");
            assertGt(counts[slot], 0);
            counts[slot]--;
            total--;
        }
        assertEq(total, 0);
        for (uint256 i = 0; i < 14; ++i) {
            assertEq(counts[i], 0, "every capsule drawn exactly once");
        }
    }

    function test_vectorFile_rangeCasesAreConsistent() public view {
        string memory json = vm.readFile(PATH);
        bytes32[] memory words = vm.parseJsonBytes32Array(json, ".rangeWords");
        string[] memory ns = vm.parseJsonStringArray(json, ".rangeNs");
        string[] memory idx = vm.parseJsonStringArray(json, ".rangeIndexes");
        assertGe(words.length, 40);
        assertEq(ns.length, words.length);
        assertEq(idx.length, words.length);

        bool sawZero200;
        bool saw135;
        bool saw136;
        bool sawN1;
        bool sawN199;
        bool sawN3;
        bool sawMax;
        uint256 rehashCases;
        for (uint256 i = 0; i < words.length; ++i) {
            uint256 word = uint256(words[i]);
            uint256 n = vm.parseUint(ns[i]);
            uint256 expectedIdx = vm.parseUint(idx[i]);
            assertEq(SelectionLib.toIndex(word, n), expectedIdx);
            assertLt(expectedIdx, n);
            uint256 threshold = mulmod(uint256(1) << 128, uint256(1) << 128, n);
            if (word < threshold) {
                rehashCases++;
            } else {
                assertEq(expectedIdx, word % n);
            }
            if (word == 0 && n == 200) sawZero200 = true;
            if (word == 135 && n == 200) saw135 = true;
            if (word == 136 && n == 200) saw136 = true;
            if (n == 1) sawN1 = true;
            if (n == 199) sawN199 = true;
            if (n == 3) sawN3 = true;
            if (word == type(uint256).max) sawMax = true;
        }
        assertTrue(sawZero200 && saw135 && saw136 && sawN1 && sawN199 && sawN3 && sawMax, "required cases present");
        assertGe(rehashCases, 8, "rehash path covered");
    }

    /// @dev The committed file must be exactly what the generator produces today.
    function test_vectorFile_matchesGenerator() public {
        GenerateVectors gen = new GenerateVectors();
        string memory fresh = gen.build();
        string memory onDisk = vm.readFile(PATH);
        assertEq(
            keccak256(vm.parseJson(fresh)),
            keccak256(vm.parseJson(onDisk)),
            "regenerate: forge script script/GenerateVectors.s.sol"
        );
    }
}
