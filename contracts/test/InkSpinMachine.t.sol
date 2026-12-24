// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Vm} from "forge-std/Vm.sol";
import {BaseTest} from "./Base.t.sol";
import {InkSpinMachine} from "../src/InkSpinMachine.sol";
import {SelectionLib} from "../src/SelectionLib.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {MockRandomnessProvider} from "../src/mocks/MockRandomnessProvider.sol";
import {FeeOnTransferToken, FreezableToken, ReentrantToken, SyncProvider} from "./mocks/TestTokens.sol";

contract InkSpinMachineTest is BaseTest {
    // =========================================================================================
    // Configuration
    // =========================================================================================

    function test_constructor_setsImmutableConfig() public {
        InkSpinMachine.Slot[] memory slots = _smallSlots();
        InkSpinMachine m = _deploy(_cfg(2), slots);
        assertEq(m.editionId(), EDITION);
        assertEq(m.provider(), address(provider));
        assertEq(m.eligibilitySigner(), signer);
        assertEq(m.perWalletLimit(), 2);
        assertEq(m.closesAt(), closesAt);
        assertEq(m.requestTimeout(), TIMEOUT);
        assertEq(uint8(m.state()), 0);
        assertEq(m.totalRemaining(), 6);
        assertEq(m.inventoryRevision(), 0);
        assertEq(m.pendingDrawId(), 0);
        assertEq(m.drawCount(), 0);
        assertEq(m.configurator(), configurator);
        assertEq(m.pauser(), pauserAddr);
        assertEq(m.treasurer(), treasurerAddr);
        InkSpinMachine.Slot[] memory got = m.getSlots();
        assertEq(got.length, 3);
        for (uint256 i = 0; i < 3; ++i) {
            assertEq(got[i].token, slots[i].token);
            assertEq(got[i].amountPerCapsule, slots[i].amountPerCapsule);
            assertEq(got[i].initialCount, slots[i].initialCount);
        }
        uint32[] memory rem = m.remainingCounts();
        assertEq(rem[0], 3);
        assertEq(rem[1], 2);
        assertEq(rem[2], 1);
    }

    function test_configHash_matchesHelperAndIndependentEncoding() public {
        InkSpinMachine.Slot[] memory slots = _smallSlots();
        vm.recordLogs();
        InkSpinMachine m = _deploy(_cfg(2), slots);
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
            entryToken: address(0),
            entryPrice: 0
        });
        assertEq(m.configHash(), m.computeConfigHash(h, slots));
        assertEq(m.configHash(), _independentHash(h, slots));

        // Configured event carries the hash (topic 2) and the edition id (topic 1).
        bytes32 sig = keccak256(
            "Configured(bytes32,bytes32,uint256,address,address,uint32,uint64,uint64,(address,uint256,uint32)[],address,uint256)"
        );
        bool found;
        for (uint256 i = 0; i < logs.length; ++i) {
            if (logs[i].topics[0] == sig) {
                found = true;
                assertEq(logs[i].topics[1], EDITION);
                assertEq(logs[i].topics[2], m.configHash());
                (uint256 chainId,,,,,, InkSpinMachine.Slot[] memory emitted,,) = abi.decode(
                    logs[i].data,
                    (uint256, address, address, uint32, uint64, uint64, InkSpinMachine.Slot[], address, uint256)
                );
                assertEq(chainId, block.chainid);
                assertEq(emitted.length, 3);
                assertEq(emitted[2].token, slots[2].token);
            }
        }
        assertTrue(found, "Configured emitted");

        // Any change to a committed parameter changes the hash.
        h.perWalletLimit = 3;
        assertTrue(m.configHash() != m.computeConfigHash(h, slots));
        h.perWalletLimit = 2;
        slots[0].initialCount = 4;
        assertTrue(m.configHash() != m.computeConfigHash(h, slots));
    }

    /// @dev Flat eleven-value abi.encode built by hand: 8 head words, array offset 0x160, entryToken,
    ///      entryPrice, then the array tail.
    function _independentHash(InkSpinMachine.ConfigHashInput memory h, InkSpinMachine.Slot[] memory slots)
        internal
        pure
        returns (bytes32)
    {
        bytes memory out = abi.encodePacked(
            h.chainId,
            uint256(uint160(h.machine)),
            h.editionId,
            uint256(uint160(h.provider)),
            uint256(uint160(h.eligibilitySigner)),
            uint256(h.perWalletLimit),
            uint256(h.closesAt),
            uint256(h.requestTimeout)
        );
        out = abi.encodePacked(out, uint256(0x160), uint256(uint160(h.entryToken)), h.entryPrice, slots.length);
        for (uint256 i = 0; i < slots.length; ++i) {
            out = abi.encodePacked(
                out, uint256(uint160(slots[i].token)), slots[i].amountPerCapsule, uint256(slots[i].initialCount)
            );
        }
        return keccak256(out);
    }

    function test_constructor_rejectsBadScalars() public {
        InkSpinMachine.Slot[] memory slots = _smallSlots();
        InkSpinMachine.Config memory c;

        c = _cfg(1);
        c.provider = address(0);
        vm.expectRevert(InkSpinMachine.ZeroAddress.selector);
        new InkSpinMachine(c, slots);

        c = _cfg(1);
        c.provider = makeAddr("eoaProvider");
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.NotAContract.selector, c.provider));
        new InkSpinMachine(c, slots);

        c = _cfg(1);
        c.eligibilitySigner = address(0);
        vm.expectRevert(InkSpinMachine.ZeroAddress.selector);
        new InkSpinMachine(c, slots);

        c = _cfg(1);
        c.configurator = address(0);
        vm.expectRevert(InkSpinMachine.ZeroAddress.selector);
        new InkSpinMachine(c, slots);

        c = _cfg(1);
        c.pauser = address(0);
        vm.expectRevert(InkSpinMachine.ZeroAddress.selector);
        new InkSpinMachine(c, slots);

        c = _cfg(1);
        c.treasurer = address(0);
        vm.expectRevert(InkSpinMachine.ZeroAddress.selector);
        new InkSpinMachine(c, slots);

        c = _cfg(0);
        vm.expectRevert(InkSpinMachine.InvalidPerWalletLimit.selector);
        new InkSpinMachine(c, slots);

        c = _cfg(1);
        c.closesAt = uint64(block.timestamp);
        vm.expectRevert(InkSpinMachine.InvalidClosesAt.selector);
        new InkSpinMachine(c, slots);

        c = _cfg(1);
        c.requestTimeout = 59;
        vm.expectRevert(InkSpinMachine.InvalidRequestTimeout.selector);
        new InkSpinMachine(c, slots);

        c = _cfg(1);
        c.requestTimeout = 30 days + 1;
        vm.expectRevert(InkSpinMachine.InvalidRequestTimeout.selector);
        new InkSpinMachine(c, slots);
    }

    function test_constructor_rejectsBadSlots() public {
        InkSpinMachine.Config memory c = _cfg(1);
        InkSpinMachine.Slot[] memory slots;

        slots = new InkSpinMachine.Slot[](0);
        vm.expectRevert(InkSpinMachine.InvalidSlotCount.selector);
        new InkSpinMachine(c, slots);

        slots = new InkSpinMachine.Slot[](33);
        for (uint256 i = 0; i < 33; ++i) {
            slots[i] = InkSpinMachine.Slot(address(new MockERC20("T", "T", 18)), 1, 1);
        }
        vm.expectRevert(InkSpinMachine.InvalidSlotCount.selector);
        new InkSpinMachine(c, slots);

        slots = _smallSlots();
        slots[1].token = address(0);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.InvalidSlot.selector, 1));
        new InkSpinMachine(c, slots);

        slots = _smallSlots();
        slots[2].amountPerCapsule = 0;
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.InvalidSlot.selector, 2));
        new InkSpinMachine(c, slots);

        slots = _smallSlots();
        slots[0].initialCount = 0;
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.InvalidSlot.selector, 0));
        new InkSpinMachine(c, slots);

        slots = _smallSlots();
        slots[1].token = makeAddr("notAToken");
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.NotAContract.selector, slots[1].token));
        new InkSpinMachine(c, slots);

        slots = _smallSlots();
        slots[2].token = slots[0].token;
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.DuplicateToken.selector, slots[0].token));
        new InkSpinMachine(c, slots);

        slots = _smallSlots();
        slots[0].initialCount = 9_996; // 9_996 + 2 + 1 = 9_999 -> ok
        new InkSpinMachine(c, slots);
        slots[0].initialCount = 9_998; // 10_001 -> too many
        vm.expectRevert(InkSpinMachine.TooManyCapsules.selector);
        new InkSpinMachine(c, slots);
    }

    function test_maxSlotsAndMaxCapsulesAccepted() public {
        InkSpinMachine.Slot[] memory slots = new InkSpinMachine.Slot[](32);
        for (uint256 i = 0; i < 32; ++i) {
            slots[i] = InkSpinMachine.Slot(address(new MockERC20("T", "T", 18)), 1, i == 0 ? 9_969 : 1);
        }
        InkSpinMachine m = new InkSpinMachine(_cfg(1), slots);
        assertEq(m.totalRemaining(), 10_000);
        assertEq(m.slotCount(), 32);
    }

    // =========================================================================================
    // Roles
    // =========================================================================================

    function test_roles_areSeparated() public {
        InkSpinMachine m = _deploy(_cfg(1), _smallSlots());
        _fundAll(m);

        address[4] memory wrongForOpen = [pauserAddr, treasurerAddr, stranger, sponsor];
        for (uint256 i = 0; i < 4; ++i) {
            vm.prank(wrongForOpen[i]);
            vm.expectRevert(
                abi.encodeWithSelector(
                    InkSpinMachine.Unauthorized.selector, InkSpinMachine.Role.Configurator, wrongForOpen[i]
                )
            );
            m.open();
        }
        address[3] memory wrongForPause = [configurator, treasurerAddr, stranger];
        for (uint256 i = 0; i < 3; ++i) {
            vm.prank(wrongForPause[i]);
            vm.expectRevert(
                abi.encodeWithSelector(
                    InkSpinMachine.Unauthorized.selector, InkSpinMachine.Role.Pauser, wrongForPause[i]
                )
            );
            m.pause();
        }
        address[3] memory wrongForTreasury = [configurator, pauserAddr, stranger];
        for (uint256 i = 0; i < 3; ++i) {
            vm.startPrank(wrongForTreasury[i]);
            bytes memory err = abi.encodeWithSelector(
                InkSpinMachine.Unauthorized.selector, InkSpinMachine.Role.Treasurer, wrongForTreasury[i]
            );
            vm.expectRevert(err);
            m.withdrawSurplus(address(tokens[0]), wrongForTreasury[i], 1);
            vm.expectRevert(err);
            m.releaseInventory(address(tokens[0]), wrongForTreasury[i]);
            vm.expectRevert(err);
            m.withdrawFees(payable(wrongForTreasury[i]), 1);
            vm.stopPrank();
        }
    }

    function test_roles_twoStepHandover() public {
        InkSpinMachine m = _deploy(_cfg(1), _smallSlots());
        address multisig = makeAddr("multisig");
        InkSpinMachine.Role role = InkSpinMachine.Role.Pauser;

        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.Unauthorized.selector, role, stranger));
        m.transferRole(role, stranger);

        // The treasurer cannot hand over the pauser role.
        vm.prank(treasurerAddr);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.Unauthorized.selector, role, treasurerAddr));
        m.transferRole(role, treasurerAddr);

        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.RoleTransferStarted(role, pauserAddr, multisig);
        vm.prank(pauserAddr);
        m.transferRole(role, multisig);
        assertEq(m.pauser(), pauserAddr, "still the old holder until accepted");
        assertEq(m.pendingRoleHolder(role), multisig);

        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.NotPendingRoleHolder.selector, role, stranger));
        m.acceptRole(role);

        // A nominee for one role cannot accept another role.
        vm.prank(multisig);
        vm.expectRevert(
            abi.encodeWithSelector(
                InkSpinMachine.NotPendingRoleHolder.selector, InkSpinMachine.Role.Treasurer, multisig
            )
        );
        m.acceptRole(InkSpinMachine.Role.Treasurer);

        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.RoleTransferred(role, pauserAddr, multisig);
        vm.prank(multisig);
        m.acceptRole(role);
        assertEq(m.pauser(), multisig);
        assertEq(m.roleHolder(role), multisig);
        assertEq(m.pendingRoleHolder(role), address(0));

        vm.prank(pauserAddr);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.Unauthorized.selector, role, pauserAddr));
        m.pause();
        vm.prank(multisig);
        m.pause();
        assertTrue(m.paused());
    }

    function test_roles_nominationCanBeCancelled() public {
        InkSpinMachine m = _deploy(_cfg(1), _smallSlots());
        InkSpinMachine.Role role = InkSpinMachine.Role.Treasurer;
        vm.startPrank(treasurerAddr);
        m.transferRole(role, stranger);
        m.transferRole(role, address(0));
        vm.stopPrank();
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.NotPendingRoleHolder.selector, role, stranger));
        m.acceptRole(role);
        assertEq(m.treasurer(), treasurerAddr);
    }

    function test_pause_semantics() public {
        InkSpinMachine m = _openSmall(1);
        vm.prank(pauserAddr);
        vm.expectRevert(InkSpinMachine.NotPaused.selector);
        m.unpause();
        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.Paused(pauserAddr);
        vm.prank(pauserAddr);
        m.pause();
        vm.prank(pauserAddr);
        vm.expectRevert(InkSpinMachine.AlreadyPaused.selector);
        m.pause();
        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.Unpaused(pauserAddr);
        vm.prank(pauserAddr);
        m.unpause();
        assertFalse(m.paused());
    }

    // =========================================================================================
    // Funding and opening
    // =========================================================================================

    function test_fund_exactDeltaAndEvents() public {
        InkSpinMachine m = _deploy(_cfg(1), _smallSlots());
        tokens[0].mint(sponsor, 300e18);
        vm.startPrank(sponsor);
        tokens[0].approve(address(m), 300e18);
        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.Funded(address(tokens[0]), sponsor, 120e18, 120e18);
        m.fund(address(tokens[0]), 120e18);
        vm.expectRevert(InkSpinMachine.ZeroAmount.selector);
        m.fund(address(tokens[0]), 0);
        vm.stopPrank();
        assertEq(tokens[0].balanceOf(address(m)), 120e18);

        MockERC20 other = new MockERC20("Other", "OTH", 18);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.UnknownToken.selector, address(other)));
        m.fund(address(other), 1);
    }

    function test_fund_rejectsFeeOnTransferToken() public {
        FeeOnTransferToken tax = new FeeOnTransferToken();
        InkSpinMachine.Slot[] memory slots = new InkSpinMachine.Slot[](1);
        slots[0] = InkSpinMachine.Slot(address(tax), 100, 10);
        InkSpinMachine m = _deploy(_cfg(1), slots);
        tax.mint(sponsor, 10_000);
        vm.startPrank(sponsor);
        tax.approve(address(m), 10_000);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.FundingDeltaMismatch.selector, address(tax), 1000, 990));
        m.fund(address(tax), 1000);
        vm.stopPrank();
        assertEq(tax.balanceOf(address(m)), 0);
        assertEq(tax.balanceOf(sponsor), 10_000, "nothing taken");
    }

    function test_open_requiresFullPrefunding() public {
        InkSpinMachine m = _deploy(_cfg(1), _smallSlots());
        // Fund slot 0 and 1 completely, slot 2 one unit short.
        tokens[0].mint(address(m), 300e18);
        tokens[1].mint(address(m), 10e6);
        tokens[2].mint(address(m), 9_999);
        vm.prank(configurator);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.Underfunded.selector, address(tokens[2]), 10_000, 9_999));
        m.open();
        assertEq(uint8(m.state()), 0);

        // No draw is possible in Draft.
        bytes memory sig = _sign(m, alice, 1, uint64(block.timestamp + 60));
        vm.prank(alice);
        vm.expectRevert(
            abi.encodeWithSelector(
                InkSpinMachine.WrongState.selector, InkSpinMachine.State.Open, InkSpinMachine.State.Draft
            )
        );
        m.requestDraw(0, 1, uint64(block.timestamp + 60), sig);

        tokens[2].mint(address(m), 1);
        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.Opened(0, 6, uint64(block.timestamp));
        vm.prank(configurator);
        m.open();
        assertEq(uint8(m.state()), 1);

        vm.prank(configurator);
        vm.expectRevert(
            abi.encodeWithSelector(
                InkSpinMachine.WrongState.selector, InkSpinMachine.State.Draft, InkSpinMachine.State.Open
            )
        );
        m.open();
    }

    function test_open_refusedAfterClosesAt() public {
        InkSpinMachine m = _deploy(_cfg(1), _smallSlots());
        _fundAll(m);
        vm.warp(closesAt);
        vm.prank(configurator);
        vm.expectRevert(InkSpinMachine.EditionEnded.selector);
        m.open();
    }

    function test_fees_separateFromRewards() public {
        InkSpinMachine m = _openSmall(1);
        assertEq(m.feeBalance(), 10 ether);
        assertEq(address(m).balance, 10 ether);

        (bool ok,) = address(m).call{value: 1 ether}("");
        assertFalse(ok, "plain ETH rejected");
        vm.expectRevert(InkSpinMachine.ZeroAmount.selector);
        m.fundFees{value: 0}();

        uint256 providerBefore = address(provider).balance;
        uint256 drawId = _request(m, alice);
        assertEq(m.feeBalance(), 10 ether - FEE);
        assertEq(address(provider).balance, providerBefore + FEE);
        assertEq(alice.balance, 0, "player paid nothing");
        _fulfill(m, drawId, 6);
        m.finalize(drawId);

        address payable to = payable(makeAddr("feeSink"));
        vm.startPrank(treasurerAddr);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.InsufficientFeeBudget.selector, 10 ether, 10 ether - FEE));
        m.withdrawFees(to, 10 ether);
        m.withdrawFees(to, 10 ether - FEE);
        vm.stopPrank();
        assertEq(to.balance, 10 ether - FEE);
        assertEq(m.feeBalance(), 0);
        _assertSolvent(m);

        // No fee budget -> new requests refused, nonce not consumed.
        uint256 nonce = 77;
        uint64 expiry = uint64(block.timestamp + 60);
        bytes memory sig = _sign(m, bob, nonce, expiry);
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.InsufficientFeeBudget.selector, FEE, 0));
        m.requestDraw(1, nonce, expiry, sig);
        assertFalse(m.nonceUsed(bob, nonce));

        vm.prank(sponsor);
        m.fundFees{value: FEE}();
        vm.prank(bob);
        m.requestDraw(1, nonce, expiry, sig);
        assertTrue(m.nonceUsed(bob, nonce));
    }

    // =========================================================================================
    // Request: eligibility and gating
    // =========================================================================================

    function test_request_happyPathRecordsEverything() public {
        InkSpinMachine m = _openSmall(2);
        uint256 nonce = 42;
        uint64 expiry = uint64(block.timestamp + 5 minutes);
        bytes memory sig = _sign(m, alice, nonce, expiry);

        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.AuthorizationConsumed(alice, nonce, 1);
        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.ProviderFeePaid(1, FEE, 10 ether - FEE);
        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.DrawRequested(1, alice, 1, 0, 6, uint64(block.timestamp) + TIMEOUT);
        vm.prank(alice);
        uint256 drawId = m.requestDraw(0, nonce, expiry, sig);

        assertEq(drawId, 1);
        assertEq(m.pendingDrawId(), 1);
        assertEq(m.drawCount(), 1);
        assertEq(m.drawsUsed(alice), 1);
        assertTrue(m.nonceUsed(alice, nonce));
        InkSpinMachine.Draw memory d = m.getDraw(1);
        assertEq(d.player, alice);
        assertEq(d.requestId, 1);
        assertEq(uint8(d.status), uint8(InkSpinMachine.DrawStatus.Requested));
        assertEq(d.revisionAtRequest, 0);
        assertEq(d.totalBefore, 6);
        assertEq(d.deadline, uint64(block.timestamp) + TIMEOUT);
        assertEq(d.token, address(0));
        assertEq(d.amount, 0);
        uint256[] memory mine = m.drawsOf(alice);
        assertEq(mine.length, 1);
        assertEq(mine[0], 1);
        // Player granted no allowance and holds no tokens.
        for (uint256 i = 0; i < 3; ++i) {
            assertEq(tokens[i].allowance(alice, address(m)), 0);
            assertEq(tokens[i].balanceOf(alice), 0);
        }
        // Inventory untouched until settlement.
        assertEq(m.totalRemaining(), 6);
        assertEq(m.inventoryRevision(), 0);
    }

    function test_request_wrongSigner() public {
        InkSpinMachine m = _openSmall(1);
        uint64 expiry = uint64(block.timestamp + 60);
        bytes memory sig = _signWith(0xBADBAD, m, alice, 1, expiry);
        vm.prank(alice);
        vm.expectRevert(InkSpinMachine.InvalidSignature.selector);
        m.requestDraw(0, 1, expiry, sig);
        assertFalse(m.nonceUsed(alice, 1));
        assertEq(m.drawsUsed(alice), 0);
    }

    function test_request_wrongAccount() public {
        InkSpinMachine m = _openSmall(1);
        uint64 expiry = uint64(block.timestamp + 60);
        bytes memory sig = _sign(m, alice, 1, expiry); // issued to alice
        vm.prank(bob); // used by bob: non-transferable
        vm.expectRevert(InkSpinMachine.InvalidSignature.selector);
        m.requestDraw(0, 1, expiry, sig);
    }

    function test_request_wrongChain() public {
        InkSpinMachine m = _openSmall(1);
        uint64 expiry = uint64(block.timestamp + 60);
        // Signature produced for the same contract address on another chain id.
        uint256 original = block.chainid;
        vm.chainId(57073);
        bytes memory foreignSig = _sign(m, alice, 1, expiry);
        vm.chainId(original);
        vm.prank(alice);
        vm.expectRevert(InkSpinMachine.InvalidSignature.selector);
        m.requestDraw(0, 1, expiry, foreignSig);

        // And a signature for this chain is useless once the chain id differs (fork/replay).
        bytes memory sig = _sign(m, alice, 1, expiry);
        vm.chainId(763373);
        vm.prank(alice);
        vm.expectRevert(InkSpinMachine.InvalidSignature.selector);
        m.requestDraw(0, 1, expiry, sig);
    }

    function test_request_wrongVerifyingContract() public {
        InkSpinMachine m1 = _openSmall(1);
        InkSpinMachine m2 = _openSmall(1); // same edition id, different address
        uint64 expiry = uint64(block.timestamp + 60);
        bytes memory sigForM1 = _sign(m1, alice, 1, expiry);
        vm.prank(alice);
        vm.expectRevert(InkSpinMachine.InvalidSignature.selector);
        m2.requestDraw(0, 1, expiry, sigForM1);
        assertTrue(m1.domainSeparator() != m2.domainSeparator());
    }

    function test_request_wrongEdition() public {
        InkSpinMachine m = _openSmall(1);
        uint64 expiry = uint64(block.timestamp + 60);
        // Correct domain, but a different edition id inside the struct.
        bytes32 structHash = keccak256(
            abi.encode(m.DRAW_AUTHORIZATION_TYPEHASH(), alice, keccak256("other-edition"), uint256(1), expiry)
        );
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", m.domainSeparator(), structHash));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(SIGNER_PK, digest);
        vm.prank(alice);
        vm.expectRevert(InkSpinMachine.InvalidSignature.selector);
        m.requestDraw(0, 1, expiry, abi.encodePacked(r, s, v));
    }

    function test_authorizationDigest_matchesEip712Spec() public {
        InkSpinMachine m = _openSmall(1);
        uint64 expiry = uint64(block.timestamp + 60);
        bytes32 domain = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("InkSpinMachine"),
                keccak256("1"),
                block.chainid,
                address(m)
            )
        );
        assertEq(m.domainSeparator(), domain);
        bytes32 structHash = keccak256(
            abi.encode(
                keccak256("DrawAuthorization(address player,bytes32 editionId,uint256 nonce,uint64 expiry)"),
                alice,
                EDITION,
                uint256(9),
                expiry
            )
        );
        assertEq(m.authorizationDigest(alice, 9, expiry), keccak256(abi.encodePacked("\x19\x01", domain, structHash)));
    }

    function test_request_tamperedFieldsAndMalformedSignatures() public {
        InkSpinMachine m = _openSmall(1);
        uint64 expiry = uint64(block.timestamp + 60);
        bytes memory sig = _sign(m, alice, 1, expiry);

        vm.startPrank(alice);
        vm.expectRevert(InkSpinMachine.InvalidSignature.selector);
        m.requestDraw(0, 2, expiry, sig); // different nonce
        vm.expectRevert(InkSpinMachine.InvalidSignature.selector);
        m.requestDraw(0, 1, expiry + 1, sig); // extended expiry
        vm.expectRevert(InkSpinMachine.InvalidSignature.selector);
        m.requestDraw(0, 1, expiry, hex""); // empty
        vm.expectRevert(InkSpinMachine.InvalidSignature.selector);
        m.requestDraw(0, 1, expiry, hex"deadbeef"); // wrong length

        // High-s (malleated) twin of a valid signature is rejected.
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(SIGNER_PK, m.authorizationDigest(alice, 1, expiry));
        uint256 n = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141;
        bytes memory malleated = abi.encodePacked(r, bytes32(n - uint256(s)), v == 27 ? uint8(28) : uint8(27));
        vm.expectRevert(InkSpinMachine.InvalidSignature.selector);
        m.requestDraw(0, 1, expiry, malleated);
        vm.stopPrank();
        assertFalse(m.nonceUsed(alice, 1));
    }

    function test_request_replayRejected() public {
        InkSpinMachine m = _openSmall(5);
        uint64 expiry = uint64(block.timestamp + 10 minutes);
        bytes memory sig = _sign(m, alice, 7, expiry);
        vm.prank(alice);
        uint256 drawId = m.requestDraw(0, 7, expiry, sig);
        _fulfill(m, drawId, 6);
        m.finalize(drawId);

        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.NonceAlreadyUsed.selector, alice, 7));
        m.requestDraw(1, 7, expiry, sig);
    }

    function test_request_expiredAuthorization() public {
        InkSpinMachine m = _openSmall(1);
        uint64 expiry = uint64(block.timestamp + 60);
        bytes memory sig = _sign(m, alice, 1, expiry);
        vm.warp(expiry + 1);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.AuthorizationExpired.selector, expiry));
        m.requestDraw(0, 1, expiry, sig);
        // Exactly at expiry is still valid.
        vm.warp(expiry);
        vm.prank(alice);
        m.requestDraw(0, 1, expiry, sig);
    }

    function test_request_staleInventoryRevision() public {
        InkSpinMachine m = _openSmall(1);
        // Bob signs up for revision 0 odds, but alice settles first.
        uint64 expiry = uint64(block.timestamp + 10 minutes);
        bytes memory bobSig = _sign(m, bob, 500, expiry);
        _settle(m, alice, 6);
        assertEq(m.inventoryRevision(), 1);

        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.StaleRevision.selector, 0, 1));
        m.requestDraw(0, 500, expiry, bobSig);
        assertFalse(m.nonceUsed(bob, 500), "nonce survives a refused request");

        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.StaleRevision.selector, 2, 1));
        m.requestDraw(2, 500, expiry, bobSig);

        vm.prank(bob);
        m.requestDraw(1, 500, expiry, bobSig); // same authorization, accepted odds
        assertEq(m.getDraw(2).revisionAtRequest, 1);
    }

    function test_request_perWalletLimitEnforcedOnDirectCalls() public {
        InkSpinMachine m = _openSmall(2);
        _settle(m, alice, 6);
        _settle(m, alice, 6);
        assertEq(m.drawsUsed(alice), 2);

        // A perfectly valid fresh authorization does not lift the on-chain limit.
        uint64 expiry = uint64(block.timestamp + 60);
        bytes memory sig = _sign(m, alice, 999, expiry);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.WalletLimitReached.selector, alice));
        m.requestDraw(2, 999, expiry, sig);

        _settle(m, bob, 6); // other wallets unaffected
        assertEq(m.drawsUsed(bob), 1);
    }

    function test_request_oneInFlightPerMachine() public {
        InkSpinMachine m = _openSmall(1);
        uint256 drawId = _request(m, alice);
        uint64 expiry = uint64(block.timestamp + 60);
        bytes memory sig = _sign(m, bob, 1, expiry);

        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.DrawInProgress.selector, drawId));
        m.requestDraw(0, 1, expiry, sig);

        _fulfill(m, drawId, 6);
        // Still in flight until finalized.
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.DrawInProgress.selector, drawId));
        m.requestDraw(0, 1, expiry, sig);

        m.finalize(drawId);
        vm.prank(bob);
        m.requestDraw(1, 1, expiry, sig);
    }

    function test_request_refusedWhilePausedAndAfterEnd() public {
        InkSpinMachine m = _openSmall(1);
        uint64 expiry = uint64(closesAt + 1 days);
        bytes memory sig = _sign(m, alice, 1, expiry);

        vm.prank(pauserAddr);
        m.pause();
        vm.prank(alice);
        vm.expectRevert(InkSpinMachine.MachinePaused.selector);
        m.requestDraw(0, 1, expiry, sig);
        vm.prank(pauserAddr);
        m.unpause();

        vm.warp(closesAt);
        vm.prank(alice);
        vm.expectRevert(InkSpinMachine.EditionEnded.selector);
        m.requestDraw(0, 1, expiry, sig);
        assertFalse(m.nonceUsed(alice, 1));
    }

    function test_request_synchronousProviderRejected() public {
        SyncProvider sync = new SyncProvider();
        InkSpinMachine.Config memory c = _cfg(1);
        c.provider = address(sync);
        InkSpinMachine m = _deploy(c, _smallSlots());
        _fundAll(m);
        vm.prank(configurator);
        m.open();
        uint64 expiry = uint64(block.timestamp + 60);
        bytes memory sig = _sign(m, alice, 1, expiry);
        vm.prank(alice);
        vm.expectRevert(InkSpinMachine.SynchronousCallback.selector);
        m.requestDraw(0, 1, expiry, sig);
        assertEq(m.pendingDrawId(), 0);
        assertFalse(m.nonceUsed(alice, 1));
    }

    // =========================================================================================
    // Callback authentication
    // =========================================================================================

    function test_callback_onlyProvider() public {
        InkSpinMachine m = _openSmall(1);
        uint256 drawId = _request(m, alice);
        uint256 requestId = m.getDraw(drawId).requestId;

        address[5] memory callers = [stranger, alice, configurator, pauserAddr, treasurerAddr];
        for (uint256 i = 0; i < 5; ++i) {
            vm.prank(callers[i]);
            vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.NotProvider.selector, callers[i]));
            m.fulfillRandomness(requestId, 5);
        }
        // The mock's fulfiller cannot bypass the mock either.
        vm.prank(fulfiller);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.NotProvider.selector, fulfiller));
        m.fulfillRandomness(requestId, 5);

        // A different provider instance is not the immutable provider.
        MockRandomnessProvider other = new MockRandomnessProvider(fulfiller, 0);
        vm.prank(address(other));
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.NotProvider.selector, address(other)));
        m.fulfillRandomness(requestId, 5);

        assertEq(uint8(m.getDraw(drawId).status), uint8(InkSpinMachine.DrawStatus.Requested));
    }

    function test_callback_mismatchedRequestId() public {
        InkSpinMachine m = _openSmall(1);
        uint256 drawId = _request(m, alice);
        uint256 requestId = m.getDraw(drawId).requestId;

        vm.startPrank(address(provider));
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.UnknownRequest.selector, requestId + 1));
        m.fulfillRandomness(requestId + 1, 5);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.UnknownRequest.selector, 0));
        m.fulfillRandomness(0, 5);
        vm.stopPrank();
        assertEq(uint8(m.getDraw(drawId).status), uint8(InkSpinMachine.DrawStatus.Requested));
    }

    function test_callback_withNoPendingRequest() public {
        InkSpinMachine m = _openSmall(1);
        vm.prank(address(provider));
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.UnknownRequest.selector, 1));
        m.fulfillRandomness(1, 5);
        vm.prank(address(provider));
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.UnknownRequest.selector, 0));
        m.fulfillRandomness(0, 5);
    }

    function test_callback_doubleDeliveryCannotChangeWord() public {
        InkSpinMachine m = _openSmall(1);
        uint256 drawId = _request(m, alice);
        uint256 requestId = m.getDraw(drawId).requestId;

        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.RandomnessDelivered(drawId, requestId, 6);
        vm.prank(address(provider));
        m.fulfillRandomness(requestId, 6); // index 0 -> slot 0

        vm.prank(address(provider));
        vm.expectRevert(
            abi.encodeWithSelector(
                InkSpinMachine.InvalidDrawStatus.selector, drawId, InkSpinMachine.DrawStatus.WordDelivered
            )
        );
        m.fulfillRandomness(requestId, 11); // would be index 5 -> slot 2
        assertEq(m.getDraw(drawId).word, 6);

        m.finalize(drawId);
        assertEq(m.getDraw(drawId).slot, 0);

        // Replay after settlement.
        vm.prank(address(provider));
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.UnknownRequest.selector, requestId));
        m.fulfillRandomness(requestId, 11);
        assertEq(m.getDraw(drawId).word, 6);
        assertEq(m.totalRemaining(), 5);
    }

    function test_callback_staleRequestWhileNewDrawPending() public {
        InkSpinMachine m = _openSmall(1);
        uint256 first = _settle(m, alice, 6);
        uint256 oldRequestId = m.getDraw(first).requestId;
        uint256 second = _request(m, bob);

        vm.prank(address(provider));
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.UnknownRequest.selector, oldRequestId));
        m.fulfillRandomness(oldRequestId, 11);
        assertEq(uint8(m.getDraw(second).status), uint8(InkSpinMachine.DrawStatus.Requested));
        assertEq(m.getDraw(first).word, 6);
    }

    function test_callback_zeroWordIsValid() public {
        InkSpinMachine m = _openSmall(1);
        uint256 drawId = _request(m, alice);
        _fulfill(m, drawId, 0);
        InkSpinMachine.Draw memory d = m.getDraw(drawId);
        assertEq(uint8(d.status), uint8(InkSpinMachine.DrawStatus.WordDelivered), "zero word is delivered");
        assertEq(d.word, 0);

        // Still cannot be replaced.
        vm.prank(address(provider));
        vm.expectRevert(
            abi.encodeWithSelector(
                InkSpinMachine.InvalidDrawStatus.selector, drawId, InkSpinMachine.DrawStatus.WordDelivered
            )
        );
        m.fulfillRandomness(d.requestId, 1234);

        uint256 expectedIndex = m.toIndex(0, 6);
        m.finalize(drawId);
        d = m.getDraw(drawId);
        assertEq(uint8(d.status), uint8(InkSpinMachine.DrawStatus.Settled));
        assertEq(d.index, expectedIndex);
        assertEq(d.word, 0);
        assertEq(d.serial, 1);
    }

    function test_callback_fulfillFinalizeClaimWhilePaused() public {
        InkSpinMachine m = _openSmall(1);
        uint256 drawId = _request(m, alice);
        vm.prank(pauserAddr);
        m.pause();

        _fulfill(m, drawId, 9); // index 3 -> slot 1
        vm.prank(stranger);
        m.finalize(drawId);
        vm.prank(stranger);
        m.claim(drawId);
        assertEq(tokens[1].balanceOf(alice), 5e6);
        assertEq(m.pendingDrawId(), 0);
        assertTrue(m.paused());
        _assertSolvent(m);
    }

    // =========================================================================================
    // Finalization
    // =========================================================================================

    function test_finalize_settlesExactlyOneSlot() public {
        InkSpinMachine m = _openSmall(1);
        uint256 drawId = _request(m, alice);
        _fulfill(m, drawId, 6 + 4); // index 4 -> slot 1 (cumulative 3, 5, 6)

        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.DrawSettled(drawId, alice, 1, 4, 6, 2, address(tokens[1]), 5e6, 1, 1);
        vm.prank(stranger); // permissionless
        m.finalize(drawId);

        InkSpinMachine.Draw memory d = m.getDraw(drawId);
        assertEq(uint8(d.status), uint8(InkSpinMachine.DrawStatus.Settled));
        assertEq(d.slot, 1);
        assertEq(d.index, 4);
        assertEq(d.totalBefore, 6);
        assertEq(d.slotCountBefore, 2);
        assertEq(d.serial, 1);
        assertEq(d.token, address(tokens[1]));
        assertEq(d.amount, 5e6);
        uint32[] memory rem = m.remainingCounts();
        assertEq(rem[0], 3);
        assertEq(rem[1], 1);
        assertEq(rem[2], 1);
        assertEq(m.totalRemaining(), 5);
        assertEq(m.inventoryRevision(), 1);
        assertEq(m.settledCount(), 1);
        assertEq(m.pendingDrawId(), 0);
        assertEq(m.unclaimed(address(tokens[1])), 5e6);
        // Protected amount is unchanged by settlement: inventory moved to claims.
        assertEq(m.protectedAmount(address(tokens[1])), 10e6);
        _assertSolvent(m);
    }

    function test_finalize_requiresDeliveredWordAndRunsOnce() public {
        InkSpinMachine m = _openSmall(1);
        vm.expectRevert(
            abi.encodeWithSelector(InkSpinMachine.InvalidDrawStatus.selector, 1, InkSpinMachine.DrawStatus.None)
        );
        m.finalize(1);

        uint256 drawId = _request(m, alice);
        vm.expectRevert(
            abi.encodeWithSelector(
                InkSpinMachine.InvalidDrawStatus.selector, drawId, InkSpinMachine.DrawStatus.Requested
            )
        );
        m.finalize(drawId);

        _fulfill(m, drawId, 6);
        m.finalize(drawId);
        vm.expectRevert(
            abi.encodeWithSelector(InkSpinMachine.InvalidDrawStatus.selector, drawId, InkSpinMachine.DrawStatus.Settled)
        );
        m.finalize(drawId);
        assertEq(m.totalRemaining(), 5);
    }

    function test_finalize_everyInitialIndexMapsToExpectedSlot() public {
        // counts 3 / 2 / 1 -> indexes 0,1,2 | 3,4 | 5
        uint8[6] memory expected = [0, 0, 0, 1, 1, 2];
        for (uint256 idx = 0; idx < 6; ++idx) {
            InkSpinMachine m = _openSmall(1);
            uint256 drawId = _settle(m, alice, 6 + idx);
            InkSpinMachine.Draw memory d = m.getDraw(drawId);
            assertEq(d.index, idx);
            assertEq(d.slot, expected[idx]);
        }
    }

    // =========================================================================================
    // Stall, halt and delayed valid response
    // =========================================================================================

    function test_stall_haltsThenLateFulfillmentRecovers() public {
        InkSpinMachine m = _openSmall(2);
        uint256 earlier = _settle(m, bob, 6); // an earlier, unclaimed win
        uint256 drawId = _request(m, alice);
        InkSpinMachine.Draw memory d = m.getDraw(drawId);

        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.DeadlineNotReached.selector, d.deadline));
        m.flagStalled(drawId);
        vm.warp(d.deadline); // exactly at the deadline: not yet
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.DeadlineNotReached.selector, d.deadline));
        m.flagStalled(drawId);

        vm.warp(d.deadline + 1);
        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.Stalled(drawId, d.requestId, d.deadline, stranger);
        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.Halted(drawId);
        vm.prank(stranger);
        m.flagStalled(drawId);
        assertTrue(m.halted());
        assertEq(m.haltedDrawId(), drawId);
        assertEq(m.pendingDrawId(), drawId, "the same request stays pending; no reroll");

        vm.expectRevert(InkSpinMachine.AlreadyHalted.selector);
        m.flagStalled(drawId);

        // Previous claims stay operable during the incident.
        m.claim(earlier);
        assertEq(tokens[0].balanceOf(bob), 100e18);

        // No new draw, no close, no second request for the stalled player.
        uint64 expiry = uint64(block.timestamp + 60);
        bytes memory sig = _sign(m, bob, 900, expiry);
        vm.prank(bob);
        vm.expectRevert(InkSpinMachine.MachineHalted.selector);
        m.requestDraw(1, 900, expiry, sig);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.DrawInProgress.selector, drawId));
        m.close();
        uint256 requestsBefore = provider.nextRequestId();

        // Delayed but valid response for the SAME request is accepted.
        vm.warp(block.timestamp + 3 days);
        _fulfill(m, drawId, 5 + 4); // n = 5 remaining, index 4 -> slot 2 (cumulative 2, 4, 5)
        assertTrue(m.halted(), "still halted until finalized");
        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.HaltCleared(drawId);
        m.finalize(drawId);
        assertFalse(m.halted());
        assertEq(m.haltedDrawId(), 0);
        assertEq(m.pendingDrawId(), 0);
        assertEq(m.getDraw(drawId).slot, 2);
        assertEq(provider.nextRequestId(), requestsBefore, "no replacement word was requested");

        m.claim(drawId);
        assertEq(tokens[2].balanceOf(alice), 10_000);

        // Machine is usable again.
        _settle(m, bob, 4);
        _assertSolvent(m);
    }

    function test_stall_cannotFlagWrongOrResolvedDraws() public {
        InkSpinMachine m = _openSmall(2);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.NotPendingDraw.selector, 0));
        m.flagStalled(0);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.NotPendingDraw.selector, 1));
        m.flagStalled(1);

        uint256 settled = _settle(m, alice, 6);
        uint256 drawId = _request(m, alice);
        vm.warp(block.timestamp + TIMEOUT + 1);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.NotPendingDraw.selector, settled));
        m.flagStalled(settled);

        // Once the word exists the draw is not stalled: anyone can finalize instead.
        _fulfill(m, drawId, 5);
        vm.expectRevert(
            abi.encodeWithSelector(
                InkSpinMachine.InvalidDrawStatus.selector, drawId, InkSpinMachine.DrawStatus.WordDelivered
            )
        );
        m.flagStalled(drawId);
        assertFalse(m.halted());
        m.finalize(drawId);
    }

    function test_stall_lateWordWithoutFlagStillSettles() public {
        InkSpinMachine m = _openSmall(1);
        uint256 drawId = _request(m, alice);
        vm.warp(closesAt + 10 days); // way past deadline and past the edition end
        _fulfill(m, drawId, 6);
        m.finalize(drawId);
        m.claim(drawId);
        assertEq(tokens[0].balanceOf(alice), 100e18);
        m.close();
        assertEq(uint8(m.state()), 2);
    }

    // =========================================================================================
    // Claims
    // =========================================================================================

    function test_claim_paysOnlyBoundPlayer() public {
        InkSpinMachine m = _openSmall(1);
        uint256 drawId = _settle(m, alice, 6 + 5); // slot 2, 10_000 units of an 8-decimals token
        uint256 machineBefore = tokens[2].balanceOf(address(m));

        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.Claimed(drawId, alice, address(tokens[2]), 10_000, stranger);
        vm.prank(stranger);
        m.claim(drawId);

        assertEq(tokens[2].balanceOf(alice), 10_000);
        assertEq(tokens[2].balanceOf(stranger), 0);
        assertEq(tokens[2].balanceOf(address(m)), machineBefore - 10_000);
        assertEq(m.unclaimed(address(tokens[2])), 0);
        assertEq(uint8(m.getDraw(drawId).status), uint8(InkSpinMachine.DrawStatus.Claimed));
        _assertSolvent(m);
    }

    function test_claim_doubleClaimReverts() public {
        InkSpinMachine m = _openSmall(1);
        uint256 drawId = _settle(m, alice, 6);
        m.claim(drawId);
        vm.expectRevert(
            abi.encodeWithSelector(InkSpinMachine.InvalidDrawStatus.selector, drawId, InkSpinMachine.DrawStatus.Claimed)
        );
        m.claim(drawId);
        vm.prank(alice);
        vm.expectRevert(
            abi.encodeWithSelector(InkSpinMachine.InvalidDrawStatus.selector, drawId, InkSpinMachine.DrawStatus.Claimed)
        );
        m.claim(drawId);
        assertEq(tokens[0].balanceOf(alice), 100e18);
    }

    function test_claim_requiresSettlement() public {
        InkSpinMachine m = _openSmall(1);
        vm.expectRevert(
            abi.encodeWithSelector(InkSpinMachine.InvalidDrawStatus.selector, 5, InkSpinMachine.DrawStatus.None)
        );
        m.claim(5);
        uint256 drawId = _request(m, alice);
        vm.expectRevert(
            abi.encodeWithSelector(
                InkSpinMachine.InvalidDrawStatus.selector, drawId, InkSpinMachine.DrawStatus.Requested
            )
        );
        m.claim(drawId);
        _fulfill(m, drawId, 6);
        vm.expectRevert(
            abi.encodeWithSelector(
                InkSpinMachine.InvalidDrawStatus.selector, drawId, InkSpinMachine.DrawStatus.WordDelivered
            )
        );
        m.claim(drawId);
    }

    /// @dev Two slots: a freezable 6-decimals token (2 capsules of 1e6) and a normal token (2 of 1e18).
    function _openFreezable() internal returns (InkSpinMachine m, FreezableToken frz, MockERC20 normal) {
        frz = new FreezableToken(6);
        normal = new MockERC20("Normal", "NRM", 18);
        InkSpinMachine.Slot[] memory slots = new InkSpinMachine.Slot[](2);
        slots[0] = InkSpinMachine.Slot(address(frz), 1e6, 2);
        slots[1] = InkSpinMachine.Slot(address(normal), 1e18, 2);
        m = _deploy(_cfg(4), slots);
        _fundAll(m);
        _open(m);
    }

    function test_claim_failedTransferKeepsClaimForRetry() public {
        (InkSpinMachine m, FreezableToken frz, MockERC20 normal) = _openFreezable();
        uint256 frozenDraw = _settle(m, alice, 4 + 0); // slot 0 (freezable)
        uint256 normalDraw = _settle(m, bob, 3 + 2); // n = 3, index 2 -> slot 1

        frz.setFrozen(true);
        vm.expectRevert(FreezableToken.Frozen.selector);
        m.claim(frozenDraw);
        assertEq(uint8(m.getDraw(frozenDraw).status), uint8(InkSpinMachine.DrawStatus.Settled), "still claimable");
        assertEq(m.unclaimed(address(frz)), 1e6);
        assertEq(frz.balanceOf(alice), 0);

        // Other tokens' claims keep working while one token is frozen.
        m.claim(normalDraw);
        assertEq(normal.balanceOf(bob), 1e18);

        // The treasurer cannot take the frozen, unclaimed reward either.
        vm.prank(treasurerAddr);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsSurplus.selector, address(frz), 1, 0));
        m.withdrawSurplus(address(frz), treasurerAddr, 1);

        frz.setFrozen(false);
        m.claim(frozenDraw); // retry succeeds
        assertEq(frz.balanceOf(alice), 1e6);
        assertEq(uint8(m.getDraw(frozenDraw).status), uint8(InkSpinMachine.DrawStatus.Claimed));
        _assertSolvent(m);
    }

    function test_deficientToken_refusesNewRequestsKeepsOtherClaims() public {
        (InkSpinMachine m, FreezableToken frz, MockERC20 normal) = _openFreezable();
        uint256 normalDraw = _settle(m, bob, 4 + 3); // slot 1
        assertTrue(m.isSolvent());

        frz.seize(address(m), 1); // issuer claws back a single base unit
        assertFalse(m.isSolvent());
        address[] memory bad = m.deficientTokens();
        assertEq(bad.length, 1);
        assertEq(bad[0], address(frz));
        (uint256 bal, uint256 prot) = m.solvency(address(frz));
        assertEq(bal, 2e6 - 1);
        assertEq(prot, 2e6);

        uint64 expiry = uint64(block.timestamp + 60);
        bytes memory sig = _sign(m, alice, 1, expiry);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.TokenDeficient.selector, address(frz), 2e6, 2e6 - 1));
        m.requestDraw(1, 1, expiry, sig);
        assertFalse(m.nonceUsed(alice, 1));

        // Other claims stay operable.
        m.claim(normalDraw);
        assertEq(normal.balanceOf(bob), 1e18);

        // Topping up restores service.
        frz.mint(sponsor, 1);
        vm.startPrank(sponsor);
        frz.approve(address(m), 1);
        m.fund(address(frz), 1);
        vm.stopPrank();
        assertTrue(m.isSolvent());
        assertEq(m.deficientTokens().length, 0);
        vm.prank(alice);
        m.requestDraw(1, 1, expiry, sig);
    }

    // =========================================================================================
    // Reentrancy
    // =========================================================================================

    function _openReentrant() internal returns (InkSpinMachine m, ReentrantToken re) {
        re = new ReentrantToken();
        InkSpinMachine.Slot[] memory slots = new InkSpinMachine.Slot[](1);
        slots[0] = InkSpinMachine.Slot(address(re), 10, 4);
        m = _deploy(_cfg(4), slots);
        re.mint(sponsor, 1_000);
        vm.startPrank(sponsor);
        re.approve(address(m), type(uint256).max);
        m.fund(address(re), 40);
        vm.stopPrank();
        _open(m);
    }

    function _assertReentrancyBlocked(ReentrantToken re) internal view {
        assertTrue(re.attackAttempted(), "attack ran");
        assertFalse(re.attackSucceeded(), "attack must fail");
        bytes memory ret = re.lastRevert();
        bytes4 sel;
        assembly {
            sel := mload(add(ret, 32))
        }
        assertEq(sel, bytes4(keccak256("ReentrancyGuardReentrantCall()")));
    }

    function test_reentrancy_claimIntoClaim() public {
        (InkSpinMachine m, ReentrantToken re) = _openReentrant();
        uint256 d1 = _settle(m, alice, 4);
        uint256 d2 = _settle(m, alice, 3);
        uint256 d3 = _settle(m, alice, 2);

        // Re-enter the same claim (double pay attempt).
        re.arm(m, abi.encodeCall(InkSpinMachine.claim, (d1)));
        m.claim(d1);
        _assertReentrancyBlocked(re);
        assertEq(re.balanceOf(alice), 10);

        // Re-enter a different claim while paying d2.
        re.arm(m, abi.encodeCall(InkSpinMachine.claim, (d3)));
        m.claim(d2);
        _assertReentrancyBlocked(re);
        re.disarm();
        assertEq(uint8(m.getDraw(d3).status), uint8(InkSpinMachine.DrawStatus.Settled));
        assertEq(re.balanceOf(alice), 20);
        m.claim(d3);
        assertEq(re.balanceOf(alice), 30);
        assertEq(re.balanceOf(address(m)), 10);
        _assertSolvent(m);
    }

    function test_reentrancy_claimIntoFundAndWithdraw() public {
        (InkSpinMachine m, ReentrantToken re) = _openReentrant();
        uint256 d1 = _settle(m, alice, 4);

        re.arm(m, abi.encodeCall(InkSpinMachine.fund, (address(re), 1)));
        m.claim(d1);
        _assertReentrancyBlocked(re);

        uint256 d2 = _settle(m, alice, 3);
        re.arm(m, abi.encodeCall(InkSpinMachine.withdrawSurplus, (address(re), treasurerAddr, 1)));
        m.claim(d2);
        assertTrue(re.attackAttempted());
        assertFalse(re.attackSucceeded()); // token is not the treasurer and the guard is held
        _assertSolvent(m);
    }

    function test_reentrancy_fundIntoClaimAndFund() public {
        (InkSpinMachine m, ReentrantToken re) = _openReentrant();
        uint256 d1 = _settle(m, alice, 4);

        re.arm(m, abi.encodeCall(InkSpinMachine.claim, (d1)));
        vm.prank(sponsor);
        m.fund(address(re), 5);
        _assertReentrancyBlocked(re);
        assertEq(uint8(m.getDraw(d1).status), uint8(InkSpinMachine.DrawStatus.Settled));
        assertEq(re.balanceOf(alice), 0);

        re.arm(m, abi.encodeCall(InkSpinMachine.fund, (address(re), 5)));
        vm.prank(sponsor);
        m.fund(address(re), 5);
        _assertReentrancyBlocked(re);
        assertEq(re.balanceOf(address(m)), 50);

        re.disarm();
        m.claim(d1);
        assertEq(re.balanceOf(alice), 10);
        _assertSolvent(m);
    }

    function test_reentrancy_withdrawSurplusIntoClaim() public {
        (InkSpinMachine m, ReentrantToken re) = _openReentrant();
        uint256 d1 = _settle(m, alice, 4);
        vm.prank(sponsor);
        m.fund(address(re), 7); // surplus

        re.arm(m, abi.encodeCall(InkSpinMachine.claim, (d1)));
        vm.prank(treasurerAddr);
        m.withdrawSurplus(address(re), treasurerAddr, 7);
        _assertReentrancyBlocked(re);
        assertEq(re.balanceOf(treasurerAddr), 7);
        assertEq(re.balanceOf(address(m)), 40);
        _assertSolvent(m);
    }

    // =========================================================================================
    // Accounting, surplus and closure
    // =========================================================================================

    function test_surplus_boundsWhileOpen() public {
        InkSpinMachine m = _openSmall(2);
        MockERC20 t = tokens[0];
        address tAddr = address(t);

        // Fully reserved: nothing to withdraw.
        vm.prank(treasurerAddr);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsSurplus.selector, tAddr, 1, 0));
        m.withdrawSurplus(tAddr, treasurerAddr, 1);

        t.mint(address(m), 50e18); // surplus arrives (e.g. direct transfer)
        uint256 drawId = _settle(m, alice, 6); // slot 0 settled, unclaimed
        assertEq(m.protectedAmount(tAddr), 300e18, "2 remaining + 1 unclaimed");

        vm.startPrank(treasurerAddr);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsSurplus.selector, tAddr, 50e18 + 1, 50e18));
        m.withdrawSurplus(tAddr, treasurerAddr, 50e18 + 1);
        vm.expectRevert(InkSpinMachine.ZeroAmount.selector);
        m.withdrawSurplus(tAddr, treasurerAddr, 0);
        vm.expectRevert(InkSpinMachine.ZeroAddress.selector);
        m.withdrawSurplus(tAddr, address(0), 1);
        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.SurplusWithdrawn(tAddr, treasurerAddr, 50e18);
        m.withdrawSurplus(tAddr, treasurerAddr, 50e18);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsSurplus.selector, tAddr, 1, 0));
        m.withdrawSurplus(tAddr, treasurerAddr, 1);
        vm.stopPrank();

        assertEq(t.balanceOf(treasurerAddr), 50e18);
        m.claim(drawId);
        assertEq(m.protectedAmount(tAddr), 200e18);
        assertEq(t.balanceOf(address(m)), 200e18);
        _assertSolvent(m);
    }

    function test_surplus_strayTokenCanBeRecovered() public {
        InkSpinMachine m = _openSmall(1);
        MockERC20 stray = new MockERC20("Stray", "STR", 18);
        stray.mint(address(m), 123);
        vm.prank(treasurerAddr);
        m.withdrawSurplus(address(stray), treasurerAddr, 123);
        assertEq(stray.balanceOf(treasurerAddr), 123);
    }

    function test_close_rules() public {
        InkSpinMachine m = _openSmall(2);
        vm.expectRevert(InkSpinMachine.CloseConditionsNotMet.selector);
        m.close();
        vm.prank(treasurerAddr); // no role can end the edition early
        vm.expectRevert(InkSpinMachine.CloseConditionsNotMet.selector);
        m.close();
        vm.prank(treasurerAddr);
        vm.expectRevert(
            abi.encodeWithSelector(
                InkSpinMachine.WrongState.selector, InkSpinMachine.State.Closed, InkSpinMachine.State.Open
            )
        );
        m.releaseInventory(address(tokens[0]), treasurerAddr);

        uint256 pendingAtEnd = _request(m, alice);
        vm.warp(closesAt);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.DrawInProgress.selector, pendingAtEnd));
        m.close(); // unresolved request blocks closing
        _fulfill(m, pendingAtEnd, 6);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.DrawInProgress.selector, pendingAtEnd));
        m.close(); // word delivered but not finalized: still unresolved
        m.finalize(pendingAtEnd);

        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.Closed(uint64(block.timestamp), 5, 1);
        vm.prank(stranger);
        m.close();
        assertEq(uint8(m.state()), 2);

        vm.expectRevert(
            abi.encodeWithSelector(
                InkSpinMachine.WrongState.selector, InkSpinMachine.State.Open, InkSpinMachine.State.Closed
            )
        );
        m.close();

        uint64 expiry = uint64(block.timestamp + 60);
        bytes memory sig = _sign(m, bob, 1, expiry);
        vm.prank(bob);
        vm.expectRevert(
            abi.encodeWithSelector(
                InkSpinMachine.WrongState.selector, InkSpinMachine.State.Open, InkSpinMachine.State.Closed
            )
        );
        m.requestDraw(1, 1, expiry, sig);
    }

    function test_close_releaseInventoryKeepsUnclaimedProtected() public {
        InkSpinMachine m = _openSmall(3);
        MockERC20 t = tokens[0];
        address tAddr = address(t);
        uint256 unclaimedDraw = _settle(m, alice, 6); // slot 0: 2 remaining, 1 unclaimed
        vm.warp(closesAt + 1);
        m.close();

        assertEq(m.protectedAmount(tAddr), 100e18, "only the unclaimed reward stays protected");
        address sink = makeAddr("sink");

        vm.prank(stranger);
        vm.expectRevert(
            abi.encodeWithSelector(InkSpinMachine.Unauthorized.selector, InkSpinMachine.Role.Treasurer, stranger)
        );
        m.releaseInventory(tAddr, stranger);

        vm.startPrank(treasurerAddr);
        vm.expectRevert(InkSpinMachine.ZeroAddress.selector);
        m.releaseInventory(tAddr, address(0));
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.UnknownToken.selector, address(this)));
        m.releaseInventory(address(this), sink);

        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.InventoryReleased(0, tAddr, sink, 2, 200e18);
        m.releaseInventory(tAddr, sink);
        assertEq(t.balanceOf(sink), 200e18);
        assertEq(t.balanceOf(address(m)), 100e18);
        assertTrue(m.inventoryReleased(0));

        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.NothingToRelease.selector, tAddr));
        m.releaseInventory(tAddr, sink);
        // The unclaimed reward cannot be swept by any path.
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsSurplus.selector, tAddr, 1, 0));
        m.withdrawSurplus(tAddr, sink, 1);
        // Other slots are released independently.
        m.releaseInventory(address(tokens[1]), sink);
        m.releaseInventory(address(tokens[2]), sink);
        vm.stopPrank();
        assertEq(tokens[1].balanceOf(sink), 10e6);
        assertEq(tokens[2].balanceOf(sink), 10_000);

        // Years later the winner can still claim.
        vm.warp(block.timestamp + 3650 days);
        vm.prank(stranger);
        m.claim(unclaimedDraw);
        assertEq(t.balanceOf(alice), 100e18);
        assertEq(t.balanceOf(address(m)), 0);
        _assertSolvent(m);
    }

    function test_close_earlyWhenInventoryIsZero() public {
        InkSpinMachine m = _openSmall(6);
        uint256[] memory ids = new uint256[](6);
        for (uint256 i = 0; i < 6; ++i) {
            ids[i] = _settle(m, alice, uint256(keccak256(abi.encode("w", i))));
            _assertSolvent(m);
        }
        assertEq(m.totalRemaining(), 0);
        uint32[] memory rem = m.remainingCounts();
        for (uint256 i = 0; i < 3; ++i) {
            assertEq(rem[i], 0);
        }

        // Draw 7 is refused.
        uint64 expiry = uint64(block.timestamp + 60);
        bytes memory sig = _sign(m, bob, 1, expiry);
        vm.prank(bob);
        vm.expectRevert(InkSpinMachine.SoldOut.selector);
        m.requestDraw(6, 1, expiry, sig);

        assertLt(block.timestamp, closesAt);
        m.close(); // allowed before closesAt because the bag is empty
        vm.prank(treasurerAddr);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.NothingToRelease.selector, address(tokens[0])));
        m.releaseInventory(address(tokens[0]), treasurerAddr);

        for (uint256 i = 0; i < 6; ++i) {
            m.claim(ids[i]);
        }
        assertEq(tokens[0].balanceOf(alice), 300e18);
        assertEq(tokens[1].balanceOf(alice), 10e6);
        assertEq(tokens[2].balanceOf(alice), 10_000);
        for (uint256 i = 0; i < 3; ++i) {
            assertEq(tokens[i].balanceOf(address(m)), 0);
        }
    }

    // =========================================================================================
    // Pure helpers
    // =========================================================================================

    function test_toIndex_knownValues() public {
        InkSpinMachine m = _deploy(_cfg(1), _smallSlots());
        assertEq(m.toIndex(136, 200), 136, "first accepted word for n = 200");
        assertEq(m.toIndex(200, 200), 0);
        assertEq(m.toIndex(type(uint256).max, 200), type(uint256).max % 200);
        assertEq(m.toIndex(0, 1), 0);
        assertEq(m.toIndex(type(uint256).max, 1), 0);
        assertEq(m.toIndex(12345, 256), 12345 % 256, "power of two never rehashes");
        // 2^256 mod 200 == 136: words 0..135 must rehash.
        assertEq(type(uint256).max % 200 + 1, 136);
        uint256 rehashed = uint256(keccak256(abi.encode(uint256(0))));
        assertEq(m.toIndex(0, 200), rehashed % 200);
        rehashed = uint256(keccak256(abi.encode(uint256(135))));
        assertEq(m.toIndex(135, 200), rehashed % 200);
        vm.expectRevert(SelectionLib.EmptyRange.selector);
        m.toIndex(1, 0);
    }

    function test_selectSlot_boundaries() public {
        InkSpinMachine m = _deploy(_cfg(1), _smallSlots());
        uint32[] memory counts = new uint32[](4);
        counts[0] = 2;
        counts[1] = 0; // depleted slot is skipped
        counts[2] = 3;
        counts[3] = 1;
        uint8[6] memory expected = [0, 0, 2, 2, 2, 3];
        for (uint256 i = 0; i < 6; ++i) {
            assertEq(m.selectSlot(counts, i), expected[i]);
        }
        vm.expectRevert(abi.encodeWithSelector(SelectionLib.IndexOutOfRange.selector, 6, 6));
        m.selectSlot(counts, 6);
    }
}
