// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Vm} from "forge-std/Vm.sol";
import {IERC20Errors} from "@openzeppelin/contracts/interfaces/draft-IERC6093.sol";
import {BaseTest} from "./Base.t.sol";
import {InkSpinMachine} from "../src/InkSpinMachine.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {FeeOnTransferToken, ReentrantToken} from "./mocks/TestTokens.sol";

/// @notice Paid entries: each draw pulls exactly `entryPrice` of `entryToken` from the player.
contract PaidEntryTest is BaseTest {
    uint256 internal constant PRICE = 5e6; // "5 USDC"
    MockERC20 internal usdc;

    /// @dev Small machine (prizes 18 / 6 / 8 decimals) paid with a SEPARATE 6-decimals token.
    function _openPaidSeparate(uint32 limit) internal returns (InkSpinMachine m) {
        usdc = new MockERC20("USD Coin (mock)", "USDC", 6);
        m = _deploy(_paidCfg(limit, address(usdc), PRICE), _smallSlots());
        _fundAll(m);
        _open(m);
        machine = m;
    }

    /// @dev Small machine whose entry token is ALSO prize slot 1 (2 capsules of 5e6).
    function _openPaidOverlap(uint32 limit) internal returns (InkSpinMachine m) {
        InkSpinMachine.Slot[] memory slots = _smallSlots();
        usdc = tokens[1];
        m = _deploy(_paidCfg(limit, address(usdc), PRICE), slots);
        _fundAll(m);
        _open(m);
        machine = m;
    }

    function _auth(InkSpinMachine m, address player, uint256 nonce)
        internal
        view
        returns (uint64 expiry, bytes memory sig)
    {
        expiry = uint64(block.timestamp + 10 minutes);
        sig = _sign(m, player, nonce, expiry);
    }

    // ------------------------------------------------------------------ configuration

    function test_config_entryValidation() public {
        InkSpinMachine.Slot[] memory slots = _smallSlots();
        InkSpinMachine.Config memory c;

        c = _paidCfg(1, address(tokens[0]), 0); // token without a price
        vm.expectRevert(InkSpinMachine.InvalidEntryConfig.selector);
        new InkSpinMachine(c, slots);

        c = _paidCfg(1, address(0), 1); // price without a token
        vm.expectRevert(InkSpinMachine.InvalidEntryConfig.selector);
        new InkSpinMachine(c, slots);

        c = _paidCfg(1, makeAddr("eoaToken"), 1);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.NotAContract.selector, c.entryToken));
        new InkSpinMachine(c, slots);

        InkSpinMachine m = new InkSpinMachine(_paidCfg(1, address(tokens[1]), PRICE), slots);
        assertEq(m.entryToken(), address(tokens[1]));
        assertEq(m.entryPrice(), PRICE);
        assertEq(m.escrowedEntries(), 0);
        assertEq(m.revenueAvailable(), 0);
        assertEq(m.totalEntriesPaid(), 0);
    }

    function test_config_hashAndEventCommitEntryTerms() public {
        InkSpinMachine.Slot[] memory slots = _smallSlots();
        vm.recordLogs();
        InkSpinMachine m = new InkSpinMachine(_paidCfg(2, address(tokens[1]), PRICE), slots);
        Vm.Log[] memory logs = vm.getRecordedLogs();

        InkSpinMachine.ConfigHashInput memory h = InkSpinMachine.ConfigHashInput({
            chainId: block.chainid,
            machine: address(m),
            editionId: EDITION,
            provider: address(provider),
            eligibilitySigner: signer,
            perWalletLimit: 2,
            closesAt: closesAt,
            requestTimeout: TIMEOUT,
            entryToken: address(tokens[1]),
            entryPrice: PRICE
        });
        assertEq(m.configHash(), m.computeConfigHash(h, slots));
        h.entryPrice = PRICE - 1;
        assertTrue(m.configHash() != m.computeConfigHash(h, slots), "price is committed");
        h.entryPrice = PRICE;
        h.entryToken = address(tokens[0]);
        assertTrue(m.configHash() != m.computeConfigHash(h, slots), "token is committed");

        bytes32 sig = keccak256(
            "Configured(bytes32,bytes32,uint256,address,address,uint32,uint64,uint64,(address,uint256,uint32)[],address,uint256)"
        );
        bool found;
        for (uint256 i = 0; i < logs.length; ++i) {
            if (logs[i].topics[0] != sig) continue;
            found = true;
            (,,,,,,, address eTok, uint256 ePrice) = abi.decode(
                logs[i].data,
                (uint256, address, address, uint32, uint64, uint64, InkSpinMachine.Slot[], address, uint256)
            );
            assertEq(eTok, address(tokens[1]));
            assertEq(ePrice, PRICE);
        }
        assertTrue(found);
    }

    // ------------------------------------------------------------------ happy path

    function test_paid_happyPathExactDeltas() public {
        InkSpinMachine m = _openPaidSeparate(2);
        address sink = makeAddr("revenueSink");
        usdc.mint(alice, PRICE);
        vm.prank(alice);
        usdc.approve(address(m), PRICE); // exactly one price, never unlimited
        (uint64 expiry, bytes memory sig) = _auth(m, alice, 1);

        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.EntryPaid(1, alice, address(usdc), PRICE);
        vm.prank(alice);
        uint256 drawId = m.requestDraw(0, 1, expiry, sig);

        assertEq(usdc.balanceOf(alice), 0, "player paid exactly the price");
        assertEq(usdc.allowance(alice, address(m)), 0, "no residual allowance");
        assertEq(usdc.balanceOf(address(m)), PRICE, "machine received exactly the price");
        assertEq(m.escrowedEntries(), PRICE);
        assertEq(m.revenueAvailable(), 0);
        assertEq(m.totalEntriesPaid(), PRICE);
        assertEq(m.protectedAmount(address(usdc)), PRICE);

        // While the draw is unresolved nobody can take the fee, by any path.
        vm.startPrank(treasurerAddr);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsRevenue.selector, 1, 0));
        m.withdrawRevenue(sink, 1);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsSurplus.selector, address(usdc), 1, 0));
        m.withdrawSurplus(address(usdc), sink, 1);
        vm.stopPrank();

        _fulfill(m, drawId, 6); // index 0 -> slot 0
        assertEq(m.escrowedEntries(), PRICE, "word delivery alone does not recognise revenue");
        assertEq(m.revenueAvailable(), 0);

        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.RevenueRecognized(drawId, PRICE, PRICE);
        m.finalize(drawId);
        assertEq(m.escrowedEntries(), 0);
        assertEq(m.revenueAvailable(), PRICE);
        assertEq(m.protectedAmount(address(usdc)), PRICE);

        // Treasurer: partial, then too much, then the rest. Exact deltas.
        vm.startPrank(treasurerAddr);
        vm.expectRevert(InkSpinMachine.ZeroAmount.selector);
        m.withdrawRevenue(sink, 0);
        vm.expectRevert(InkSpinMachine.ZeroAddress.selector);
        m.withdrawRevenue(address(0), 1);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsRevenue.selector, PRICE + 1, PRICE));
        m.withdrawRevenue(sink, PRICE + 1);
        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.RevenueWithdrawn(sink, 2e6, 3e6);
        m.withdrawRevenue(sink, 2e6);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsRevenue.selector, 3e6 + 1, 3e6));
        m.withdrawRevenue(sink, 3e6 + 1);
        m.withdrawRevenue(sink, 3e6);
        vm.stopPrank();
        assertEq(usdc.balanceOf(sink), PRICE);
        assertEq(usdc.balanceOf(address(m)), 0);
        assertEq(m.revenueAvailable(), 0);
        assertEq(m.totalEntriesPaid(), PRICE, "cumulative counter is not reduced by withdrawals");

        // The prize is unaffected by the revenue flow.
        m.claim(drawId);
        assertEq(tokens[0].balanceOf(alice), 100e18);
        _assertSolvent(m);
    }

    function test_paid_onlyTreasurerWithdrawsRevenue() public {
        InkSpinMachine m = _openPaidSeparate(1);
        _settle(m, alice, 6);
        address[4] memory callers = [configurator, pauserAddr, stranger, alice];
        for (uint256 i = 0; i < 4; ++i) {
            vm.prank(callers[i]);
            vm.expectRevert(
                abi.encodeWithSelector(InkSpinMachine.Unauthorized.selector, InkSpinMachine.Role.Treasurer, callers[i])
            );
            m.withdrawRevenue(callers[i], 1);
        }
        assertEq(m.revenueAvailable(), PRICE);
        assertEq(usdc.balanceOf(address(m)), PRICE);
    }

    function test_paid_takesOnlyThePriceFromLargerAllowance() public {
        InkSpinMachine m = _openPaidSeparate(1);
        usdc.mint(alice, 100e6);
        vm.prank(alice);
        usdc.approve(address(m), 40e6);
        (uint64 expiry, bytes memory sig) = _auth(m, alice, 1);
        vm.prank(alice);
        m.requestDraw(0, 1, expiry, sig);
        assertEq(usdc.balanceOf(alice), 100e6 - PRICE);
        assertEq(usdc.allowance(alice, address(m)), 40e6 - PRICE);
        assertEq(usdc.balanceOf(address(m)), PRICE);
    }

    // ------------------------------------------------------------------ failed payment

    struct Snapshot {
        uint256 drawCount;
        uint256 pending;
        uint256 escrow;
        uint256 revenue;
        uint256 totalPaid;
        uint256 feeBalance;
        uint256 providerNext;
        uint256 machineUsdc;
        uint32 used;
        uint64 revision;
    }

    function _snap(InkSpinMachine m, address player) internal view returns (Snapshot memory s) {
        s.drawCount = m.drawCount();
        s.pending = m.pendingDrawId();
        s.escrow = m.escrowedEntries();
        s.revenue = m.revenueAvailable();
        s.totalPaid = m.totalEntriesPaid();
        s.feeBalance = m.feeBalance();
        s.providerNext = provider.nextRequestId();
        s.machineUsdc = usdc.balanceOf(address(m));
        s.used = m.drawsUsed(player);
        s.revision = m.inventoryRevision();
    }

    function _assertUnchanged(InkSpinMachine m, address player, uint256 nonce, Snapshot memory b) internal view {
        Snapshot memory a = _snap(m, player);
        assertEq(keccak256(abi.encode(a)), keccak256(abi.encode(b)), "state unchanged by failed payment");
        assertFalse(m.nonceUsed(player, nonce), "nonce not consumed");
        assertEq(m.drawsOf(player).length, b.used);
        assertEq(address(m).balance, b.feeBalance, "no provider fee spent");
    }

    function test_paid_missingOrShortAllowanceOrBalanceReverts() public {
        InkSpinMachine m = _openPaidSeparate(1);
        (uint64 expiry, bytes memory sig) = _auth(m, alice, 7);
        Snapshot memory before = _snap(m, alice);

        // 1. No allowance at all (balance is fine).
        usdc.mint(alice, PRICE);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(IERC20Errors.ERC20InsufficientAllowance.selector, address(m), 0, PRICE));
        m.requestDraw(0, 7, expiry, sig);
        _assertUnchanged(m, alice, 7, before);

        // 2. Allowance one base unit short.
        vm.prank(alice);
        usdc.approve(address(m), PRICE - 1);
        vm.prank(alice);
        vm.expectRevert(
            abi.encodeWithSelector(IERC20Errors.ERC20InsufficientAllowance.selector, address(m), PRICE - 1, PRICE)
        );
        m.requestDraw(0, 7, expiry, sig);
        _assertUnchanged(m, alice, 7, before);

        // 3. Allowance fine, balance one base unit short.
        vm.startPrank(alice);
        usdc.approve(address(m), PRICE);
        usdc.transfer(stranger, 1);
        vm.expectRevert(abi.encodeWithSelector(IERC20Errors.ERC20InsufficientBalance.selector, alice, PRICE - 1, PRICE));
        m.requestDraw(0, 7, expiry, sig);
        vm.stopPrank();
        _assertUnchanged(m, alice, 7, before);
        assertEq(usdc.balanceOf(alice), PRICE - 1, "nothing was taken");

        // 4. Once funded, the SAME authorization works.
        usdc.mint(alice, 1);
        vm.prank(alice);
        uint256 drawId = m.requestDraw(0, 7, expiry, sig);
        assertEq(drawId, 1);
        assertTrue(m.nonceUsed(alice, 7));
        assertEq(usdc.balanceOf(alice), 0);
        assertEq(m.escrowedEntries(), PRICE);
    }

    function test_paid_noFeeTakenWhenAnEarlierCheckFails() public {
        InkSpinMachine m = _openPaidSeparate(1);
        usdc.mint(alice, PRICE);
        vm.prank(alice);
        usdc.approve(address(m), PRICE);
        (uint64 expiry, bytes memory sig) = _auth(m, alice, 1);

        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.StaleRevision.selector, 3, 0));
        m.requestDraw(3, 1, expiry, sig);
        vm.prank(pauserAddr);
        m.pause();
        vm.prank(alice);
        vm.expectRevert(InkSpinMachine.MachinePaused.selector);
        m.requestDraw(0, 1, expiry, sig);
        vm.prank(pauserAddr);
        m.unpause();
        vm.prank(alice);
        vm.expectRevert(InkSpinMachine.InvalidSignature.selector);
        m.requestDraw(0, 2, expiry, sig);

        assertEq(usdc.balanceOf(alice), PRICE);
        assertEq(usdc.allowance(alice, address(m)), PRICE);
        assertEq(m.totalEntriesPaid(), 0);
    }

    function test_paid_feeOnTransferEntryTokenRejected() public {
        FeeOnTransferToken tax = new FeeOnTransferToken();
        InkSpinMachine m = _deploy(_paidCfg(1, address(tax), 1000), _smallSlots());
        _fundAll(m);
        _open(m);
        tax.mint(alice, 1000);
        vm.prank(alice);
        tax.approve(address(m), 1000);
        (uint64 expiry, bytes memory sig) = _auth(m, alice, 1);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.EntryDeltaMismatch.selector, address(tax), 1000, 990));
        m.requestDraw(0, 1, expiry, sig);
        assertEq(tax.balanceOf(alice), 1000, "nothing taken");
        assertEq(tax.balanceOf(address(m)), 0);
        assertFalse(m.nonceUsed(alice, 1));
        assertEq(m.pendingDrawId(), 0);
        assertEq(m.escrowedEntries(), 0);
    }

    function test_paid_reentrantEntryTokenCannotReenter() public {
        ReentrantToken re = new ReentrantToken();
        InkSpinMachine m = _deploy(_paidCfg(3, address(re), 10), _smallSlots());
        _fundAll(m);
        _open(m);
        re.mint(alice, 30);
        vm.prank(alice);
        re.approve(address(m), 30);

        // First draw settles normally so there is something to claim / withdraw.
        (uint64 expiry, bytes memory sig) = _auth(m, alice, 1);
        vm.prank(alice);
        uint256 d1 = m.requestDraw(0, 1, expiry, sig);
        _fulfill(m, d1, 6);
        m.finalize(d1);

        // During the next entry payment the token tries to re-enter claim, then withdrawRevenue.
        re.arm(m, abi.encodeCall(InkSpinMachine.claim, (d1)));
        (expiry, sig) = _auth(m, alice, 2);
        vm.prank(alice);
        uint256 d2 = m.requestDraw(1, 2, expiry, sig);
        assertTrue(re.attackAttempted());
        assertFalse(re.attackSucceeded());
        assertEq(uint8(m.getDraw(d1).status), uint8(InkSpinMachine.DrawStatus.Settled));
        re.disarm();
        _fulfill(m, d2, 5);
        m.finalize(d2);

        re.arm(m, abi.encodeCall(InkSpinMachine.withdrawRevenue, (address(re), 20)));
        vm.prank(treasurerAddr);
        m.withdrawRevenue(treasurerAddr, 5);
        assertTrue(re.attackAttempted());
        assertFalse(re.attackSucceeded());
        assertEq(m.revenueAvailable(), 15);
        assertEq(re.balanceOf(address(m)), 15);
        assertEq(m.escrowedEntries(), 0);
    }

    // ------------------------------------------------------------------ entry token == prize token

    function _expectedProtected(InkSpinMachine m) internal view returns (uint256) {
        uint256 inventory = uint8(m.state()) == 2 ? 0 : uint256(m.remainingCounts()[1]) * 5e6;
        return inventory + m.unclaimed(address(usdc)) + m.escrowedEntries() + m.revenueAvailable();
    }

    function _assertOverlap(InkSpinMachine m) internal view {
        (uint256 bal, uint256 prot) = m.solvency(address(usdc));
        assertEq(prot, _expectedProtected(m), "protected = inventory + unclaimed + escrow + revenue");
        assertGe(bal, prot);
        _assertSolvent(m);
    }

    function test_overlap_entryTokenIsAlsoPrize() public {
        InkSpinMachine m = _openPaidOverlap(6);
        address sink = makeAddr("sink");
        assertEq(m.protectedAmount(address(usdc)), 10e6);

        // Draw 1 wins the shared token (index 3 -> slot 1).
        uint256 d1 = _request(m, alice);
        assertEq(usdc.balanceOf(address(m)), 15e6);
        assertEq(m.protectedAmount(address(usdc)), 15e6, "inventory 10 + escrow 5");
        _assertOverlap(m);
        _fulfill(m, d1, 6 + 3);
        m.finalize(d1);
        assertEq(m.protectedAmount(address(usdc)), 15e6, "inventory 5 + unclaimed 5 + revenue 5");
        _assertOverlap(m);

        // Treasurer takes revenue; the unclaimed prize and remaining inventory stay intact.
        vm.startPrank(treasurerAddr);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsRevenue.selector, PRICE + 1, PRICE));
        m.withdrawRevenue(sink, PRICE + 1);
        m.withdrawRevenue(sink, PRICE);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsSurplus.selector, address(usdc), 1, 0));
        m.withdrawSurplus(address(usdc), sink, 1);
        vm.stopPrank();
        assertEq(usdc.balanceOf(address(m)), 10e6);
        _assertOverlap(m);

        // Winner is paid from prize inventory, not from someone's fee.
        m.claim(d1);
        assertEq(usdc.balanceOf(alice), 5e6);
        assertEq(usdc.balanceOf(address(m)), 5e6);
        _assertOverlap(m);

        // A pending draw: its escrow cannot be used to pay revenue or surplus.
        uint256 d2 = _request(m, bob);
        vm.startPrank(treasurerAddr);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsRevenue.selector, 1, 0));
        m.withdrawRevenue(sink, 1);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsSurplus.selector, address(usdc), 1, 0));
        m.withdrawSurplus(address(usdc), sink, 1);
        vm.stopPrank();
        _fulfill(m, d2, 5); // n = 5, index 0 -> slot 0
        m.finalize(d2);
        _assertOverlap(m);

        // Close: undistributed inventory is released, revenue and unclaimed prizes are not.
        vm.warp(closesAt);
        m.close();
        assertEq(m.protectedAmount(address(usdc)), PRICE, "only revenue left protected on the shared token");
        vm.startPrank(treasurerAddr);
        m.releaseInventory(address(usdc), sink); // 1 capsule = 5e6
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsSurplus.selector, address(usdc), 1, 0));
        m.withdrawSurplus(address(usdc), sink, 1);
        assertEq(usdc.balanceOf(address(m)), PRICE);
        m.withdrawRevenue(sink, PRICE); // works after close
        vm.stopPrank();
        assertEq(usdc.balanceOf(address(m)), 0);
        assertEq(usdc.balanceOf(sink), 15e6, "5 revenue + 5 released + 5 revenue");
        m.claim(d2);
        _assertOverlap(m);
    }

    function test_overlap_deficiencyStillDetected() public {
        InkSpinMachine m = _openPaidOverlap(6);
        _settle(m, alice, 6); // revenue 5e6 on the shared token
        // Revenue is not a cushion that hides a missing prize: remove 1 unit from the machine.
        vm.prank(address(m));
        usdc.transfer(stranger, 1);
        assertFalse(m.isSolvent());
        (uint64 expiry, bytes memory sig) = _auth(m, bob, 50);
        usdc.mint(bob, PRICE);
        vm.prank(bob);
        usdc.approve(address(m), PRICE);
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.TokenDeficient.selector, address(usdc), 15e6, 15e6 - 1));
        m.requestDraw(1, 50, expiry, sig);
        assertEq(usdc.balanceOf(bob), PRICE);
    }

    // ------------------------------------------------------------------ stall

    function test_paid_stalledDrawKeepsFeeEscrowedUntilLateSettlement() public {
        InkSpinMachine m = _openPaidOverlap(6);
        address sink = makeAddr("sink");
        _settle(m, bob, 6); // one recognised fee from an earlier draw
        uint256 drawId = _request(m, alice);
        vm.warp(m.getDraw(drawId).deadline + 1);
        m.flagStalled(drawId);
        assertTrue(m.halted());
        assertEq(m.escrowedEntries(), PRICE);
        assertEq(m.revenueAvailable(), PRICE);

        // Only the earlier draw's revenue is withdrawable; the stalled fee is untouchable.
        vm.startPrank(treasurerAddr);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsRevenue.selector, PRICE + 1, PRICE));
        m.withdrawRevenue(sink, PRICE + 1);
        m.withdrawRevenue(sink, PRICE);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsRevenue.selector, 1, 0));
        m.withdrawRevenue(sink, 1);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsSurplus.selector, address(usdc), 1, 0));
        m.withdrawSurplus(address(usdc), sink, 1);
        vm.stopPrank();

        vm.warp(block.timestamp + 30 days);
        assertEq(m.escrowedEntries(), PRICE, "still escrowed a month later");
        _assertOverlap(m);

        // Late valid fulfilment of the same request, then finalize: revenue is recognised.
        _fulfill(m, drawId, 5);
        assertEq(m.revenueAvailable(), 0);
        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.RevenueRecognized(drawId, PRICE, PRICE);
        m.finalize(drawId);
        assertFalse(m.halted());
        assertEq(m.escrowedEntries(), 0);
        assertEq(m.revenueAvailable(), PRICE);
        vm.prank(treasurerAddr);
        m.withdrawRevenue(sink, PRICE);
        assertEq(usdc.balanceOf(sink), 2 * PRICE);
        _assertOverlap(m);
    }

    // ------------------------------------------------------------------ free mode regression

    function test_free_modeHasNoEntryFlow() public {
        InkSpinMachine m = _openSmall(2);
        assertEq(m.entryToken(), address(0));
        assertEq(m.entryPrice(), 0);

        vm.recordLogs();
        uint256 drawId = _settle(m, alice, 6);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        bytes32 entryPaid = keccak256("EntryPaid(uint256,address,address,uint256)");
        bytes32 recognized = keccak256("RevenueRecognized(uint256,uint256,uint256)");
        for (uint256 i = 0; i < logs.length; ++i) {
            assertTrue(logs[i].topics[0] != entryPaid && logs[i].topics[0] != recognized);
        }
        assertEq(m.escrowedEntries(), 0);
        assertEq(m.revenueAvailable(), 0);
        assertEq(m.totalEntriesPaid(), 0);
        for (uint256 i = 0; i < 3; ++i) {
            assertEq(tokens[i].balanceOf(alice), 0);
            assertEq(tokens[i].allowance(alice, address(m)), 0);
        }
        vm.prank(treasurerAddr);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsRevenue.selector, 1, 0));
        m.withdrawRevenue(treasurerAddr, 1);
        m.claim(drawId);
        assertEq(tokens[0].balanceOf(alice), 100e18);
        _assertSolvent(m);
    }

    // ------------------------------------------------------------------ fuzz

    /// @dev Shared-token edition: any words, any claim pattern, any revenue withdrawals. The
    ///      protected formula holds at every step and all six fees end up with the treasurer.
    function testFuzz_overlapRun(uint256[6] memory wordsIn, uint8 claimMask, uint256[6] memory takes) public {
        InkSpinMachine m = _openPaidOverlap(6);
        address sink = makeAddr("sink");
        uint256 taken;
        for (uint256 i = 0; i < 6; ++i) {
            uint256 drawId = _request(m, alice);
            assertEq(m.escrowedEntries(), PRICE);
            _assertOverlap(m);
            _fulfill(m, drawId, wordsIn[i]);
            m.finalize(drawId);
            assertEq(m.escrowedEntries(), 0);
            assertEq(m.revenueAvailable() + taken, (i + 1) * PRICE);
            _assertOverlap(m);
            if (claimMask & (1 << i) != 0) m.claim(drawId);

            uint256 ask = bound(takes[i], 1, 3 * PRICE);
            uint256 available = m.revenueAvailable();
            vm.prank(treasurerAddr);
            if (ask > available) {
                vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsRevenue.selector, ask, available));
                m.withdrawRevenue(sink, ask);
            } else {
                m.withdrawRevenue(sink, ask);
                taken += ask;
            }
            assertEq(usdc.balanceOf(sink), taken);
            _assertOverlap(m);
        }
        for (uint256 i = 0; i < 6; ++i) {
            if (claimMask & (1 << i) == 0) m.claim(i + 1);
        }
        uint256 rest = m.revenueAvailable();
        if (rest != 0) {
            vm.prank(treasurerAddr);
            m.withdrawRevenue(sink, rest);
        }
        assertEq(usdc.balanceOf(sink), 6 * PRICE, "every fee reached the treasury, none lost");
        assertEq(usdc.balanceOf(address(m)), 0);
        assertEq(usdc.balanceOf(alice), 10e6, "two shared-token prizes, all six fees spent");
        assertEq(m.totalEntriesPaid(), 6 * PRICE);
    }

    /// @dev Any price and any allowance/balance: the request succeeds iff both cover the price,
    ///      and then exactly the price moves.
    function testFuzz_entryPayment(uint256 price, uint256 allowance_, uint256 balance) public {
        price = bound(price, 1, 1e30);
        allowance_ = bound(allowance_, 0, 2e30);
        balance = bound(balance, 0, 2e30);
        usdc = new MockERC20("USD Coin (mock)", "USDC", 6);
        InkSpinMachine m = _deploy(_paidCfg(1, address(usdc), price), _smallSlots());
        _fundAll(m);
        _open(m);
        usdc.mint(alice, balance);
        vm.prank(alice);
        usdc.approve(address(m), allowance_);
        (uint64 expiry, bytes memory sig) = _auth(m, alice, 1);
        vm.prank(alice);
        if (allowance_ < price || balance < price) {
            vm.expectRevert();
            m.requestDraw(0, 1, expiry, sig);
            assertFalse(m.nonceUsed(alice, 1));
            assertEq(usdc.balanceOf(alice), balance);
            assertEq(m.escrowedEntries(), 0);
            assertEq(m.pendingDrawId(), 0);
        } else {
            m.requestDraw(0, 1, expiry, sig);
            assertEq(usdc.balanceOf(alice), balance - price);
            assertEq(usdc.balanceOf(address(m)), price);
            assertEq(m.escrowedEntries(), price);
            assertEq(m.protectedAmount(address(usdc)), price);
        }
    }
}
