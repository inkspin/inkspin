// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {BaseTest} from "./Base.t.sol";
import {InkSpinMachine} from "../src/InkSpinMachine.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";

contract MachineFuzzTest is BaseTest {
    /// @dev Any sequence of words empties the small machine in exactly six draws with exact payouts.
    function testFuzz_completeRun(uint256[6] memory wordsIn, uint8 claimMask) public {
        InkSpinMachine m = _openSmall(6);
        uint256[3] memory wins;
        for (uint256 i = 0; i < 6; ++i) {
            uint256 total = m.totalRemaining();
            uint32[] memory before = m.remainingCounts();
            uint256 expectedIndex = m.toIndex(wordsIn[i], total);
            uint256 expectedSlot = m.selectSlot(before, expectedIndex);

            uint256 drawId = _settle(m, alice, wordsIn[i]);
            InkSpinMachine.Draw memory d = m.getDraw(drawId);
            assertEq(d.index, expectedIndex);
            assertEq(d.slot, expectedSlot);
            assertEq(d.slotCountBefore, before[expectedSlot]);
            assertEq(m.remainingCounts()[expectedSlot], before[expectedSlot] - 1);
            assertEq(m.totalRemaining(), total - 1);
            wins[expectedSlot]++;
            if (claimMask & (1 << i) != 0) m.claim(drawId);
            _assertSolvent(m);
        }
        assertEq(wins[0], 3);
        assertEq(wins[1], 2);
        assertEq(wins[2], 1);
        assertEq(m.totalRemaining(), 0);
        for (uint256 i = 0; i < 6; ++i) {
            if (claimMask & (1 << i) == 0) m.claim(i + 1);
        }
        assertEq(tokens[0].balanceOf(alice), 300e18);
        assertEq(tokens[1].balanceOf(alice), 10e6);
        assertEq(tokens[2].balanceOf(alice), 10_000);
        for (uint256 i = 0; i < 3; ++i) {
            assertEq(tokens[i].balanceOf(address(m)), 0);
        }
    }

    /// @dev The treasurer can take exactly the surplus and never one unit more, in any phase.
    function testFuzz_surplusBounds(uint256 extra, uint256 ask, uint8 settledDraws, bool claimFirst, bool closeIt)
        public
    {
        InkSpinMachine m = _openSmall(6);
        MockERC20 t = tokens[0];
        extra = bound(extra, 0, 1e30);
        ask = bound(ask, 1, 2e30);
        settledDraws = uint8(bound(settledDraws, 0, 3));
        t.mint(address(m), extra);
        for (uint256 i = 0; i < settledDraws; ++i) {
            uint256 id = _settle(m, alice, m.totalRemaining()); // index 0 -> slot 0
            if (claimFirst && i == 0) m.claim(id);
        }
        if (closeIt) {
            vm.warp(closesAt);
            m.close();
        }
        (uint256 bal, uint256 prot) = m.solvency(address(t));
        uint256 surplus = bal - prot;
        vm.prank(treasurerAddr);
        if (ask > surplus) {
            vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsSurplus.selector, address(t), ask, surplus));
            m.withdrawSurplus(address(t), treasurerAddr, ask);
        } else {
            m.withdrawSurplus(address(t), treasurerAddr, ask);
            assertEq(t.balanceOf(treasurerAddr), ask);
        }
        (bal, prot) = m.solvency(address(t));
        assertGe(bal, prot);
        assertEq(
            prot, closeIt ? m.unclaimed(address(t)) : m.unclaimed(address(t)) + uint256(m.remainingCounts()[0]) * 100e18
        );
    }

    /// @dev Only the configured signer's signature over the exact (player, nonce, expiry) is accepted.
    function testFuzz_authorization(uint256 pk, address player, uint256 nonce, uint64 expiry, uint256 otherNonce)
        public
    {
        InkSpinMachine m = _openSmall(1);
        pk = bound(pk, 1, 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364140);
        vm.assume(player != address(0));
        expiry = uint64(bound(expiry, block.timestamp, type(uint64).max));
        bytes memory sig = _signWith(pk, m, player, nonce, expiry);
        if (pk != SIGNER_PK) {
            vm.prank(player);
            vm.expectRevert(InkSpinMachine.InvalidSignature.selector);
            m.requestDraw(0, nonce, expiry, sig);
            return;
        }
        if (otherNonce != nonce) {
            vm.prank(player);
            vm.expectRevert(InkSpinMachine.InvalidSignature.selector);
            m.requestDraw(0, otherNonce, expiry, sig);
        }
        vm.prank(player);
        m.requestDraw(0, nonce, expiry, sig);
        assertTrue(m.nonceUsed(player, nonce));
    }

    function testFuzz_validAuthorizationAnyPlayer(address player, uint256 nonce, uint64 expiry, address thief) public {
        InkSpinMachine m = _openSmall(1);
        vm.assume(player != address(0) && thief != player);
        expiry = uint64(bound(expiry, block.timestamp, type(uint64).max));
        bytes memory sig = _sign(m, player, nonce, expiry);
        vm.prank(thief);
        vm.expectRevert(InkSpinMachine.InvalidSignature.selector);
        m.requestDraw(0, nonce, expiry, sig);
        vm.prank(player);
        uint256 id = m.requestDraw(0, nonce, expiry, sig);
        assertEq(m.getDraw(id).player, player);
    }

    /// @dev Only (provider, pending requestId) can deliver; everything else leaves state untouched.
    function testFuzz_callbackAuthentication(address caller, uint256 requestId, uint256 word) public {
        InkSpinMachine m = _openSmall(1);
        uint256 drawId = _request(m, alice);
        uint256 realId = m.getDraw(drawId).requestId;
        vm.assume(caller != address(provider));
        vm.prank(caller);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.NotProvider.selector, caller));
        m.fulfillRandomness(realId, word);

        vm.prank(address(provider));
        if (requestId != realId) {
            vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.UnknownRequest.selector, requestId));
            m.fulfillRandomness(requestId, word);
            assertEq(uint8(m.getDraw(drawId).status), uint8(InkSpinMachine.DrawStatus.Requested));
        } else {
            m.fulfillRandomness(requestId, word);
            assertEq(m.getDraw(drawId).word, word);
        }
    }

    /// @dev Funding accepts exactly `amount` for standard tokens of any size.
    function testFuzz_fundExact(uint256 amount) public {
        InkSpinMachine m = _deploy(_cfg(1), _smallSlots());
        amount = bound(amount, 1, type(uint128).max);
        tokens[1].mint(sponsor, amount);
        vm.startPrank(sponsor);
        tokens[1].approve(address(m), amount);
        m.fund(address(tokens[1]), amount);
        vm.stopPrank();
        assertEq(tokens[1].balanceOf(address(m)), amount);
        assertEq(tokens[1].balanceOf(sponsor), 0);
    }
}
