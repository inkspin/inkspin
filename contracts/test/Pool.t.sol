// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Test} from "forge-std/Test.sol";
import {InkSpinPool} from "../src/InkSpinPool.sol";
import {InkSpinRandom} from "../src/InkSpinRandom.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {MockHistory} from "./EntropyHistory.t.sol";

/// @dev Token whose transfers to one address fail (a blocklisting token), to test owed prizes.
contract BlockingToken is MockERC20 {
    address public blocked;

    constructor() MockERC20("Blocking", "BLK", 18) {}

    function setBlocked(address a) external {
        blocked = a;
    }

    function transfer(address to, uint256 amount) public override returns (bool) {
        if (to == blocked) return false;
        return super.transfer(to, amount);
    }
}

abstract contract PoolBase is Test {
    uint256 internal constant SIGNER_PK = 0x5161E5;
    uint256 internal constant PRICE = 0.0006 ether;
    uint64 internal constant WINDOW = 7200;
    uint256 internal constant PENALTY = 0.0003 ether;

    address internal owner = makeAddr("owner");
    address internal server = makeAddr("server");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal stranger = makeAddr("stranger");
    address internal signer;

    InkSpinRandom internal random;
    InkSpinPool internal pool;
    MockERC20 internal common;
    MockERC20 internal rare;
    MockERC20 internal legend;
    uint256 internal nonce;
    uint256 internal seedCounter;
    mapping(uint256 index => bytes32) internal seeds;

    function setUp() public virtual {
        vm.roll(1_000);
        vm.warp(1_800_000_000);
        signer = vm.addr(SIGNER_PK);
        random = new InkSpinRandom(owner, server, WINDOW, PENALTY);
        pool = new InkSpinPool(random, owner, signer);
        vm.prank(owner);
        random.bindConsumer(address(pool));
        _commit(32);
        vm.deal(owner, 1 ether);
        vm.prank(owner);
        random.depositBond{value: 0.003 ether}();

        common = new MockERC20("Common", "COM", 18);
        rare = new MockERC20("Rare", "RAR", 18);
        legend = new MockERC20("Legend", "LEG", 6);
        vm.deal(alice, 10 ether);
        vm.deal(bob, 10 ether);
    }

    function _commit(uint256 n) internal {
        bytes32[] memory hs = new bytes32[](n);
        for (uint256 i; i < n; ++i) {
            bytes32 s = keccak256(abi.encode("seed", seedCounter));
            seeds[seedCounter] = s;
            hs[i] = keccak256(abi.encode(s));
            ++seedCounter;
        }
        vm.prank(server);
        random.appendCommitments(hs);
    }

    function _table() internal view returns (InkSpinPool.Prize[] memory t) {
        t = new InkSpinPool.Prize[](3);
        t[0] = InkSpinPool.Prize({token: address(common), weight: 70, rarity: 0, amount: 100 ether});
        t[1] = InkSpinPool.Prize({token: address(rare), weight: 25, rarity: 1, amount: 50 ether});
        t[2] = InkSpinPool.Prize({token: address(legend), weight: 5, rarity: 3, amount: 7e6});
    }

    function _publishAndStock(uint256 pulls) internal {
        vm.prank(owner);
        pool.publish(_table(), PRICE);
        common.mint(address(pool), 100 ether * pulls);
        rare.mint(address(pool), 50 ether * pulls);
        legend.mint(address(pool), 7e6 * pulls);
    }

    function _auth(address player) internal returns (uint256 n, uint64 expiry, bytes memory sig) {
        n = ++nonce;
        expiry = uint64(block.timestamp + 300);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(SIGNER_PK, pool.authorizationDigest(player, n, expiry));
        sig = abi.encodePacked(r, s, v);
    }

    function _spin(address player, uint8 count) internal returns (uint256 spinId) {
        (uint256 n, uint64 expiry, bytes memory sig) = _auth(player);
        uint32 v = pool.version(); // read before the prank, which applies to the next call only
        vm.prank(player);
        spinId = pool.spin{value: PRICE * count}(count, v, n, expiry, sig);
    }

    function _reveal(uint256 spinId) internal {
        InkSpinPool.Spin memory s = pool.spinOf(spinId);
        InkSpinRandom.Request memory r = random.getRequest(s.requestId);
        if (block.number <= r.requestBlock + 1) vm.roll(r.requestBlock + 2);
        random.reveal(s.requestId, seeds[r.index]);
    }
}

