// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {BaseTest} from "./Base.t.sol";
import {InkSpinMachine} from "../src/InkSpinMachine.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";

/// @notice Complete 200-capsule First Press run through the real contract lifecycle, driven by the
///         shared vector words, with one draw per eligible account.
contract FullRunTest is BaseTest {
    uint256 internal constant N = 14;

    InkSpinMachine.Slot[] internal fp;
    uint256[] internal expectedSlots;
    uint256[] internal expectedIndexes;
    bytes32[] internal words;
    mapping(address => uint256) internal paidOut; // per token

    function _buildFirstPress() internal returns (InkSpinMachine.Slot[] memory slots) {
        uint8[14] memory counts = [22, 22, 22, 22, 22, 22, 13, 13, 13, 13, 5, 5, 5, 1];
        uint8[14] memory decimals = [18, 18, 18, 9, 18, 18, 18, 18, 18, 18, 6, 6, 18, 8];
        uint256[14] memory amounts = [
            uint256(100e18),
            100e18,
            100e18,
            100e9,
            100e18,
            100e18,
            250e18,
            250e18,
            250e18,
            250e18,
            5e6, // "USDC"-like, 6 decimals
            5e6, // "USDT0"-like, 6 decimals
            0.002e18, // "WETH"-like
            10_000 // 0.0001 of an 8-decimals "BTC"-like token
        ];
        slots = new InkSpinMachine.Slot[](N);
        delete tokens;
        for (uint256 i = 0; i < N; ++i) {
            string memory sym = string.concat("T", vm.toString(i));
            MockERC20 t = new MockERC20(sym, sym, decimals[i]);
            tokens.push(t);
            slots[i] = InkSpinMachine.Slot(address(t), amounts[i], counts[i]);
            fp.push(slots[i]);
        }
    }

    uint256 internal constant PRICE = 5e6;
    uint256 internal revenueTaken;

    /// @dev Free edition (entryPrice == 0): regression of the original behaviour.
    function test_firstPress_complete200CapsuleRun() public {
        _run(false);
    }

    /// @dev Paid edition: 5 units of the 6-decimals slot-10 token per spin. The entry token is ALSO a
    ///      prize token, so prize inventory, unclaimed prizes, escrow and revenue share one balance.
    function test_firstPress_complete200CapsuleRun_paid() public {
        _run(true);
    }

    function _run(bool paid) internal {
        string memory json = vm.readFile("./test/vectors/selection.json");
        words = vm.parseJsonBytes32Array(json, ".runWords");
        expectedSlots = vm.parseJsonUintArray(json, ".runSlots");
        expectedIndexes = vm.parseJsonUintArray(json, ".runIndexes");

        InkSpinMachine.Slot[] memory built = _buildFirstPress();
        InkSpinMachine m = _deploy(paid ? _paidCfg(1, built[10].token, PRICE) : _cfg(1), built);
        _fundAll(m);
        _open(m);
        assertEq(m.totalRemaining(), 200);
        assertEq(m.slotCount(), 14);
        // Unique token addresses.
        for (uint256 i = 0; i < N; ++i) {
            for (uint256 j = i + 1; j < N; ++j) {
                assertTrue(fp[i].token != fp[j].token);
            }
        }

        uint32[] memory shadow = m.remainingCounts();
        for (uint256 d = 0; d < 200; ++d) {
            address player = address(uint160(0x1000_0000 + d)); // 200 distinct eligible accounts
            uint256 drawId = _request(m, player);
            assertEq(drawId, d + 1, "draw ids are sequential and unique");
            _fulfill(m, drawId, uint256(words[d]));
            m.finalize(drawId);

            InkSpinMachine.Draw memory dr = m.getDraw(drawId);
            assertEq(dr.slot, expectedSlots[d], "slot matches shared vectors");
            assertEq(dr.index, expectedIndexes[d], "index matches shared vectors");
            assertEq(dr.totalBefore, 200 - d);
            assertEq(dr.slotCountBefore, shadow[dr.slot]);
            assertEq(dr.serial, d + 1);
            assertEq(dr.token, fp[dr.slot].token);
            assertEq(dr.amount, fp[dr.slot].amountPerCapsule);
            assertGt(shadow[dr.slot], 0, "no negative count");
            shadow[dr.slot]--;
            assertEq(m.totalRemaining(), 199 - d);
            assertEq(m.inventoryRevision(), d + 1);

            // Claim half immediately (by a third party), leave the rest for after the run.
            if (d % 2 == 0) _claimExact(m, drawId, player, dr);
            if (paid) _checkRevenue(m, d);
        }

        // Zero state.
        assertEq(m.totalRemaining(), 0);
        uint32[] memory rem = m.remainingCounts();
        for (uint256 i = 0; i < N; ++i) {
            assertEq(rem[i], 0);
        }
        assertEq(m.drawCount(), 200);
        assertEq(m.settledCount(), 200);
        _assertSolvent(m);

        // Draw 201 is refused, even with a valid authorization from a fresh wallet.
        address late = address(uint160(0x2000_0000));
        uint64 expiry = uint64(block.timestamp + 60);
        bytes memory sig = _sign(m, late, 1, expiry);
        vm.prank(late);
        vm.expectRevert(InkSpinMachine.SoldOut.selector);
        m.requestDraw(200, 1, expiry, sig);
        assertEq(m.drawCount(), 200);

        // Edition can close early because the bag is empty; remaining claims still pay exactly.
        m.close();
        for (uint256 d = 1; d < 200; d += 2) {
            address player = address(uint160(0x1000_0000 + d));
            _claimExact(m, d + 1, player, m.getDraw(d + 1));
        }

        if (paid) {
            // Every spin's fee is accounted for: nothing lost, nothing double counted.
            assertEq(m.totalEntriesPaid(), 200 * PRICE);
            assertEq(m.escrowedEntries(), 0);
            assertEq(m.revenueAvailable() + revenueTaken, 200 * PRICE);
            address entry = m.entryToken();
            assertEq(MockERC20(entry).balanceOf(address(m)), m.revenueAvailable(), "only revenue is left");
            uint256 rest = m.revenueAvailable();
            vm.startPrank(treasurerAddr);
            vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsRevenue.selector, rest + 1, rest));
            m.withdrawRevenue(treasurerAddr, rest + 1);
            m.withdrawRevenue(treasurerAddr, rest);
            vm.stopPrank();
            revenueTaken += rest;
            assertEq(MockERC20(entry).balanceOf(treasurerAddr), 200 * PRICE, "treasury received every fee exactly");
            assertEq(m.revenueAvailable(), 0);
        } else {
            assertEq(m.totalEntriesPaid(), 0);
            assertEq(m.revenueAvailable(), 0);
        }

        // Every token fully distributed: per-token paid == count * amount, machine holds nothing.
        for (uint256 i = 0; i < N; ++i) {
            address t = fp[i].token;
            assertEq(paidOut[t], uint256(fp[i].initialCount) * fp[i].amountPerCapsule);
            assertEq(MockERC20(t).balanceOf(address(m)), 0);
            assertEq(m.unclaimed(t), 0);
        }
        for (uint256 d = 1; d <= 200; ++d) {
            assertEq(uint8(m.getDraw(d).status), uint8(InkSpinMachine.DrawStatus.Claimed));
        }
    }

    /// @dev After draw `d` (0-based) settled: revenue ledger exact; every 25th draw the treasurer
    ///      withdraws part of the revenue and the machine must stay solvent for all prizes.
    function _checkRevenue(InkSpinMachine m, uint256 d) internal {
        assertEq(m.escrowedEntries(), 0);
        assertEq(m.totalEntriesPaid(), (d + 1) * PRICE);
        assertEq(m.revenueAvailable() + revenueTaken, (d + 1) * PRICE);
        if (d % 25 == 24) {
            address entry = m.entryToken();
            uint256 take = m.revenueAvailable() / 2 + 1;
            uint256 before = MockERC20(entry).balanceOf(treasurerAddr);
            vm.prank(treasurerAddr);
            m.withdrawRevenue(treasurerAddr, take);
            assertEq(MockERC20(entry).balanceOf(treasurerAddr) - before, take);
            revenueTaken += take;
            _assertSolvent(m);
            // Nothing beyond revenue is reachable: no surplus exists on the shared token.
            vm.prank(treasurerAddr);
            vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsSurplus.selector, entry, 1, 0));
            m.withdrawSurplus(entry, treasurerAddr, 1);
        }
    }

    function _claimExact(InkSpinMachine m, uint256 drawId, address player, InkSpinMachine.Draw memory dr) internal {
        MockERC20 t = MockERC20(dr.token);
        uint256 playerBefore = t.balanceOf(player);
        uint256 machineBefore = t.balanceOf(address(m));
        vm.prank(stranger);
        m.claim(drawId);
        assertEq(t.balanceOf(player) - playerBefore, dr.amount, "exact player delta");
        assertEq(machineBefore - t.balanceOf(address(m)), dr.amount, "exact machine delta");
        assertEq(t.balanceOf(player), dr.amount, "one draw per wallet");
        paidOut[dr.token] += dr.amount;
    }

    /// @dev After the very first draw of slot 0, odds read 21/199, 22/199 and 1/199.
    function test_firstPress_oddsAfterFirstDraw() public {
        InkSpinMachine m = _deploy(_cfg(1), _buildFirstPress());
        _fundAll(m);
        _open(m);
        _settle(m, alice, 200); // index 0 -> slot 0
        uint32[] memory rem = m.remainingCounts();
        assertEq(rem[0], 21);
        assertEq(rem[1], 22);
        assertEq(rem[13], 1);
        assertEq(m.totalRemaining(), 199);
        // Drawing the single legendary capsule moves that slot to zero immediately.
        _settle(m, bob, 199 + 198); // n = 199, index 198 -> last slot
        rem = m.remainingCounts();
        assertEq(rem[13], 0);
        assertEq(m.totalRemaining(), 198);
    }
}
