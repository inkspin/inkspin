// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Test} from "forge-std/Test.sol";
import {console2} from "forge-std/console2.sol";
import {InkSpinMachine} from "../src/InkSpinMachine.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {MockRandomnessProvider} from "../src/mocks/MockRandomnessProvider.sol";

/// @dev Drives the machine through arbitrary interleavings of every externally reachable action.
contract MachineHandler is Test {
    uint256 internal constant SIGNER_PK = 0xA11CE5169;

    InkSpinMachine public machine;
    MockRandomnessProvider public provider;
    address public fulfiller;
    address public pauserAddr;
    address public treasurerAddr;
    address public sink = address(0x51AC);
    address[] public actors;
    address[] public tokenList;

    // ghosts
    mapping(address => uint256) public deposited;
    mapping(address => uint256) public paid;
    mapping(address => uint256) public withdrawn;
    uint256 public nonce;
    uint256 public entriesPaid;
    uint256 public revenueWithdrawn;
    uint256 public callsRevenueWithdrawn;
    uint256 public callsRequestOk;
    uint256 public callsSettled;
    uint256 public callsClaimed;
    uint256 public callsStalled;
    uint256 public callsClosed;
    uint256 public callsReleased;
    bool public privilegeEscalated;
    bool public forgedCallbackAccepted;

    constructor(
        InkSpinMachine machine_,
        MockRandomnessProvider provider_,
        address fulfiller_,
        address pauser_,
        address treasurer_
    ) {
        machine = machine_;
        provider = provider_;
        fulfiller = fulfiller_;
        pauserAddr = pauser_;
        treasurerAddr = treasurer_;
        for (uint256 i = 0; i < 10; ++i) {
            actors.push(address(uint160(0xAC70_0000 + i)));
        }
        InkSpinMachine.Slot[] memory slots = machine.getSlots();
        for (uint256 i = 0; i < slots.length; ++i) {
            tokenList.push(slots[i].token);
            deposited[slots[i].token] = MockERC20(slots[i].token).balanceOf(address(machine));
        }
    }

    function tokenCount() external view returns (uint256) {
        return tokenList.length;
    }

    function _token(uint256 seed) internal view returns (address) {
        return tokenList[seed % tokenList.length];
    }

    function request(uint256 actorSeed, uint8 mode) external {
        address player = actors[actorSeed % actors.length];
        uint256 m8 = mode % 8;
        uint256 n = ++nonce;
        uint64 expiry = m8 == 3 ? uint64(block.timestamp - 1) : uint64(block.timestamp + 1 hours); // 3: expired
        uint64 rev = machine.inventoryRevision() + (m8 == 1 ? 1 : 0); // 1: stale / future revision
        bytes memory sig = _sig(m8 == 2 ? 0xBAD : SIGNER_PK, player, n, expiry); // 2: wrong signer
        uint256 pendingBefore = machine.pendingDrawId();
        _prepareEntry(player, m8);
        vm.prank(player);
        try machine.requestDraw(rev, n, expiry, sig) {
            callsRequestOk++;
            _afterPaidRequest(player);
            // A request can only succeed on the happy path and with a free machine.
            if ((m8 >= 1 && m8 <= 6) || pendingBefore != 0) privilegeEscalated = true;
        } catch {
            if (machine.nonceUsed(player, n)) privilegeEscalated = true; // nonce survives any failure
        }
    }

    function _sig(uint256 pk, address player, uint256 n, uint64 expiry) internal view returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, machine.authorizationDigest(player, n, expiry));
        return abi.encodePacked(r, s, v);
    }

    /// @dev The player holds and approves exactly one price, except in the failure modes
    ///      4 (no allowance), 5 (allowance one unit short) and 6 (balance one unit short).
    function _prepareEntry(address player, uint256 m8) internal {
        uint256 price = machine.entryPrice();
        MockERC20 entry = MockERC20(machine.entryToken());
        uint256 held = entry.balanceOf(player);
        if (held > 0) {
            vm.prank(player);
            entry.transfer(address(0xDEAD), held); // players start every attempt from zero
        }
        entry.mint(player, m8 == 6 ? price - 1 : price);
        vm.prank(player);
        entry.approve(address(machine), m8 == 4 ? 0 : (m8 == 5 ? price - 1 : price));
    }

    function _afterPaidRequest(address player) internal {
        uint256 price = machine.entryPrice();
        MockERC20 entry = MockERC20(machine.entryToken());
        deposited[address(entry)] += price;
        entriesPaid += price;
        // Exactly one price was taken: nothing left, no residual allowance.
        if (entry.balanceOf(player) != 0 || entry.allowance(player, address(machine)) != 0) {
            privilegeEscalated = true;
        }
    }

    /// @dev Whole honest draw in one step so deep states (sold out, closed) are reached often.
    function cycle(uint256 actorSeed, uint256 word, bool claimNow) external {
        if (machine.pendingDrawId() == 0) this.request(actorSeed, 0);
        uint256 id = machine.pendingDrawId();
        if (id == 0) return;
        InkSpinMachine.Draw memory d = machine.getDraw(id);
        if (d.status == InkSpinMachine.DrawStatus.Requested) {
            vm.prank(fulfiller);
            provider.fulfill(d.requestId, word);
        }
        machine.finalize(id);
        callsSettled++;
        if (claimNow) {
            d = machine.getDraw(id);
            machine.claim(id);
            callsClaimed++;
            paid[d.token] += d.amount;
        }
    }

    function fulfill(uint256 word, bool zero) external {
        uint256 id = machine.pendingDrawId();
        if (id == 0) return;
        uint256 requestId = machine.getDraw(id).requestId;
        vm.prank(fulfiller);
        try provider.fulfill(requestId, zero ? 0 : word) {} catch {}
    }

    /// @dev Forged / replayed / mismatched callbacks from every kind of caller.
    function forgedCallback(uint256 requestId, uint256 word, uint8 who) external {
        uint256 id = machine.pendingDrawId();
        InkSpinMachine.Draw memory d = machine.getDraw(id);
        bool legit =
            who % 3 == 0 && id != 0 && d.requestId == requestId && d.status == InkSpinMachine.DrawStatus.Requested;
        if (legit) return; // the honest path is exercised by `fulfill`
        address caller = who % 3 == 0 ? address(provider) : (who % 3 == 1 ? fulfiller : actors[who % actors.length]);
        uint256 wordBefore = d.word;
        InkSpinMachine.DrawStatus statusBefore = d.status;
        vm.prank(caller);
        try machine.fulfillRandomness(requestId, word) {
            forgedCallbackAccepted = true;
        } catch {}
        if (id != 0) {
            InkSpinMachine.Draw memory a = machine.getDraw(id);
            if (a.word != wordBefore || a.status != statusBefore) forgedCallbackAccepted = true;
        }
    }

    function replayDelivered(uint256 word) external {
        uint256 id = machine.pendingDrawId();
        if (id == 0) return;
        InkSpinMachine.Draw memory d = machine.getDraw(id);
        if (d.status != InkSpinMachine.DrawStatus.WordDelivered) return;
        vm.prank(address(provider));
        try machine.fulfillRandomness(d.requestId, word) {
            forgedCallbackAccepted = true;
        } catch {}
        if (machine.getDraw(id).word != d.word) forgedCallbackAccepted = true;
    }

    function finalize(uint256 drawSeed) external {
        uint256 id = machine.pendingDrawId();
        if (drawSeed % 5 == 0) id = drawSeed % (machine.drawCount() + 2); // sometimes an arbitrary id
        try machine.finalize(id) {
            callsSettled++;
        } catch {}
    }

    function claim(uint256 drawSeed, uint256 callerSeed) external {
        uint256 count = machine.drawCount();
        if (count == 0) return;
        uint256 id = 1 + (drawSeed % count);
        InkSpinMachine.Draw memory d = machine.getDraw(id);
        address caller = actors[callerSeed % actors.length];
        uint256 callerBefore = d.token == address(0) ? 0 : MockERC20(d.token).balanceOf(caller);
        vm.prank(caller);
        try machine.claim(id) {
            callsClaimed++;
            paid[d.token] += d.amount;
            // Only the bound player is ever paid.
            if (caller != d.player && MockERC20(d.token).balanceOf(caller) != callerBefore) privilegeEscalated = true;
        } catch {}
    }

    function togglePause(uint8 mode) external {
        vm.prank(pauserAddr);
        if (mode % 4 == 0) {
            try machine.pause() {} catch {}
        } else {
            try machine.unpause() {} catch {}
        }
    }

    function warp(uint32 dt) external {
        vm.warp(block.timestamp + bound(uint256(dt), 10 minutes, 2 days));
    }

    function flagStalled() external {
        try machine.flagStalled(machine.pendingDrawId()) {
            callsStalled++;
        } catch {}
    }

    function fundExtra(uint256 tokenSeed, uint256 amount) external {
        address t = _token(tokenSeed);
        amount = bound(amount, 1, 1e24);
        MockERC20(t).mint(address(this), amount);
        MockERC20(t).approve(address(machine), amount);
        machine.fund(t, amount);
        deposited[t] += amount;
    }

    function donate(uint256 tokenSeed, uint256 amount) external {
        address t = _token(tokenSeed);
        amount = bound(amount, 1, 1e24);
        MockERC20(t).mint(address(machine), amount);
        deposited[t] += amount;
    }

    function withdrawSurplus(uint256 tokenSeed, uint256 amount, bool exact) external {
        address t = _token(tokenSeed);
        (uint256 bal, uint256 prot) = machine.solvency(t);
        uint256 surplus = bal > prot ? bal - prot : 0;
        amount = exact ? surplus : bound(amount, 1, surplus + 1e24);
        vm.prank(treasurerAddr);
        try machine.withdrawSurplus(t, sink, amount) {
            withdrawn[t] += amount;
            if (amount > surplus) privilegeEscalated = true;
        } catch {}
    }

    function unauthorized(uint256 actorSeed, uint256 tokenSeed, uint8 action) external {
        address caller = action % 2 == 0 ? actors[actorSeed % actors.length] : pauserAddr;
        address t = _token(tokenSeed);
        vm.startPrank(caller);
        if (action % 3 == 0) {
            try machine.withdrawSurplus(t, caller, 1) {
                privilegeEscalated = true;
            } catch {}
        } else if (action % 3 == 1) {
            try machine.releaseInventory(t, caller) {
                privilegeEscalated = true;
            } catch {}
        } else {
            try machine.withdrawFees(payable(caller), 1) {
                privilegeEscalated = true;
            } catch {}
        }
        vm.stopPrank();
    }

    function withdrawRevenue(uint256 amount, bool exact) external {
        address t = machine.entryToken();
        uint256 available = machine.revenueAvailable();
        amount = exact ? available : bound(amount, 1, available + 2 * machine.entryPrice());
        vm.prank(treasurerAddr);
        try machine.withdrawRevenue(sink, amount) {
            callsRevenueWithdrawn++;
            withdrawn[t] += amount;
            revenueWithdrawn += amount;
            if (amount > available) privilegeEscalated = true;
        } catch {}
    }

    function unauthorizedRevenue(uint256 actorSeed, uint8 who) external {
        address caller = who % 2 == 0 ? actors[actorSeed % actors.length] : pauserAddr;
        vm.prank(caller);
        try machine.withdrawRevenue(caller, 1) {
            privilegeEscalated = true;
        } catch {}
    }

    function close() external {
        try machine.close() {
            callsClosed++;
        } catch {}
    }

    function release(uint256 tokenSeed) external {
        address t = _token(tokenSeed);
        (bool exists, uint256 slot) = machine.slotOf(t);
        assert(exists);
        uint256 amount = uint256(machine.remainingCounts()[slot]) * machine.getSlots()[slot].amountPerCapsule;
        vm.prank(treasurerAddr);
        try machine.releaseInventory(t, sink) {
            callsReleased++;
            withdrawn[t] += amount;
        } catch {}
    }
}