contract InkSpinRandomTest is PoolBase {
    function test_constructorAndBinding() public {
        vm.expectRevert(InkSpinRandom.ZeroAddress.selector);
        new InkSpinRandom(address(0), server, WINDOW, PENALTY);
        vm.expectRevert(abi.encodeWithSelector(InkSpinRandom.BadWindow.selector, uint64(8001)));
        new InkSpinRandom(owner, server, 8001, PENALTY);
        vm.expectRevert(abi.encodeWithSelector(InkSpinRandom.BadWindow.selector, uint64(5)));
        new InkSpinRandom(owner, server, 5, PENALTY);
        assertEq(random.PROVIDER_KIND(), "inkspin-random-v2");
        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(InkSpinRandom.ConsumerAlreadyBound.selector, address(pool)));
        random.bindConsumer(address(pool));
    }

    function test_onlyCommitterOrAdminAppends_onlyConsumerRequests() public {
        bytes32[] memory hs = new bytes32[](1);
        hs[0] = keccak256("x");
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(InkSpinRandom.NotCommitter.selector, stranger));
        random.appendCommitments(hs);
        hs[0] = bytes32(0);
        vm.prank(server);
        vm.expectRevert(abi.encodeWithSelector(InkSpinRandom.EmptyCommitment.selector, 32));
        random.appendCommitments(hs);
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(InkSpinRandom.NotConsumer.selector, stranger));
        random.requestRandomness();
        assertEq(random.commitmentsLeft(), 32);
    }

    function test_runningOutOfCommitmentsBlocksSpinsNotSettlement() public {
        _publishAndStock(100);
        for (uint256 i; i < 32; ++i) {
            uint256 id = _spin(alice, 1);
            _reveal(id);
            pool.settle(id);
        }
        (uint256 n, uint64 expiry, bytes memory sig) = _auth(alice);
        vm.prank(alice);
        vm.expectRevert(InkSpinRandom.NoCommitmentsLeft.selector);
        pool.spin{value: PRICE}(1, 1, n, expiry, sig);
        _commit(1);
        _spin(alice, 1);
    }

    function test_reveal_checksSeedAnchorAndWindow() public {
        _publishAndStock(5);
        uint256 id = _spin(alice, 1);
        InkSpinPool.Spin memory s = pool.spinOf(id);
        InkSpinRandom.Request memory r = random.getRequest(s.requestId);

        vm.expectRevert(abi.encodeWithSelector(InkSpinRandom.AnchorNotMined.selector, s.requestId));
        random.reveal(s.requestId, seeds[r.index]);
        vm.roll(block.number + 2);
        vm.expectRevert(abi.encodeWithSelector(InkSpinRandom.InvalidSeed.selector, s.requestId));
        random.reveal(s.requestId, keccak256("wrong"));

        bytes32 anchor = blockhash(r.requestBlock + 1);
        uint256 expected = random.computeWord(seeds[r.index], anchor, s.requestId, address(pool), block.chainid, address(random));
        vm.prank(stranger); // permissionless
        random.reveal(s.requestId, seeds[r.index]);
        assertEq(random.wordOf(s.requestId), expected);
        vm.expectRevert(abi.encodeWithSelector(InkSpinRandom.NotPending.selector, s.requestId, InkSpinRandom.State.Fulfilled));
        random.reveal(s.requestId, seeds[r.index]);
    }

    function test_reveal_lateViaHistory() public {
        vm.etch(random.HISTORY(), type(MockHistory).runtimeCode);
        _publishAndStock(5);
        uint256 id = _spin(alice, 1);
        InkSpinPool.Spin memory s = pool.spinOf(id);
        InkSpinRandom.Request memory r = random.getRequest(s.requestId);
        MockHistory(payable(random.HISTORY())).set(r.requestBlock + 1, keccak256("anchor"));
        vm.roll(r.requestBlock + 1 + 5000); // ~83 minutes on Ink
        random.reveal(s.requestId, seeds[r.index]);
        assertEq(random.getRequest(s.requestId).anchorHash, keccak256("anchor"));
        pool.settle(id);
    }

    function test_missedRequestDoesNotBlockLaterOnes() public {
        _publishAndStock(10);
        uint256 a = _spin(alice, 1);
        uint256 b = _spin(bob, 1);
        // Only b is revealed; a is never revealed.
        _reveal(b);
        pool.settle(b);
        assertEq(uint8(pool.spinOf(b).status), uint8(InkSpinPool.SpinStatus.Settled));

        InkSpinPool.Spin memory sa = pool.spinOf(a);
        uint256 deadline = random.deadlineOf(sa.requestId);
        vm.roll(deadline);
        vm.expectRevert(abi.encodeWithSelector(InkSpinRandom.RevealWindowOpen.selector, sa.requestId, deadline));
        random.reportMissed(sa.requestId);
        vm.roll(deadline + 1);
        InkSpinRandom.Request memory ra = random.getRequest(sa.requestId);
        vm.expectRevert(abi.encodeWithSelector(InkSpinRandom.RevealWindowClosed.selector, sa.requestId, deadline));
        random.reveal(sa.requestId, seeds[ra.index]);

        // Later spins keep working.
        uint256 c = _spin(alice, 1);
        _reveal(c);
        pool.settle(c);
    }

    function test_bondCannotLeaveWhilePending() public {
        _publishAndStock(5);
        _spin(alice, 1);
        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(InkSpinRandom.BondInUse.selector, 1));
        random.withdrawBond(payable(owner), 1);
    }
}

