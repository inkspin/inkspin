// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Test} from "forge-std/Test.sol";
import {SelectionLib} from "../src/SelectionLib.sol";

contract SelectionHarness {
    function toIndex(uint256 word, uint256 n) external pure returns (uint256) {
        return SelectionLib.toIndex(word, n);
    }

    function selectSlot(uint32[] memory counts, uint256 index) external pure returns (uint256) {
        return SelectionLib.selectSlot(counts, index);
    }
}

contract SelectionTest is Test {
    SelectionHarness internal h;

    function setUp() public {
        h = new SelectionHarness();
    }

    function _firstPress() internal pure returns (uint32[] memory c) {
        uint8[14] memory raw = [22, 22, 22, 22, 22, 22, 13, 13, 13, 13, 5, 5, 5, 1];
        c = new uint32[](14);
        for (uint256 i = 0; i < 14; ++i) {
            c[i] = raw[i];
        }
    }

    /// @dev Independent reference for 2^256 mod n: (2^128 * 2^128) mod n with 512-bit mulmod.
    function _threshold(uint256 n) internal pure returns (uint256) {
        return mulmod(uint256(1) << 128, uint256(1) << 128, n);
    }

    function test_thresholds() public pure {
        assertEq(_threshold(200), 136);
        assertEq(_threshold(199), (type(uint256).max % 199 + 1) % 199);
        assertEq(_threshold(10_000), 9_936);
        assertEq(_threshold(3), 1);
        assertEq(_threshold(1), 0);
        assertEq(_threshold(256), 0);
    }

    function test_firstPress_all200InitialIndexes() public {
        uint32[] memory counts = _firstPress();
        uint256 total;
        for (uint256 i = 0; i < 14; ++i) {
            total += counts[i];
        }
        assertEq(total, 200);
        // tiers: 132 / 52 / 15 / 1
        uint256[14] memory hits;
        for (uint256 idx = 0; idx < 200; ++idx) {
            uint256 slot = h.selectSlot(counts, idx);
            hits[slot]++;
            // boundary check against cumulative sums
            uint256 lo;
            for (uint256 j = 0; j < slot; ++j) {
                lo += counts[j];
            }
            assertTrue(idx >= lo && idx < lo + counts[slot]);
        }
        for (uint256 i = 0; i < 14; ++i) {
            assertEq(hits[i], counts[i]);
        }
        assertEq(h.selectSlot(counts, 0), 0);
        assertEq(h.selectSlot(counts, 21), 0);
        assertEq(h.selectSlot(counts, 22), 1);
        assertEq(h.selectSlot(counts, 131), 5);
        assertEq(h.selectSlot(counts, 132), 6);
        assertEq(h.selectSlot(counts, 183), 9);
        assertEq(h.selectSlot(counts, 184), 10);
        assertEq(h.selectSlot(counts, 198), 12);
        assertEq(h.selectSlot(counts, 199), 13);
        vm.expectRevert(abi.encodeWithSelector(SelectionLib.IndexOutOfRange.selector, 200, 200));
        h.selectSlot(counts, 200);
    }

    function test_toIndex_exhaustiveSmallDomainIsUniformOverAcceptedRange() public view {
        // For n = 200 the words 136..(136+2*200-1) are all accepted and cover each index twice.
        uint256[200] memory hits;
        for (uint256 w = 136; w < 136 + 400; ++w) {
            hits[h.toIndex(w, 200)]++;
        }
        for (uint256 i = 0; i < 200; ++i) {
            assertEq(hits[i], 2);
        }
        // Words below the threshold are rehashed, never mapped directly.
        for (uint256 w = 0; w < 136; ++w) {
            uint256 r = uint256(keccak256(abi.encode(w)));
            assertGe(r, 136); // these particular hashes are (overwhelmingly) accepted
            assertEq(h.toIndex(w, 200), r % 200);
        }
    }

    function testFuzz_toIndex_inRangeAndMatchesReference(uint256 word, uint256 n) public view {
        n = bound(n, 1, type(uint256).max);
        uint256 got = h.toIndex(word, n);
        assertLt(got, n);
        uint256 t = _threshold(n);
        uint256 w = word;
        uint256 guard;
        while (w < t) {
            w = uint256(keccak256(abi.encode(w)));
            require(++guard < 256, "reference loop");
        }
        assertEq(got, w % n);
    }

    function testFuzz_toIndex_smallN(uint256 word, uint16 nRaw) public view {
        uint256 n = bound(uint256(nRaw), 1, 10_000);
        uint256 got = h.toIndex(word, n);
        assertLt(got, n);
        if (word >= _threshold(n)) assertEq(got, word % n);
    }

    function testFuzz_toIndex_powerOfTwoNeverRehashes(uint256 word, uint8 shift) public view {
        uint256 n = uint256(1) << shift;
        assertEq(h.toIndex(word, n), word % n);
    }

    function testFuzz_selectSlot_matchesPrefixSums(uint32[] memory raw, uint256 index) public view {
        uint256 len = bound(raw.length, 1, 32);
        uint32[] memory counts = new uint32[](len);
        uint256 total;
        for (uint256 i = 0; i < len; ++i) {
            counts[i] = i < raw.length ? raw[i] % 400 : 0;
            total += counts[i];
        }
        vm.assume(total > 0);
        index = bound(index, 0, total - 1);
        uint256 slot = h.selectSlot(counts, index);
        assertGt(counts[slot], 0, "never selects a depleted slot");
        uint256 lo;
        for (uint256 j = 0; j < slot; ++j) {
            lo += counts[j];
        }
        assertGe(index, lo);
        assertLt(index, lo + counts[slot]);
    }

    function testFuzz_selectSlot_outOfRangeReverts(uint32[] memory raw, uint256 extra) public {
        uint256 len = bound(raw.length, 0, 32);
        uint32[] memory counts = new uint32[](len);
        uint256 total;
        for (uint256 i = 0; i < len; ++i) {
            counts[i] = raw[i] % 400;
            total += counts[i];
        }
        uint256 index = total + bound(extra, 0, 1e30);
        vm.expectRevert(abi.encodeWithSelector(SelectionLib.IndexOutOfRange.selector, index, total));
        h.selectSlot(counts, index);
    }

    /// @dev Seeded complete permutations: every capsule is drawn exactly once, no negatives.
    function testFuzz_fullRunDrawsEveryCapsuleOnce(uint256 seed) public {
        uint32[] memory counts = _firstPress();
        uint32[] memory initial = _firstPress();
        uint256[14] memory drawn;
        uint256 total = 200;
        uint256 word = seed;
        for (uint256 d = 0; d < 200; ++d) {
            word = uint256(keccak256(abi.encode(word)));
            uint256 idx = h.toIndex(word, total);
            uint256 slot = h.selectSlot(counts, idx);
            assertGt(counts[slot], 0);
            counts[slot]--;
            drawn[slot]++;
            total--;
        }
        for (uint256 i = 0; i < 14; ++i) {
            assertEq(counts[i], 0);
            assertEq(drawn[i], initial[i]);
        }
        vm.expectRevert(SelectionLib.EmptyRange.selector);
        h.toIndex(word, 0);
    }
}
