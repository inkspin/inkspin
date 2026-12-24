// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {BaseTest} from "./Base.t.sol";
import {InkSpinMachine} from "../src/InkSpinMachine.sol";
import {InkSpinEntropy} from "../src/InkSpinEntropy.sol";
import {SelectionLib} from "../src/SelectionLib.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {IRandomnessConsumer} from "../src/interfaces/IRandomnessAdapter.sol";

/// @dev Minimal consumer used for provider unit tests.
contract RecordingConsumer is IRandomnessConsumer {
    InkSpinEntropy public entropy;
    bool public rejectCallback;
    mapping(uint256 => uint256) public words;
    mapping(uint256 => bool) public delivered;
    uint256 public deliveries;

    error CallbackRejected();

    function setEntropy(InkSpinEntropy e) external {
        entropy = e;
    }

    function setReject(bool r) external {
        rejectCallback = r;
    }

    function request() external payable returns (uint256) {
        return entropy.requestRandomness{value: msg.value}();
    }

    function fulfillRandomness(uint256 requestId, uint256 word) external {
        require(msg.sender == address(entropy), "not entropy");
        if (rejectCallback) revert CallbackRejected();
        require(!delivered[requestId], "double delivery");
        delivered[requestId] = true;
        words[requestId] = word;
        deliveries++;
    }
}

abstract contract EntropyHelpers is BaseTest {
    address internal entropyAdmin = makeAddr("entropyAdmin");
    uint256 internal constant EFEE = 0.0002 ether;

    /// @dev links[i] = H^i(seed); head = links[n]; request k is answered with links[n - k].
    function _chain(bytes32 seed, uint256 n) internal pure returns (bytes32[] memory links) {
        links = new bytes32[](n + 1);
        links[0] = seed;
        for (uint256 i = 1; i <= n; ++i) {
            links[i] = keccak256(abi.encode(links[i - 1]));
        }
    }
}

// =============================================================================================
// Provider unit tests
// =============================================================================================