contract InkSpinPoolTest is PoolBase {
    function test_publish_validatesAndRecordsWorstCase() public {
        InkSpinPool.Prize[] memory t = _table();
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(InkSpinPool.NotOwner.selector, stranger));
        pool.publish(t, PRICE);

        vm.startPrank(owner);
        vm.expectRevert(InkSpinPool.BadTable.selector);
        pool.publish(t, 0);
        t[1].weight = 0;
        vm.expectRevert(InkSpinPool.BadTable.selector);
        pool.publish(t, PRICE);
        t[1].weight = 25;
        t[1].token = stranger; // not a contract
        vm.expectRevert(InkSpinPool.BadTable.selector);
        pool.publish(t, PRICE);
        t[1].token = address(common); // same token twice: worst case is the larger amount
        t[1].amount = 300 ether;
        pool.publish(t, PRICE);
        vm.stopPrank();
        assertEq(pool.version(), 1);
        assertEq(pool.totalWeight(), 100);
        assertEq(pool.worstCase(1, address(common)), 300 ether);
        assertEq(pool.tokensOf(1).length, 2);
    }

    function test_spin_paymentCountVersionAndSignature() public {
        _publishAndStock(10);
        (uint256 n, uint64 expiry, bytes memory sig) = _auth(alice);
        vm.startPrank(alice);
        vm.expectRevert(abi.encodeWithSelector(InkSpinPool.WrongPayment.selector, PRICE * 3, PRICE));
        pool.spin{value: PRICE}(3, 1, n, expiry, sig);
        vm.expectRevert(abi.encodeWithSelector(InkSpinPool.BadCount.selector, 6));
        pool.spin{value: PRICE * 6}(6, 1, n, expiry, sig);
        vm.expectRevert(abi.encodeWithSelector(InkSpinPool.WrongVersion.selector, 2, 1));
        pool.spin{value: PRICE}(1, 2, n, expiry, sig);
        vm.stopPrank();

        // A signature for alice is useless to bob.
        vm.prank(bob);
        vm.expectRevert(InkSpinPool.InvalidSignature.selector);
        pool.spin{value: PRICE}(1, 1, n, expiry, sig);

        vm.prank(alice);
        uint256 id = pool.spin{value: PRICE * 3}(3, 1, n, expiry, sig);
        assertEq(pool.spinOf(id).count, 3);
        assertEq(pool.outstandingPulls(), 3);
        assertEq(pool.escrowed(), PRICE * 3);

        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(InkSpinPool.NonceAlreadyUsed.selector, alice, n));
        pool.spin{value: PRICE}(1, 1, n, expiry, sig);

        (n, expiry, sig) = _auth(alice);
        vm.warp(expiry + 1);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(InkSpinPool.AuthorizationExpired.selector, expiry));
        pool.spin{value: PRICE}(1, 1, n, expiry, sig);
    }

    function test_spin_pausedAndNoTable() public {
        (uint256 n, uint64 expiry, bytes memory sig) = _auth(alice);
        vm.prank(alice);
        vm.expectRevert(InkSpinPool.NoTable.selector);
        pool.spin{value: PRICE}(1, 0, n, expiry, sig);
        _publishAndStock(5);
        vm.prank(owner);
        pool.setPaused(true);
        vm.prank(alice);
        vm.expectRevert(InkSpinPool.IsPaused.selector);
        pool.spin{value: PRICE}(1, 1, n, expiry, sig);
    }

    function test_stockReservesWorstCaseForEveryPullInFlight() public {
        _publishAndStock(4);
        assertEq(pool.pullsAvailable(), 4);
        _spin(alice, 3);
        assertEq(pool.pullsAvailable(), 1);
        (uint256 n, uint64 expiry, bytes memory sig) = _auth(bob);
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(InkSpinPool.InsufficientStock.selector, address(common), 500 ether, 400 ether));
        pool.spin{value: PRICE * 2}(2, 1, n, expiry, sig);
        _spin(bob, 1);
        assertEq(pool.pullsAvailable(), 0);
        // Restock without redeploying: just send tokens.
        common.mint(address(pool), 100 ether);
        rare.mint(address(pool), 50 ether);
        legend.mint(address(pool), 7e6);
        assertEq(pool.pullsAvailable(), 1);
    }

    function test_settle_paysExactlyThePublishedPrizes() public {
        _publishAndStock(10);
        uint256 id = _spin(alice, 5);
        vm.expectRevert(abi.encodeWithSelector(InkSpinPool.RandomnessNotReady.selector, id));
        pool.settle(id);
        _reveal(id);
        uint256 word = random.wordOf(pool.spinOf(id).requestId);

        InkSpinPool.Prize[] memory t = _table();
        uint256[3] memory expected;
        for (uint8 i; i < 5; ++i) {
            InkSpinPool.Prize memory p = t[pool.pickPrize(1, word, i)];
            if (p.token == address(common)) expected[0] += p.amount;
            else if (p.token == address(rare)) expected[1] += p.amount;
            else expected[2] += p.amount;
        }
        vm.prank(stranger); // anyone can settle; the player is paid
        pool.settle(id);
        assertEq(common.balanceOf(alice), expected[0]);
        assertEq(rare.balanceOf(alice), expected[1]);
        assertEq(legend.balanceOf(alice), expected[2]);
        assertEq(pool.revenue(), PRICE * 5);
        assertEq(pool.escrowed(), 0);
        assertEq(pool.outstandingPulls(), 0);
        assertEq(pool.totalPulls(), 5);
        vm.expectRevert(abi.encodeWithSelector(InkSpinPool.NotPending.selector, id));
        pool.settle(id);
    }

    function test_pickPrize_matchesPublishedOdds() public {
        _publishAndStock(1);
        uint256[3] memory hits;
        uint256 n = 20_000;
        for (uint256 i; i < n; ++i) {
            hits[pool.pickPrize(1, uint256(keccak256(abi.encode("odds", i))), 0)]++;
        }
        // 70/25/5 within ±1.5 percentage points over 20,000 pulls.
        assertApproxEqAbs(hits[0], 14_000, 300);
        assertApproxEqAbs(hits[1], 5_000, 300);
        assertApproxEqAbs(hits[2], 1_000, 300);
    }

    function test_refund_afterMissedRevealPaysPriceAndPenalty() public {
        _publishAndStock(10);
        uint256 id = _spin(alice, 2);
        vm.expectRevert(abi.encodeWithSelector(InkSpinPool.NotRefundable.selector, id));
        pool.refund(id);

        uint256 deadline = random.deadlineOf(pool.spinOf(id).requestId);
        vm.roll(deadline + 1);
        uint256 bondBefore = random.bond();
        vm.prank(stranger); // anyone can trigger it
        pool.refund(id);
        assertEq(random.bond(), bondBefore - PENALTY);
        assertEq(random.missedReveals(), 1);
        assertEq(pool.refundable(alice), PRICE * 2 + PENALTY);
        assertEq(pool.outstandingPulls(), 0);
        assertEq(pool.escrowed(), 0);
        assertEq(pool.revenue(), 0);

        uint256 before = alice.balance;
        vm.prank(alice);
        pool.withdrawRefund();
        assertEq(alice.balance - before, PRICE * 2 + PENALTY);
        vm.expectRevert(abi.encodeWithSelector(InkSpinPool.NotPending.selector, id));
        pool.settle(id);
    }

    function test_refund_penaltyCappedByBond() public {
        _publishAndStock(20);
        uint256 a = _spin(alice, 1);
        uint256 b = _spin(bob, 1);
        uint256 c = _spin(alice, 1);
        uint256 d = _spin(bob, 1);
        vm.roll(random.deadlineOf(pool.spinOf(d).requestId) + 1);
        pool.refund(a);
        pool.refund(b);
        pool.refund(c);
        pool.refund(d); // bond was 0.003 = 10 penalties; still plenty
        assertEq(random.bond(), 0.003 ether - 4 * PENALTY);
        assertEq(pool.refundable(alice), 2 * (PRICE + PENALTY));
    }

    function test_failedPrizeTransferBecomesClaimable() public {
        BlockingToken blk = new BlockingToken();
        InkSpinPool.Prize[] memory t = new InkSpinPool.Prize[](1);
        t[0] = InkSpinPool.Prize({token: address(blk), weight: 1, rarity: 0, amount: 10 ether});
        vm.prank(owner);
        pool.publish(t, PRICE);
        blk.mint(address(pool), 30 ether);
        blk.setBlocked(alice);
        uint256 id = _spin(alice, 2);
        _reveal(id);
        pool.settle(id); // settlement never gets stuck on a token
        assertEq(pool.owed(alice, address(blk)), 20 ether);
        assertEq(pool.stockOf(address(blk)), 10 ether, "owed prizes are not stock");
        blk.setBlocked(address(0));
        vm.prank(alice);
        pool.claimOwed(address(blk));
        assertEq(blk.balanceOf(alice), 20 ether);
    }

    function test_ownerWithdrawalsAreBounded() public {
        _publishAndStock(3);
        _spin(alice, 2);
        assertEq(pool.freeStock(address(common)), 100 ether);
        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(InkSpinPool.ExceedsFree.selector, address(common), 101 ether, 100 ether));
        pool.withdrawTokens(address(common), owner, 101 ether);
        vm.prank(owner);
        pool.withdrawTokens(address(common), owner, 100 ether);

        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(InkSpinPool.ExceedsRevenue.selector, 1, 0));
        pool.withdrawRevenue(payable(owner), 1);

        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(InkSpinPool.SpinsInFlight.selector, 2));
        pool.publish(_table(), PRICE);
    }

    function test_revenueAfterSettlement() public {
        _publishAndStock(3);
        uint256 id = _spin(alice, 1);
        _reveal(id);
        pool.settle(id);
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(InkSpinPool.NotOwner.selector, stranger));
        pool.withdrawRevenue(payable(stranger), PRICE);
        uint256 before = owner.balance;
        vm.prank(owner);
        pool.withdrawRevenue(payable(owner), PRICE);
        assertEq(owner.balance - before, PRICE);
    }

    function test_rejectsStrayEth() public {
        vm.prank(alice);
        (bool ok,) = address(pool).call{value: 1}("");
        assertFalse(ok);
    }

    function test_ownershipIsTwoStep() public {
        vm.prank(owner);
        pool.transferOwnership(bob);
        assertEq(pool.owner(), owner);
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(InkSpinPool.NotPendingOwner.selector, stranger));
        pool.acceptOwnership();
        vm.prank(bob);
        pool.acceptOwnership();
        assertEq(pool.owner(), bob);
    }
}