contract InvariantTest is Test {
    uint256 internal constant SIGNER_PK = 0xA11CE5169;
    uint256 internal constant ENTRY_PRICE = 5e6;

    InkSpinMachine internal machine;
    MockRandomnessProvider internal provider;
    MachineHandler internal handler;
    InkSpinMachine.Slot[] internal slots;
    uint256 internal initialTotal;

    function setUp() public {
        vm.warp(1_800_000_000);
        address fulfiller = makeAddr("fulfiller");
        address pauserAddr = makeAddr("pauser");
        address treasurerAddr = makeAddr("treasurer");
        provider = new MockRandomnessProvider(fulfiller, 1 gwei);

        uint8[5] memory counts = [5, 4, 3, 2, 1];
        uint8[5] memory decimals = [18, 6, 8, 18, 0];
        uint256[5] memory amounts = [uint256(100e18), 5e6, 10_000, 3, 1];
        InkSpinMachine.Slot[] memory s = new InkSpinMachine.Slot[](5);
        for (uint256 i = 0; i < 5; ++i) {
            s[i] = InkSpinMachine.Slot(address(new MockERC20("T", "T", decimals[i])), amounts[i], counts[i]);
            slots.push(s[i]);
            initialTotal += counts[i];
        }
        machine = new InkSpinMachine(
            InkSpinMachine.Config({
                editionId: keccak256("invariant"),
                provider: address(provider),
                eligibilitySigner: vm.addr(SIGNER_PK),
                perWalletLimit: 3,
                closesAt: uint64(block.timestamp + 6 days),
                requestTimeout: 1 hours,
                configurator: address(this),
                pauser: pauserAddr,
                treasurer: treasurerAddr,
                entryToken: s[1].token, // paid edition whose entry token is ALSO a prize token
                entryPrice: ENTRY_PRICE
            }),
            s
        );
        for (uint256 i = 0; i < 5; ++i) {
            uint256 amt = uint256(counts[i]) * amounts[i];
            MockERC20(s[i].token).mint(address(this), amt);
            MockERC20(s[i].token).approve(address(machine), amt);
            machine.fund(s[i].token, amt);
        }
        machine.open();
        machine.fundFees{value: 1 ether}();

        handler = new MachineHandler(machine, provider, fulfiller, pauserAddr, treasurerAddr);
        targetContract(address(handler));
    }

    /// @dev balance >= protected for every token, after any sequence of actions.
    function invariant_solvency() public view {
        for (uint256 i = 0; i < slots.length; ++i) {
            (uint256 bal, uint256 prot) = machine.solvency(slots[i].token);
            assertGe(bal, prot, "balance >= protected");
        }
        assertTrue(machine.isSolvent());
        assertEq(machine.deficientTokens().length, 0);
    }

    /// @dev sum(remaining) == totalRemaining, no slot under/overflow, revision == settled count.
    function invariant_inventory() public view {
        uint32[] memory rem = machine.remainingCounts();
        uint256 sum;
        for (uint256 i = 0; i < rem.length; ++i) {
            assertLe(rem[i], slots[i].initialCount, "no underflow wrap / never grows");
            sum += rem[i];
        }
        assertEq(sum, machine.totalRemaining());
        assertEq(uint256(machine.settledCount()) + machine.totalRemaining(), initialTotal);
        assertEq(machine.inventoryRevision(), machine.settledCount());
    }

    /// @dev At most one unresolved draw, and it is exactly `pendingDrawId`.
    function invariant_singlePendingDraw() public view {
        uint256 count = machine.drawCount();
        uint256 pending;
        uint256 pendingId;
        for (uint256 id = 1; id <= count; ++id) {
            InkSpinMachine.DrawStatus st = machine.getDraw(id).status;
            if (st == InkSpinMachine.DrawStatus.Requested || st == InkSpinMachine.DrawStatus.WordDelivered) {
                pending++;
                pendingId = id;
            }
        }
        assertLe(pending, 1);
        assertEq(machine.pendingDrawId(), pendingId);
        if (machine.halted()) {
            assertEq(machine.haltedDrawId(), pendingId, "halt always refers to the pending draw");
            assertTrue(pendingId != 0);
        } else {
            assertEq(machine.haltedDrawId(), 0);
        }
        if (uint8(machine.state()) == 2) assertEq(pendingId, 0, "closed implies nothing unresolved");
    }

    /// @dev Claims ledger: unclaimed[token] == sum of Settled draws; balances follow the ghost ledger.
    function invariant_claimsLedger() public view {
        uint256 count = machine.drawCount();
        for (uint256 i = 0; i < slots.length; ++i) {
            address t = slots[i].token;
            uint256 settledUnclaimed;
            uint256 wins;
            for (uint256 id = 1; id <= count; ++id) {
                InkSpinMachine.Draw memory d = machine.getDraw(id);
                if (d.token != t) continue;
                wins++;
                assertEq(d.amount, slots[i].amountPerCapsule, "prize definition immutable");
                if (d.status == InkSpinMachine.DrawStatus.Settled) settledUnclaimed += d.amount;
            }
            assertEq(machine.unclaimed(t), settledUnclaimed);
            assertEq(wins + machine.remainingCounts()[i], slots[i].initialCount);
            assertEq(
                MockERC20(t).balanceOf(address(machine)),
                handler.deposited(t) - handler.paid(t) - handler.withdrawn(t),
                "no unexplained token movement"
            );
        }
    }

    /// @dev Entry-fee ledger: escrow covers exactly the unresolved draw; revenue is exactly the fees
    ///      of settled draws minus what the treasurer took; nothing is created or lost.
    function invariant_entryFees() public view {
        uint256 price = machine.entryPrice();
        assertEq(price, ENTRY_PRICE);
        assertEq(machine.escrowedEntries(), machine.pendingDrawId() == 0 ? 0 : price);
        assertEq(machine.revenueAvailable() + handler.revenueWithdrawn(), price * machine.settledCount());
        assertEq(machine.totalEntriesPaid(), price * machine.drawCount());
        assertEq(machine.totalEntriesPaid(), handler.entriesPaid());
        assertEq(
            machine.totalEntriesPaid(),
            machine.escrowedEntries() + machine.revenueAvailable() + handler.revenueWithdrawn()
        );
        // Protected amount of the entry token (also prize slot 1) includes escrow and revenue.
        address t = machine.entryToken();
        uint256 inventory =
            uint8(machine.state()) == 2 ? 0 : uint256(machine.remainingCounts()[1]) * slots[1].amountPerCapsule;
        assertEq(
            machine.protectedAmount(t),
            machine.unclaimed(t) + inventory + machine.escrowedEntries() + machine.revenueAvailable()
        );
    }

    function invariant_perWalletLimit() public view {
        for (uint256 i = 0; i < 10; ++i) {
            address a = handler.actors(i);
            assertLe(machine.drawsUsed(a), machine.perWalletLimit());
            assertEq(machine.drawsOf(a).length, machine.drawsUsed(a));
        }
    }

    function invariant_noEscalationOrForgery() public view {
        assertFalse(handler.privilegeEscalated(), "unauthorized action succeeded");
        assertFalse(handler.forgedCallbackAccepted(), "forged or replayed callback changed state");
        // ETH fee budget is fully accounted and independent of ERC-20 reserves.
        assertEq(address(machine).balance, machine.feeBalance());
    }

    /// @dev Coverage summary per run, visible with `forge test --match-contract InvariantTest -vv`.
    function afterInvariant() public view {
        console2.log(
            "requests/settled/claimed", handler.callsRequestOk(), handler.callsSettled(), handler.callsClaimed()
        );
        console2.log(
            "state/pending/daysElapsed",
            uint8(machine.state()),
            machine.pendingDrawId(),
            (block.timestamp - 1_800_000_000) / 1 days
        );
        console2.log("revenueWithdrawals/revenueWithdrawn", handler.callsRevenueWithdrawn(), handler.revenueWithdrawn());
        console2.log("stalled/closed/released", handler.callsStalled(), handler.callsClosed(), handler.callsReleased());
    }
}