contract InkSpinEntropyTest is EntropyHelpers {
    uint64 internal constant N = 6;
    InkSpinEntropy internal entropy;
    RecordingConsumer internal cons;
    bytes32[] internal links;

    function setUp() public override {
        super.setUp();
        vm.roll(1_000);
        links = _chain(keccak256("unit-seed"), N);
        entropy = new InkSpinEntropy(links[N], N, EFEE, entropyAdmin);
        cons = new RecordingConsumer();
        cons.setEntropy(entropy);
        vm.prank(entropyAdmin);
        entropy.bindConsumer(address(cons));
        vm.deal(address(this), 100 ether);
    }

    function _req() internal returns (uint256) {
        return cons.request{value: EFEE}();
    }

    // ------------------------------------------------------------------ construction and binding

    function test_constructor_commitsAndValidates() public {
        vm.expectEmit(true, true, true, true);
        emit InkSpinEntropy.Committed(links[N], N);
        InkSpinEntropy e = new InkSpinEntropy(links[N], N, EFEE, entropyAdmin);
        assertEq(e.commitment(), links[N]);
        assertEq(e.chainLength(), N);
        assertEq(e.fee(), EFEE);
        assertEq(e.admin(), entropyAdmin);
        assertEq(e.consumer(), address(0));
        assertEq(e.revealedCount(), 0);
        assertEq(e.nextRequestId(), 1);
        assertFalse(e.IS_MOCK());
        assertEq(e.PROVIDER_KIND(), "inkspin-commit-reveal-v1");

        vm.expectRevert(InkSpinEntropy.InvalidChain.selector);
        new InkSpinEntropy(links[N], 0, EFEE, entropyAdmin);
        vm.expectRevert(InkSpinEntropy.InvalidChain.selector);
        new InkSpinEntropy(bytes32(0), N, EFEE, entropyAdmin);
        vm.expectRevert(InkSpinEntropy.ZeroAddress.selector);
        new InkSpinEntropy(links[N], N, EFEE, address(0));
    }

    function test_bindConsumer_onceAdminOnlyContractOnly() public {
        InkSpinEntropy e = new InkSpinEntropy(links[N], N, EFEE, entropyAdmin);

        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.NotAdmin.selector, stranger));
        e.bindConsumer(address(cons));

        vm.startPrank(entropyAdmin);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.NotAContract.selector, stranger));
        e.bindConsumer(stranger);
        vm.expectRevert(InkSpinEntropy.ZeroAddress.selector);
        e.bindConsumer(address(0));

        vm.expectEmit(true, true, true, true, address(e));
        emit InkSpinEntropy.ConsumerBound(address(cons));
        e.bindConsumer(address(cons));
        assertEq(e.consumer(), address(cons));

        // Second bind, to the same or another contract, is refused forever.
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.ConsumerAlreadyBound.selector, address(cons)));
        e.bindConsumer(address(cons));
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.ConsumerAlreadyBound.selector, address(cons)));
        e.bindConsumer(address(entropy));
        vm.stopPrank();
    }

    function test_request_beforeBindingIsImpossible() public {
        InkSpinEntropy e = new InkSpinEntropy(links[N], N, 0, entropyAdmin);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.NotConsumer.selector, address(this)));
        e.requestRandomness();
    }

    // ------------------------------------------------------------------ requests

    function test_request_onlyConsumerExactFee() public {
        address[3] memory callers = [stranger, entropyAdmin, alice];
        for (uint256 i = 0; i < 3; ++i) {
            vm.deal(callers[i], 1 ether);
            vm.prank(callers[i]);
            vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.NotConsumer.selector, callers[i]));
            entropy.requestRandomness{value: EFEE}();
        }

        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.WrongFee.selector, EFEE, EFEE - 1));
        cons.request{value: EFEE - 1}();
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.WrongFee.selector, EFEE, EFEE + 1));
        cons.request{value: EFEE + 1}();
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.WrongFee.selector, EFEE, 0));
        cons.request{value: 0}();
        assertEq(entropy.nextRequestId(), 1);

        vm.expectEmit(true, true, true, true, address(entropy));
        emit InkSpinEntropy.Requested(1, address(cons), 1_000);
        uint256 id = _req();
        assertEq(id, 1);
        assertEq(entropy.nextRequestId(), 2);
        (address c, uint64 bn, bytes32 pinned, bool fulfilled) = entropy.getRequest(1);
        assertEq(c, address(cons));
        assertEq(bn, 1_000);
        assertEq(pinned, bytes32(0));
        assertFalse(fulfilled);
        assertEq(cons.deliveries(), 0, "no synchronous callback");
        assertEq(address(entropy).balance, EFEE);
    }

    function test_request_chainExhaustion() public {
        for (uint256 k = 1; k <= N; ++k) {
            assertEq(_req(), k);
        }
        vm.expectRevert(InkSpinEntropy.ChainExhausted.selector);
        cons.request{value: EFEE}();
        assertEq(entropy.nextRequestId(), N + 1);
    }

    // ------------------------------------------------------------------ pin

    function test_pin_needsTheNextBlockToExist() public {
        uint256 id = _req(); // block 1000 -> needs blockhash(1001)
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.BlockhashUnavailable.selector, id));
        entropy.pin(id); // same block
        vm.roll(1_001);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.BlockhashUnavailable.selector, id));
        entropy.pin(id); // block 1001 is being built: its hash does not exist yet
        // Not even a correct secret gets a word without the block hash.
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.BlockhashUnavailable.selector, id));
        entropy.reveal(id, links[N - 1]);
        assertEq(entropy.commitment(), links[N], "secret was not consumed");

        vm.roll(1_002);
        bytes32 expected = blockhash(1_001);
        assertTrue(expected != bytes32(0));
        vm.expectEmit(true, true, true, true, address(entropy));
        emit InkSpinEntropy.Pinned(id, expected);
        vm.prank(stranger); // permissionless
        entropy.pin(id);
        (,, bytes32 pinned,) = entropy.getRequest(id);
        assertEq(pinned, expected);
    }

    function test_pin_idempotentAndUnknownId() public {
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.UnknownRequest.selector, 1));
        entropy.pin(1);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.UnknownRequest.selector, 0));
        entropy.pin(0);

        uint256 id = _req();
        vm.roll(1_002);
        entropy.pin(id);
        (,, bytes32 first,) = entropy.getRequest(id);

        // Later pins (by anyone, at any time, even after the hash changed or expired) change nothing.
        vm.setBlockhash(1_001, keccak256("reorged"));
        vm.recordLogs();
        vm.prank(alice);
        entropy.pin(id);
        vm.roll(5_000);
        entropy.pin(id);
        assertEq(vm.getRecordedLogs().length, 0, "Pinned emitted only once");
        (,, bytes32 again,) = entropy.getRequest(id);
        assertEq(again, first);
    }

    function test_pin_windowBoundaries() public {
        uint256 id = _req(); // target block 1001
        vm.roll(1_001 + 256); // last block in which blockhash(1001) is still available
        entropy.pin(id);

        uint256 id2 = _req(); // requested in block 1257 -> target 1258
        vm.roll(1_258 + 257); // one block too late
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.BlockhashUnavailable.selector, id2));
        entropy.pin(id2);
    }

    // ------------------------------------------------------------------ reveal

    function test_reveal_fullChainInOrder() public {
        for (uint256 k = 1; k <= N; ++k) {
            uint256 id = _req();
            assertEq(id, k);
            vm.roll(block.number + 2);
            bytes32 bh = blockhash(block.number - 1);
            bytes32 secret = links[N - k];
            uint256 word = entropy.computeWord(secret, bh, id, address(cons), block.chainid, address(entropy));

            vm.expectEmit(true, true, true, true, address(entropy));
            emit InkSpinEntropy.Pinned(id, bh);
            vm.expectEmit(true, true, true, true, address(entropy));
            emit InkSpinEntropy.Revealed(id, secret, bh, word);
            vm.prank(stranger); // anyone holding the secret may submit it
            entropy.reveal(id, secret);

            assertEq(cons.words(id), word);
            assertTrue(cons.delivered(id));
            assertEq(entropy.revealedCount(), k);
            assertEq(entropy.commitment(), secret);
            (,, bytes32 pinned, bool fulfilled) = entropy.getRequest(id);
            assertEq(pinned, bh);
            assertTrue(fulfilled);
        }
        assertEq(entropy.commitment(), links[0], "the seed itself is the last link");
        assertEq(cons.deliveries(), N);
        vm.expectRevert(InkSpinEntropy.ChainExhausted.selector);
        cons.request{value: EFEE}();
    }

    function test_reveal_wrongSecretReverts() public {
        uint256 id = _req();
        vm.roll(block.number + 2);
        bytes32[4] memory wrong = [links[N], links[N - 2], links[0], bytes32(0)];
        for (uint256 i = 0; i < 4; ++i) {
            vm.expectRevert(InkSpinEntropy.InvalidSecret.selector);
            entropy.reveal(id, wrong[i]);
        }
        assertEq(entropy.revealedCount(), 0);
        assertEq(cons.deliveries(), 0);
        entropy.reveal(id, links[N - 1]);
    }

    function test_reveal_outOfOrderDoubleAndUnknown() public {
        // Nothing requested yet: even the correct first secret cannot be revealed early.
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.UnknownRequest.selector, 1));
        entropy.reveal(1, links[N - 1]);
        assertEq(entropy.commitment(), links[N]);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.OutOfOrder.selector, 1, 0));
        entropy.reveal(0, links[N - 1]);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.OutOfOrder.selector, 1, 7));
        entropy.reveal(7, links[N - 1]);

        _req();
        _req();
        vm.roll(block.number + 2);

        // Request 2 cannot jump the queue, with either secret.
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.OutOfOrder.selector, 1, 2));
        entropy.reveal(2, links[N - 2]);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.OutOfOrder.selector, 1, 2));
        entropy.reveal(2, links[N - 1]);

        entropy.reveal(1, links[N - 1]);
        uint256 word1 = cons.words(1);

        // Double reveal of request 1, with the same or the next secret.
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.OutOfOrder.selector, 2, 1));
        entropy.reveal(1, links[N - 1]);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.OutOfOrder.selector, 2, 1));
        entropy.reveal(1, links[N - 2]);
        assertEq(cons.words(1), word1);
        assertEq(cons.deliveries(), 1);

        // Request 3 does not exist yet.
        entropy.reveal(2, links[N - 2]);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.UnknownRequest.selector, 3));
        entropy.reveal(3, links[N - 3]);
    }

    function test_reveal_after256BlocksNeedsAnEarlierPin() public {
        uint256 unpinned = _req(); // block 1000, never pinned
        vm.roll(1_001 + 257);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.BlockhashUnavailable.selector, unpinned));
        entropy.reveal(unpinned, links[N - 1]);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.BlockhashUnavailable.selector, unpinned));
        entropy.pin(unpinned);
        assertEq(entropy.revealedCount(), 0);
        assertEq(entropy.commitment(), links[N], "no fallback word, secret not consumed");
    }

    function test_reveal_after256BlocksWithEarlierPinSucceeds() public {
        uint256 id = _req(); // block 1000
        vm.roll(1_002);
        bytes32 bh = blockhash(1_001);
        entropy.pin(id);

        vm.roll(1_000_000); // far beyond the window
        assertEq(blockhash(1_001), bytes32(0), "hash is gone from the EVM");
        entropy.reveal(id, links[N - 1]);
        assertEq(
            cons.words(id), entropy.computeWord(links[N - 1], bh, id, address(cons), block.chainid, address(entropy))
        );
    }

    function test_reveal_callbackRevertIsRetryable() public {
        uint256 id = _req();
        vm.roll(block.number + 2);
        cons.setReject(true);
        vm.expectRevert(RecordingConsumer.CallbackRejected.selector);
        entropy.reveal(id, links[N - 1]);
        assertEq(entropy.revealedCount(), 0);
        assertEq(entropy.commitment(), links[N]);
        (,, bytes32 pinned, bool fulfilled) = entropy.getRequest(id);
        assertEq(pinned, bytes32(0), "the in-reveal pin was rolled back too");
        assertFalse(fulfilled);

        cons.setReject(false);
        entropy.reveal(id, links[N - 1]);
        assertEq(entropy.revealedCount(), 1);
        assertTrue(cons.delivered(id));
    }

    function test_word_dependsOnBlockhashAndEveryBoundField() public {
        uint256 id = _req();
        vm.roll(block.number + 2);
        bytes32 secret = links[N - 1];
        bytes32 bhA = keccak256("block A");
        bytes32 bhB = keccak256("block B");

        uint256 snap = vm.snapshotState();
        vm.setBlockhash(1_001, bhA);
        entropy.reveal(id, secret);
        uint256 wordA = cons.words(id);
        assertEq(wordA, entropy.computeWord(secret, bhA, id, address(cons), block.chainid, address(entropy)));
        vm.revertToState(snap);

        vm.setBlockhash(1_001, bhB);
        entropy.reveal(id, secret);
        uint256 wordB = cons.words(id);
        assertEq(wordB, entropy.computeWord(secret, bhB, id, address(cons), block.chainid, address(entropy)));
        assertTrue(wordA != wordB, "a different block hash gives a different word");

        // computeWord is exactly the documented encoding and binds every field.
        uint256 base = entropy.computeWord(secret, bhA, 1, address(cons), 57073, address(entropy));
        assertEq(
            base,
            uint256(keccak256(abi.encode(secret, bhA, uint256(1), address(cons), uint256(57073), address(entropy))))
        );
        assertTrue(base != entropy.computeWord(links[N - 2], bhA, 1, address(cons), 57073, address(entropy)));
        assertTrue(base != entropy.computeWord(secret, bhA, 2, address(cons), 57073, address(entropy)));
        assertTrue(base != entropy.computeWord(secret, bhA, 1, address(this), 57073, address(entropy)));
        assertTrue(base != entropy.computeWord(secret, bhA, 1, address(cons), 763373, address(entropy)));
        assertTrue(base != entropy.computeWord(secret, bhA, 1, address(cons), 57073, address(this)));
    }

    // ------------------------------------------------------------------ fees

    function test_withdrawFees_adminOnly() public {
        _req();
        _req();
        address payable to = payable(makeAddr("entropyFees"));
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.NotAdmin.selector, stranger));
        entropy.withdrawFees(stranger);
        vm.prank(address(cons));
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.NotAdmin.selector, address(cons)));
        entropy.withdrawFees(address(cons));

        vm.startPrank(entropyAdmin);
        vm.expectRevert(InkSpinEntropy.ZeroAddress.selector);
        entropy.withdrawFees(address(0));
        vm.expectEmit(true, true, true, true, address(entropy));
        emit InkSpinEntropy.FeesWithdrawn(to, 2 * EFEE);
        entropy.withdrawFees(to);
        vm.stopPrank();
        assertEq(to.balance, 2 * EFEE);
        assertEq(address(entropy).balance, 0);
    }

    // ------------------------------------------------------------------ fuzz

    /// @dev Random seeds, chain lengths and block hashes: every delivered word equals computeWord,
    ///      the chain is consumed link by link, and a wrong secret never passes.
    function testFuzz_deliveredWordMatchesComputeWord(bytes32 seed, uint8 lenRaw, bytes32[8] memory hashes, bytes32 bad)
        public
    {
        uint64 len = uint64(bound(lenRaw, 1, 8));
        bytes32[] memory l = _chain(seed, len);
        InkSpinEntropy e = new InkSpinEntropy(l[len], len, 0, entropyAdmin);
        RecordingConsumer c = new RecordingConsumer();
        c.setEntropy(e);
        vm.prank(entropyAdmin);
        e.bindConsumer(address(c));

        for (uint256 k = 1; k <= len; ++k) {
            uint256 id = c.request();
            uint256 reqBlock = block.number;
            vm.roll(reqBlock + 2 + (uint256(hashes[k - 1]) % 200));
            bytes32 bh = hashes[k - 1] == bytes32(0) ? bytes32(uint256(1)) : hashes[k - 1];
            vm.setBlockhash(reqBlock + 1, bh);

            bytes32 secret = l[len - k];
            if (bad != secret) {
                vm.expectRevert(InkSpinEntropy.InvalidSecret.selector);
                e.reveal(id, bad);
            }
            e.reveal(id, secret);
            assertEq(c.words(id), e.computeWord(secret, bh, id, address(c), block.chainid, address(e)));
            assertEq(c.words(id), uint256(keccak256(abi.encode(secret, bh, id, address(c), block.chainid, address(e)))));
            assertEq(e.commitment(), secret);
            assertEq(e.revealedCount(), k);
        }
        vm.expectRevert(InkSpinEntropy.ChainExhausted.selector);
        c.request();
    }
}