/// @dev Random sequences of spins, reveals, settlements, refunds, restocks and withdrawals.
contract PoolHandler is PoolBase {
    uint256[] public open;
    uint256 public spins;
    uint256 public settled;
    uint256 public refunded;

    constructor(InkSpinPool p, InkSpinRandom r, MockERC20 c, MockERC20 ra, MockERC20 l, uint256 pk, address o) {
        pool = p;
        random = r;
        common = c;
        rare = ra;
        legend = l;
        owner = o;
        signer = vm.addr(pk);
    }

    function setSeed(uint256 i, bytes32 s) external {
        seeds[i] = s;
    }

    function spin(uint256 who, uint8 count) external {
        count = uint8(bound(count, 1, 5));
        address p = who % 2 == 0 ? alice : bob;
        vm.deal(p, 1 ether);
        (uint256 n, uint64 expiry, bytes memory sig) = _auth(p);
        uint32 v = pool.version();
        vm.prank(p);
        try pool.spin{value: PRICE * count}(count, v, n, expiry, sig) returns (uint256 id) {
            open.push(id);
            ++spins;
        } catch {}
    }

    function revealAndSettle(uint256 k) external {
        if (open.length == 0) return;
        uint256 i = k % open.length;
        uint256 id = open[i];
        InkSpinPool.Spin memory s = pool.spinOf(id);
        InkSpinRandom.Request memory r = random.getRequest(s.requestId);
        if (r.state == InkSpinRandom.State.Pending && block.number <= random.deadlineOf(s.requestId)) {
            if (block.number <= r.requestBlock + 1) vm.roll(r.requestBlock + 2);
            random.reveal(s.requestId, seeds[r.index]);
        }
        try pool.settle(id) {
            _drop(i);
            ++settled;
        } catch {}
    }

    function skipAndRefund(uint256 k) external {
        if (open.length == 0) return;
        uint256 i = k % open.length;
        uint256 id = open[i];
        uint256 d = random.deadlineOf(pool.spinOf(id).requestId);
        if (block.number <= d) vm.roll(d + 1);
        try pool.refund(id) {
            _drop(i);
            ++refunded;
        } catch {}
    }

    function restock(uint256 a) external {
        a = bound(a, 0, 3);
        common.mint(address(pool), 100 ether * a);
        rare.mint(address(pool), 50 ether * a);
        legend.mint(address(pool), 7e6 * a);
    }

    function ownerTakes(uint256 a) external {
        uint256 free = pool.freeStock(address(common));
        if (free == 0) return;
        vm.prank(owner);
        pool.withdrawTokens(address(common), owner, bound(a, 1, free));
    }

    function withdrawRefunds() external {
        if (pool.refundable(alice) > 0) {
            vm.prank(alice);
            pool.withdrawRefund();
        }
    }

    function _drop(uint256 i) private {
        open[i] = open[open.length - 1];
        open.pop();
    }
}

