// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IRandomnessAdapter, IRandomnessConsumer} from "./interfaces/IRandomnessAdapter.sol";

/// @title InkSpinEntropy
/// @notice In-house commit-reveal randomness provider for one InkSpinMachine.
///
///         How a word is made
///         ------------------
///         1. Before deployment the operator picks a secret seed and computes a hash chain
///            `H^N(seed)` with `H(x) = keccak256(abi.encode(x))`. Only the head `H^N(seed)` is
///            published (constructor). Request `k` (1-based) must later be answered with
///            `H^(N-k)(seed)`, which is checked against the previously revealed link.
///            So every secret was fixed before the first request existed.
///         2. A request records its block number `B`. The block hash of `B + 1` (a block that does
///            not exist yet when the request is mined) is "pinned" by anyone once it is available.
///         3. `word = keccak256(abi.encode(secret, blockhash(B + 1), requestId, consumer, chainId,
///            address(this)))`.
///
///         TRUST MODEL -- read this before relying on it
///         ---------------------------------------------
///         This is NOT a verifiable random function and NOT an independent oracle. It is unaudited.
///         * The operator (holder of the seed) CANNOT choose or change an outcome on its own: its
///           contribution was committed before the request, and the other input is a block hash
///           that did not exist when the request was accepted.
///         * The operator CAN WITHHOLD a reveal. Once the block hash is pinned the operator can
///           compute the word (and therefore the prize) before revealing, and may simply never
///           reveal. Reveals are strictly ordered, so withholding one request blocks every later
///           request too: the machine stalls, halts new draws, cannot close, and a paid entry fee
///           stays escrowed. The operator cannot get a different outcome for that draw by waiting.
///         * The BLOCK PRODUCER influences the block hash. On Ink (an OP-stack L2) blocks are built
///           by a single sequencer. A sequencer that also knows the seed (or colludes with the
///           operator) could grind block contents to bias a result. A sequencer without the seed
///           cannot predict the word.
///         * There is NO player-supplied seed, because `IRandomnessAdapter.requestRandomness()`
///           takes no arguments. Players contribute no entropy.
///         * Anyone who learns the seed can predict every future word once its block hash exists.
///           The seed must be generated and stored like a production secret, and each chain must be
///           used for one machine only.
///
///         LIVENESS
///         --------
///         `blockhash` only reaches back 256 blocks (about 4 minutes on Ink). Where the chain runs
///         the EIP-2935 block-hash history contract (Ink does), `pin` falls back to it, which
///         serves the last 8191 blocks (about 2.3 hours on Ink); `pinWindow()` reports which
///         window applies. If a request is neither pinned nor revealed within that window, its
///         hash is gone and that request can NEVER be fulfilled; because reveals are ordered, the
///         provider is then permanently stuck. `pin` is permissionless precisely so that any player, keeper or bystander can
///         secure the hash in time; after a pin the reveal may come arbitrarily late.
///         There is deliberately NO fallback that works without the block hash (for example
///         "use the secret alone" or "use a later block"): with such a fallback the operator could
///         let the window lapse on purpose and would then know, or get to choose among, outcomes
///         before deciding whether to proceed.
contract InkSpinEntropy is IRandomnessAdapter, ReentrancyGuard {
    /// @notice EIP-2935 system contract: returns the hash of any of the last 8191 blocks. Its
    ///         address is fixed by the EIP and cannot hold other code.
    address public constant HISTORY = 0x0000F90827F1C53a10cb7A02335B175320002935;
    /// @notice Blocks the history contract serves (EIP-2935 HISTORY_SERVE_WINDOW).
    uint256 public constant HISTORY_WINDOW = 8191;
    struct Request {
        address consumer;
        uint64 blockNumber;
        bytes32 pinnedHash;
        bool fulfilled;
    }

    /// @notice May bind the consumer once and withdraw collected fees. No other power.
    address public immutable admin;
    /// @notice Number of links in the committed chain = maximum number of requests.
    uint64 public immutable chainLength;
    /// @notice Exact wei required per request.
    uint256 public immutable fee;

    /// @notice Latest revealed link (initially the chain head). The next secret must hash to it.
    bytes32 public commitment;
    /// @notice The only address allowed to request (the machine). Zero until bound.
    address public consumer;
    /// @notice Number of requests fulfilled so far. The next reveal is for `revealedCount + 1`.
    uint256 public revealedCount;
    /// @notice Id the next request will receive. Ids start at 1.
    uint256 public nextRequestId = 1;

    mapping(uint256 requestId => Request) private _requests;

    event Committed(bytes32 indexed head, uint64 length);
    event ConsumerBound(address indexed consumer);
    event Requested(uint256 indexed requestId, address indexed consumer, uint64 blockNumber);
    event Pinned(uint256 indexed requestId, bytes32 blockHash);
    event Revealed(uint256 indexed requestId, bytes32 secret, bytes32 blockHash, uint256 word);
    event FeesWithdrawn(address indexed to, uint256 amount);

    error ZeroAddress();
    error InvalidChain();
    error NotAdmin(address caller);
    error NotConsumer(address caller);
    error ConsumerAlreadyBound(address consumer);
    error NotAContract(address account);
    error WrongFee(uint256 expected, uint256 sent);
    error ChainExhausted();
    error UnknownRequest(uint256 requestId);
    error OutOfOrder(uint256 expectedRequestId, uint256 requestId);
    error InvalidSecret();
    error BlockhashUnavailable(uint256 requestId);
    error EthTransferFailed();

    /// @param chainHead  `H^chainLength_(seed)` with `H(x) = keccak256(abi.encode(x))`.
    /// @param chainLength_ Number of requests this chain can serve (> 0).
    /// @param fee_       Exact wei per request (may be 0).
    /// @param admin_     Binds the consumer once and withdraws fees.
    constructor(bytes32 chainHead, uint64 chainLength_, uint256 fee_, address admin_) {
        if (admin_ == address(0)) revert ZeroAddress();
        if (chainLength_ == 0 || chainHead == bytes32(0)) revert InvalidChain();
        commitment = chainHead;
        chainLength = chainLength_;
        fee = fee_;
        admin = admin_;
        emit Committed(chainHead, chainLength_);
    }

    /// @notice Always false: this is not the test mock. It is still an operator-run provider;
    ///         see the trust model above.
    function IS_MOCK() external pure returns (bool) {
        return false;
    }

    function PROVIDER_KIND() external pure returns (string memory) {
        return "inkspin-commit-reveal-v1";
    }

    /// @notice One-time binding of the machine. Only the bound consumer can request, which
    ///         prevents strangers from burning chain links or receiving hostile callbacks.
    function bindConsumer(address machine) external {
        if (msg.sender != admin) revert NotAdmin(msg.sender);
        if (consumer != address(0)) revert ConsumerAlreadyBound(consumer);
        if (machine == address(0)) revert ZeroAddress();
        if (machine.code.length == 0) revert NotAContract(machine);
        consumer = machine;
        emit ConsumerBound(machine);
    }

    /// @inheritdoc IRandomnessAdapter
    /// @dev Never calls back in the same transaction.
    function requestRandomness() external payable override returns (uint256 requestId) {
        if (msg.sender != consumer) revert NotConsumer(msg.sender);
        if (msg.value != fee) revert WrongFee(fee, msg.value);
        requestId = nextRequestId;
        if (requestId > chainLength) revert ChainExhausted();
        nextRequestId = requestId + 1;
        _requests[requestId] = Request({
            consumer: msg.sender, blockNumber: uint64(block.number), pinnedHash: bytes32(0), fulfilled: false
        });
        emit Requested(requestId, msg.sender, uint64(block.number));
    }

    /// @notice Store `blockhash(requestBlock + 1)` for `requestId`. Permissionless and idempotent.
    /// @dev Must be called (directly or through `reveal`) while that hash is still available,
    ///      i.e. at most 256 blocks after `requestBlock + 1`. After a successful pin the reveal has
    ///      no deadline at this contract.
    function pin(uint256 requestId) external {
        Request storage req = _requests[requestId];
        if (req.consumer == address(0)) revert UnknownRequest(requestId);
        _pin(requestId, req);
    }

    function _pin(uint256 requestId, Request storage req) private returns (bytes32 hash_) {
        hash_ = req.pinnedHash;
        if (hash_ != bytes32(0)) return hash_;
        uint256 target = uint256(req.blockNumber) + 1;
        if (block.number <= target) revert BlockhashUnavailable(requestId); // block not produced yet
        hash_ = blockhash(target);
        if (hash_ == bytes32(0)) hash_ = _historicalHash(target); // older than 256 blocks
        if (hash_ == bytes32(0)) revert BlockhashUnavailable(requestId); // outside every window
        req.pinnedHash = hash_;
        emit Pinned(requestId, hash_);
    }

    /// @dev The canonical hash of `target` from the EIP-2935 history contract, or zero when it is
    ///      absent, out of its window, or answers with anything but one 32-byte word.
    function _historicalHash(uint256 target) private view returns (bytes32) {
        if (HISTORY.code.length == 0 || block.number - target > HISTORY_WINDOW) return bytes32(0);
        (bool ok, bytes memory ret) = HISTORY.staticcall(abi.encode(target));
        if (!ok || ret.length != 32) return bytes32(0);
        return abi.decode(ret, (bytes32));
    }

    /// @notice How many blocks after `B + 1` a request's block hash can still be pinned here.
    function pinWindow() external view returns (uint256) {
        return HISTORY.code.length == 0 ? 256 : HISTORY_WINDOW;
    }

    /// @notice Reveal the next chain link and deliver the word to the consumer.
    /// @dev Permissionless, but only the seed holder knows a valid `secret`. Strictly in request
    ///      order. If the consumer callback reverts, the whole reveal reverts and can be retried
    ///      with the same secret. There is no path that produces a word without the pinned hash.
    function reveal(uint256 requestId, bytes32 secret) external nonReentrant {
        uint256 expected = revealedCount + 1;
        if (requestId != expected) revert OutOfOrder(expected, requestId);
        Request storage req = _requests[requestId];
        address consumer_ = req.consumer;
        if (consumer_ == address(0)) revert UnknownRequest(requestId); // not requested yet
        if (keccak256(abi.encode(secret)) != commitment) revert InvalidSecret();

        bytes32 blockHash = _pin(requestId, req);
        uint256 word = computeWord(secret, blockHash, requestId, consumer_, block.chainid, address(this));

        commitment = secret;
        req.fulfilled = true;
        revealedCount = expected;
        emit Revealed(requestId, secret, blockHash, word);

        IRandomnessConsumer(consumer_).fulfillRandomness(requestId, word);
    }

    /// @notice The word formula, exposed so that anyone can recompute a result from the
    ///         `Revealed` event.
    function computeWord(
        bytes32 secret,
        bytes32 blockHash,
        uint256 requestId,
        address consumer_,
        uint256 chainId,
        address provider
    ) public pure returns (uint256) {
        return uint256(keccak256(abi.encode(secret, blockHash, requestId, consumer_, chainId, provider)));
    }

    function getRequest(uint256 requestId)
        external
        view
        returns (address consumer_, uint64 blockNumber, bytes32 pinnedHash, bool fulfilled)
    {
        Request storage req = _requests[requestId];
        return (req.consumer, req.blockNumber, req.pinnedHash, req.fulfilled);
    }

    /// @notice Send all collected request fees to `to`. Admin only.
    function withdrawFees(address to) external nonReentrant {
        if (msg.sender != admin) revert NotAdmin(msg.sender);
        if (to == address(0)) revert ZeroAddress();
        uint256 amount = address(this).balance;
        emit FeesWithdrawn(to, amount);
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert EthTransferFailed();
    }
}