// =============================================================================================
// End to end with the real InkSpinMachine (paid mode)
// =============================================================================================

contract InkSpinEntropyMachineTest is EntropyHelpers {
    uint256 internal constant PRICE = 5e6;
    InkSpinEntropy internal entropy;
    bytes32[] internal links;
    uint64 internal chainLen;
    MockERC20 internal usdc;
    InkSpinMachine.Slot[] internal fp;
    mapping(address => uint256) internal paidOut;

    function _deployEntropyMachine(InkSpinMachine.Slot[] memory slots, uint32 limit, address entryToken, uint64 len)
        internal
        returns (InkSpinMachine m)
    {
        vm.roll(50_000);
        chainLen = len;
        links = _chain(keccak256(abi.encode("e2e-seed", len)), len);
        entropy = new InkSpinEntropy(links[len], len, EFEE, entropyAdmin);
        InkSpinMachine.Config memory c = _paidCfg(limit, entryToken, PRICE);
        c.provider = address(entropy);
        m = _deploy(c, slots);
        vm.prank(entropyAdmin);
        entropy.bindConsumer(address(m));
        _fundAll(m);
        _open(m);
        machine = m;
    }

    function _small(uint32 limit) internal returns (InkSpinMachine m) {
        InkSpinMachine.Slot[] memory slots = _smallSlots();
        usdc = tokens[1]; // entry token is also prize slot 1
        m = _deployEntropyMachine(slots, limit, address(usdc), 6);
    }

    function _secretFor(uint256 requestId) internal view returns (bytes32) {
        return links[chainLen - requestId];
    }

    function test_e2e_requestPinRevealFinalizeClaim() public {
        InkSpinMachine m = _small(2);
        assertEq(m.provider(), address(entropy));
        uint256 feeBudget = m.feeBalance();

        uint256 drawId = _request(m, alice);
        InkSpinMachine.Draw memory d = m.getDraw(drawId);
        assertEq(d.requestId, 1);
        assertEq(uint8(d.status), uint8(InkSpinMachine.DrawStatus.Requested), "asynchronous");
        assertEq(m.feeBalance(), feeBudget - EFEE);
        assertEq(address(entropy).balance, EFEE);
        assertEq(m.escrowedEntries(), PRICE);
        (address c, uint64 bn,,) = entropy.getRequest(1);
        assertEq(c, address(m));
        assertEq(bn, block.number);

        vm.roll(block.number + 2);
        vm.prank(stranger);
        entropy.pin(1);
        (,, bytes32 pinned,) = entropy.getRequest(1);
        uint256 expectedWord =
            entropy.computeWord(_secretFor(1), pinned, 1, address(m), block.chainid, address(entropy));

        vm.expectEmit(true, true, true, true, address(m));
        emit InkSpinMachine.RandomnessDelivered(drawId, 1, expectedWord);
        entropy.reveal(1, _secretFor(1));
        d = m.getDraw(drawId);
        assertEq(uint8(d.status), uint8(InkSpinMachine.DrawStatus.WordDelivered));
        assertEq(d.word, expectedWord);

        uint256 expectedIndex = SelectionLib.toIndex(expectedWord, 6);
        uint256 expectedSlot = SelectionLib.selectSlot(m.remainingCounts(), expectedIndex);
        m.finalize(drawId);
        d = m.getDraw(drawId);
        assertEq(d.index, expectedIndex);
        assertEq(d.slot, expectedSlot);
        assertEq(m.revenueAvailable(), PRICE);
        assertEq(m.escrowedEntries(), 0);

        uint256 before = MockERC20(d.token).balanceOf(alice);
        vm.prank(stranger);
        m.claim(drawId);
        assertEq(MockERC20(d.token).balanceOf(alice) - before, d.amount);
        _assertSolvent(m);

        // The machine rejects a replay of the same delivery and any direct caller.
        vm.prank(address(entropy));
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.UnknownRequest.selector, 1));
        m.fulfillRandomness(1, 123);
        vm.prank(entropyAdmin);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.NotProvider.selector, entropyAdmin));
        m.fulfillRandomness(1, 123);
    }

    function test_e2e_onlyTheMachineCanRequest() public {
        InkSpinMachine m = _small(2);
        vm.deal(entropyAdmin, 1 ether);
        vm.prank(entropyAdmin);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.NotConsumer.selector, entropyAdmin));
        entropy.requestRandomness{value: EFEE}();
        // The admin cannot rebind to a machine it controls.
        vm.prank(entropyAdmin);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.ConsumerAlreadyBound.selector, address(m)));
        entropy.bindConsumer(address(usdc));
    }

    function test_e2e_withheldRevealStallsThenLateRevealRecovers() public {
        InkSpinMachine m = _small(3);
        uint256 drawId = _request(m, alice);

        // The hash is pinned in time by a bystander; the operator then goes silent.
        vm.roll(block.number + 2);
        vm.prank(bob);
        entropy.pin(1);
        (,, bytes32 pinned,) = entropy.getRequest(1);

        vm.warp(m.getDraw(drawId).deadline + 1);
        vm.roll(block.number + 5_000); // far beyond the blockhash window
        vm.prank(stranger);
        m.flagStalled(drawId);
        assertTrue(m.halted());
        assertEq(m.escrowedEntries(), PRICE, "entry fee stays escrowed while stalled");
        vm.prank(treasurerAddr);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.ExceedsRevenue.selector, 1, 0));
        m.withdrawRevenue(treasurerAddr, 1);

        // No new draw can start, so no second request reaches the provider either.
        (uint64 expiry, bytes memory sig) = (uint64(block.timestamp + 60), "");
        sig = _sign(m, bob, 77, expiry);
        vm.prank(bob);
        vm.expectRevert(InkSpinMachine.MachineHalted.selector);
        m.requestDraw(0, 77, expiry, sig);
        assertEq(entropy.nextRequestId(), 2);

        // Days later the operator reveals. Waiting could not change the word.
        vm.warp(block.timestamp + 3 days);
        uint256 expectedWord =
            entropy.computeWord(_secretFor(1), pinned, 1, address(m), block.chainid, address(entropy));
        entropy.reveal(1, _secretFor(1));
        assertEq(m.getDraw(drawId).word, expectedWord);
        assertTrue(m.halted(), "halt clears at finalize");
        m.finalize(drawId);
        assertFalse(m.halted());
        assertEq(m.revenueAvailable(), PRICE);
        assertEq(m.escrowedEntries(), 0);
        m.claim(drawId);

        // Service resumes with the next chain link.
        uint256 next = _request(m, bob);
        vm.roll(block.number + 2);
        entropy.reveal(2, _secretFor(2));
        m.finalize(next);
        _assertSolvent(m);
    }

    function test_e2e_unpinnedRequestPastWindowIsPermanentlyStuck() public {
        // Documents the liveness limit: nobody pinned within 256 blocks.
        InkSpinMachine m = _small(3);
        uint256 drawId = _request(m, alice);
        vm.roll(block.number + 300);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.BlockhashUnavailable.selector, 1));
        entropy.reveal(1, _secretFor(1));
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.BlockhashUnavailable.selector, 1));
        entropy.pin(1);

        vm.warp(m.getDraw(drawId).deadline + 1);
        m.flagStalled(drawId);
        assertTrue(m.halted());
        assertEq(m.pendingDrawId(), drawId);
        assertEq(m.escrowedEntries(), PRICE);
        vm.warp(closesAt + 1);
        vm.expectRevert(abi.encodeWithSelector(InkSpinMachine.DrawInProgress.selector, drawId));
        m.close();
    }

    // ------------------------------------------------------------------ 200-capsule paid run

    function _firstPress() internal returns (InkSpinMachine.Slot[] memory slots) {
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
            5e6,
            5e6,
            0.002e18,
            10_000
        ];
        slots = new InkSpinMachine.Slot[](14);
        delete tokens;
        for (uint256 i = 0; i < 14; ++i) {
            MockERC20 t = new MockERC20("T", "T", decimals[i]);
            tokens.push(t);
            slots[i] = InkSpinMachine.Slot(address(t), amounts[i], counts[i]);
            fp.push(slots[i]);
        }
    }

    function test_e2e_full200CapsulePaidRunOnEntropy() public {
        InkSpinMachine.Slot[] memory slots = _firstPress();
        usdc = MockERC20(slots[10].token);
        InkSpinMachine m = _deployEntropyMachine(slots, 1, address(usdc), 200);
        uint32[] memory shadow = m.remainingCounts();

        for (uint256 d = 0; d < 200; ++d) {
            address player = address(uint160(0x3000_0000 + d));
            uint256 drawId = _request(m, player);
            vm.roll(block.number + 2); // at least one new block between request and reveal
            _revealAndCheck(m, drawId, shadow);
            shadow[m.getDraw(drawId).slot]--;
            _claimExact(m, drawId, player);
        }

        assertEq(m.totalRemaining(), 0);
        for (uint256 i = 0; i < 14; ++i) {
            assertEq(shadow[i], 0);
            assertEq(m.remainingCounts()[i], 0);
            assertEq(paidOut[fp[i].token], uint256(fp[i].initialCount) * fp[i].amountPerCapsule);
        }
        assertEq(entropy.revealedCount(), 200);
        assertEq(entropy.nextRequestId(), 201);
        assertEq(entropy.commitment(), links[0]);
        assertEq(address(entropy).balance, 200 * EFEE);

        // Every fee is accounted for and reaches the treasury; only revenue is left in the machine.
        assertEq(m.totalEntriesPaid(), 200 * PRICE);
        assertEq(m.escrowedEntries(), 0);
        assertEq(m.revenueAvailable(), 200 * PRICE);
        assertEq(usdc.balanceOf(address(m)), 200 * PRICE);
        vm.prank(treasurerAddr);
        m.withdrawRevenue(treasurerAddr, 200 * PRICE);
        assertEq(usdc.balanceOf(treasurerAddr), 200 * PRICE);
        for (uint256 i = 0; i < 14; ++i) {
            assertEq(MockERC20(fp[i].token).balanceOf(address(m)), 0);
        }
        m.close();
    }

    function _revealAndCheck(InkSpinMachine m, uint256 drawId, uint32[] memory shadow) internal {
        uint256 requestId = m.getDraw(drawId).requestId;
        assertEq(requestId, drawId);
        bytes32 bh = blockhash(block.number - 1);
        bytes32 secret = _secretFor(requestId);
        entropy.reveal(requestId, secret);
        uint256 word = entropy.computeWord(secret, bh, requestId, address(m), block.chainid, address(entropy));
        uint256 total = m.totalRemaining();
        m.finalize(drawId);
        InkSpinMachine.Draw memory dr = m.getDraw(drawId);
        assertEq(dr.word, word, "word == computeWord");
        assertEq(dr.index, SelectionLib.toIndex(word, total));
        assertEq(dr.slot, SelectionLib.selectSlot(shadow, dr.index));
        assertGt(shadow[dr.slot], 0);
    }

    function _claimExact(InkSpinMachine m, uint256 drawId, address player) internal {
        InkSpinMachine.Draw memory dr = m.getDraw(drawId);
        MockERC20 t = MockERC20(dr.token);
        uint256 playerBefore = t.balanceOf(player);
        uint256 machineBefore = t.balanceOf(address(m));
        m.claim(drawId);
        assertEq(t.balanceOf(player) - playerBefore, dr.amount);
        assertEq(machineBefore - t.balanceOf(address(m)), dr.amount);
        paidOut[dr.token] += dr.amount;
    }
}
