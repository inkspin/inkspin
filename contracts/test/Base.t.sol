// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Test} from "forge-std/Test.sol";
import {InkSpinMachine} from "../src/InkSpinMachine.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {MockRandomnessProvider} from "../src/mocks/MockRandomnessProvider.sol";

abstract contract BaseTest is Test {
    bytes32 internal constant EDITION = keccak256("inkspin:first-press:test");
    uint256 internal constant SIGNER_PK = 0xA11CE5169;
    uint64 internal constant TIMEOUT = 1 hours;
    uint256 internal constant FEE = 0.0001 ether;

    address internal configurator = makeAddr("configurator");
    address internal pauserAddr = makeAddr("pauser");
    address internal treasurerAddr = makeAddr("treasurer");
    address internal sponsor = makeAddr("sponsor");
    address internal fulfiller = makeAddr("fulfiller");
    address internal stranger = makeAddr("stranger");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal signer;

    MockRandomnessProvider internal provider;
    InkSpinMachine internal machine;
    MockERC20[] internal tokens;
    uint64 internal closesAt;
    uint256 internal nextNonce = 1;

    function setUp() public virtual {
        vm.warp(1_800_000_000);
        signer = vm.addr(SIGNER_PK);
        provider = new MockRandomnessProvider(fulfiller, FEE);
        closesAt = uint64(block.timestamp + 30 days);
    }

    // ---------------------------------------------------------------- config helpers

    function _cfg(uint32 limit) internal view returns (InkSpinMachine.Config memory) {
        return InkSpinMachine.Config({
            editionId: EDITION,
            provider: address(provider),
            eligibilitySigner: signer,
            perWalletLimit: limit,
            closesAt: closesAt,
            requestTimeout: TIMEOUT,
            configurator: configurator,
            pauser: pauserAddr,
            treasurer: treasurerAddr,
            entryToken: address(0),
            entryPrice: 0
        });
    }

    function _paidCfg(uint32 limit, address entryToken_, uint256 price)
        internal
        view
        returns (InkSpinMachine.Config memory c)
    {
        c = _cfg(limit);
        c.entryToken = entryToken_;
        c.entryPrice = price;
    }

    /// @dev Three slots: 18, 6 and 8 decimals. Counts 3 / 2 / 1.
    function _smallSlots() internal returns (InkSpinMachine.Slot[] memory slots) {
        delete tokens;
        tokens.push(new MockERC20("Alpha", "ALP", 18));
        tokens.push(new MockERC20("Beta", "BET", 6));
        tokens.push(new MockERC20("Gamma", "GAM", 8));
        slots = new InkSpinMachine.Slot[](3);
        slots[0] = InkSpinMachine.Slot(address(tokens[0]), 100e18, 3);
        slots[1] = InkSpinMachine.Slot(address(tokens[1]), 5e6, 2);
        slots[2] = InkSpinMachine.Slot(address(tokens[2]), 10_000, 1);
    }

    function _deploy(InkSpinMachine.Config memory cfg, InkSpinMachine.Slot[] memory slots)
        internal
        returns (InkSpinMachine m)
    {
        m = new InkSpinMachine(cfg, slots);
    }

    function _fundAll(InkSpinMachine m) internal {
        InkSpinMachine.Slot[] memory slots = m.getSlots();
        for (uint256 i = 0; i < slots.length; ++i) {
            uint256 amt = uint256(slots[i].initialCount) * slots[i].amountPerCapsule;
            MockERC20(slots[i].token).mint(sponsor, amt);
            vm.startPrank(sponsor);
            MockERC20(slots[i].token).approve(address(m), amt);
            m.fund(slots[i].token, amt);
            vm.stopPrank();
        }
    }

    function _open(InkSpinMachine m) internal {
        vm.prank(configurator);
        m.open();
        vm.deal(sponsor, 100 ether);
        vm.prank(sponsor);
        m.fundFees{value: 10 ether}();
    }

    /// @dev Deployed, funded and opened small machine with the given per-wallet limit.
    function _openSmall(uint32 limit) internal returns (InkSpinMachine m) {
        m = _deploy(_cfg(limit), _smallSlots());
        _fundAll(m);
        _open(m);
        machine = m;
    }

    // ---------------------------------------------------------------- draw helpers

    function _signWith(uint256 pk, InkSpinMachine m, address player, uint256 nonce, uint64 expiry)
        internal
        view
        returns (bytes memory)
    {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, m.authorizationDigest(player, nonce, expiry));
        return abi.encodePacked(r, s, v);
    }

    function _sign(InkSpinMachine m, address player, uint256 nonce, uint64 expiry)
        internal
        view
        returns (bytes memory)
    {
        return _signWith(SIGNER_PK, m, player, nonce, expiry);
    }

    function _request(InkSpinMachine m, address player) internal returns (uint256 drawId) {
        uint256 nonce = nextNonce++;
        uint64 expiry = uint64(block.timestamp + 10 minutes);
        bytes memory sig = _sign(m, player, nonce, expiry);
        uint64 rev = m.inventoryRevision();
        uint256 price = m.entryPrice();
        if (price != 0) {
            // Paid mode: the player holds and approves EXACTLY one entry price.
            MockERC20 entry = MockERC20(m.entryToken());
            entry.mint(player, price);
            vm.prank(player);
            entry.approve(address(m), price);
        }
        vm.prank(player);
        drawId = m.requestDraw(rev, nonce, expiry, sig);
    }

    function _fulfill(InkSpinMachine m, uint256 drawId, uint256 word) internal {
        uint256 requestId = m.getDraw(drawId).requestId;
        MockRandomnessProvider p = MockRandomnessProvider(m.provider());
        vm.prank(fulfiller);
        p.fulfill(requestId, word);
    }

    /// @dev request + fulfill + finalize (not claimed).
    function _settle(InkSpinMachine m, address player, uint256 word) internal returns (uint256 drawId) {
        drawId = _request(m, player);
        _fulfill(m, drawId, word);
        m.finalize(drawId);
    }

    function _assertSolvent(InkSpinMachine m) internal view {
        InkSpinMachine.Slot[] memory slots = m.getSlots();
        uint32[] memory rem = m.remainingCounts();
        uint256 sum;
        for (uint256 i = 0; i < slots.length; ++i) {
            (uint256 bal, uint256 prot) = m.solvency(slots[i].token);
            assertGe(bal, prot, "balance >= protected");
            assertLe(rem[i], slots[i].initialCount, "no slot overflow");
            sum += rem[i];
        }
        assertEq(sum, m.totalRemaining(), "sum(remaining) == totalRemaining");
        assertEq(m.deficientTokens().length, 0);
        assertTrue(m.isSolvent());
    }
}
