// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {InkSpinEntropy} from "../src/InkSpinEntropy.sol";
import {EntropyHelpers, RecordingConsumer} from "./Entropy.t.sol";

/// @dev Stand-in for the EIP-2935 history contract: raw 32-byte block number in, 32-byte hash out,
///      reverting outside its 8191-block window like the real one. `mode` simulates misbehaviour.
contract MockHistory {
    mapping(uint256 => bytes32) public stored;
    uint256 public mode; // 0 normal, 1 short answer, 2 revert, 3 zero hash

    function set(uint256 n, bytes32 h) external {
        stored[n] = h;
    }

    function setMode(uint256 m) external {
        mode = m;
    }

    fallback(bytes calldata data) external returns (bytes memory) {
        require(data.length == 32, "bad input");
        uint256 n = abi.decode(data, (uint256));
        require(n < block.number && block.number - n <= 8191, "out of window");
        if (mode == 1) return hex"01";
        if (mode == 2) revert("broken");
        if (mode == 3) return abi.encode(bytes32(0));
        return abi.encode(stored[n]);
    }
}

contract InkSpinEntropyHistoryTest is EntropyHelpers {
    uint64 internal constant N = 4;
    InkSpinEntropy internal entropy;
    RecordingConsumer internal cons;
    bytes32[] internal links;
    MockHistory internal history;

    function setUp() public override {
        super.setUp();
        vm.roll(1_000);
        links = _chain(keccak256("history-seed"), N);
        entropy = new InkSpinEntropy(links[N], N, 0, entropyAdmin);
        cons = new RecordingConsumer();
        cons.setEntropy(entropy);
        vm.prank(entropyAdmin);
        entropy.bindConsumer(address(cons));
    }

    function _installHistory() internal {
        vm.etch(entropy.HISTORY(), type(MockHistory).runtimeCode);
        history = MockHistory(payable(entropy.HISTORY()));
    }

    function test_pinWindow_reportsTheAvailableWindow() public {
        assertEq(entropy.HISTORY(), 0x0000F90827F1C53a10cb7A02335B175320002935);
        assertEq(entropy.pinWindow(), 256, "no history contract: blockhash only");
        _installHistory();
        assertEq(entropy.pinWindow(), 8191);
    }

    function test_pin_withoutHistoryStillFailsAfter256Blocks() public {
        uint256 id = cons.request(); // target 1001
        vm.roll(1_001 + 257);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.BlockhashUnavailable.selector, id));
        entropy.pin(id);
    }

    function test_pin_fallsBackToHistoryAfter256Blocks() public {
        _installHistory();
        uint256 id = cons.request(); // target 1001
        bytes32 h = keccak256("block 1001");
        history.set(1_001, h);
        vm.roll(1_001 + 1_500); // far past the 256-block blockhash window
        vm.expectEmit(true, true, true, true, address(entropy));
        emit InkSpinEntropy.Pinned(id, h);
        vm.prank(stranger); // still permissionless
        entropy.pin(id);
        (,, bytes32 pinned,) = entropy.getRequest(id);
        assertEq(pinned, h);
    }

    function test_reveal_lateRevealDeliversTheWordFromTheHistoryHash() public {
        _installHistory();
        uint256 id = cons.request();
        bytes32 h = keccak256("block 1001");
        history.set(1_001, h);
        vm.roll(1_001 + 8_000); // about 2.2 hours on Ink, nobody pinned
        uint256 expected = entropy.computeWord(links[N - 1], h, id, address(cons), block.chainid, address(entropy));
        entropy.reveal(id, links[N - 1]);
        assertTrue(cons.delivered(id));
        assertEq(cons.words(id), expected);
    }

    function test_pin_recentBlocksUseBlockhashNotHistory() public {
        _installHistory();
        uint256 id = cons.request();
        history.set(1_001, keccak256("history disagrees"));
        vm.roll(1_010);
        entropy.pin(id);
        (,, bytes32 pinned,) = entropy.getRequest(id);
        assertEq(pinned, blockhash(1_001), "the opcode answer wins while it exists");
    }

    function test_pin_beyondTheHistoryWindowIsFinal() public {
        _installHistory();
        uint256 id = cons.request();
        history.set(1_001, keccak256("block 1001"));
        vm.roll(1_001 + 8_192);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.BlockhashUnavailable.selector, id));
        entropy.pin(id);
        vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.BlockhashUnavailable.selector, id));
        entropy.reveal(id, links[N - 1]);
    }

    function test_pin_lastBlockOfTheHistoryWindow() public {
        _installHistory();
        uint256 id = cons.request();
        bytes32 h = keccak256("block 1001");
        history.set(1_001, h);
        vm.roll(1_001 + 8_191);
        entropy.pin(id);
        (,, bytes32 pinned,) = entropy.getRequest(id);
        assertEq(pinned, h);
    }

    function test_pin_ignoresBadHistoryAnswers() public {
        _installHistory();
        uint256 id = cons.request();
        history.set(1_001, keccak256("block 1001"));
        vm.roll(1_001 + 1_000);
        for (uint256 m = 1; m <= 3; ++m) {
            history.setMode(m);
            vm.expectRevert(abi.encodeWithSelector(InkSpinEntropy.BlockhashUnavailable.selector, id));
            entropy.pin(id);
        }
        history.setMode(0);
        entropy.pin(id);
    }
}