contract PoolInvariantTest is PoolBase {
    PoolHandler internal h;

    function setUp() public override {
        super.setUp();
        _commit(400);
        _publishAndStock(6);
        h = new PoolHandler(pool, random, common, rare, legend, SIGNER_PK, owner);
        for (uint256 i; i < seedCounter; ++i) h.setSeed(i, seeds[i]);
        // The handler signs with the same key the pool trusts.
        targetContract(address(h));
        bytes4[] memory sel = new bytes4[](6);
        sel[0] = PoolHandler.spin.selector;
        sel[1] = PoolHandler.revealAndSettle.selector;
        sel[2] = PoolHandler.skipAndRefund.selector;
        sel[3] = PoolHandler.restock.selector;
        sel[4] = PoolHandler.ownerTakes.selector;
        sel[5] = PoolHandler.withdrawRefunds.selector;
        targetSelector(FuzzSelector({addr: address(h), selectors: sel}));
    }

    /// The run must actually exercise the pool, or the invariants below prove nothing.
    function afterInvariant() public view {
        assertGt(h.spins(), 0, "no spin succeeded");
        assertGt(h.settled() + h.refunded(), 0, "nothing settled or refunded");
    }

    /// ETH held always covers escrow, revenue and refunds owed.
    function invariant_ethSolvent() public view {
        assertGe(address(pool).balance, pool.escrowed() + pool.revenue() + pool.totalRefundable());
    }

    /// Every prize token covers its largest prize for every pull in flight.
    function invariant_tokensCoverPullsInFlight() public view {
        uint32 v = pool.version();
        address[] memory toks = pool.tokensOf(v);
        for (uint256 i; i < toks.length; ++i) {
            assertGe(pool.stockOf(toks[i]), pool.worstCase(v, toks[i]) * pool.outstandingPulls());
        }
    }

    /// Pulls in flight equal the pulls of open spins.
    function invariant_outstandingMatchesOpenSpins() public view {
        uint256 sum;
        uint256 n = pool.spinCount();
        for (uint256 i = 1; i <= n; ++i) {
            InkSpinPool.Spin memory s = pool.spinOf(i);
            if (s.status == InkSpinPool.SpinStatus.Pending) sum += s.count;
        }
        assertEq(sum, pool.outstandingPulls());
    }
}

