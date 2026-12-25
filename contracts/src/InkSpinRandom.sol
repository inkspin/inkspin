// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title InkSpinRandom
/// @notice Commit-reveal randomness for one InkSpinPool, built so that a missed reveal can never
///         freeze the pool.
///
///         How a word is made
///         ------------------
///         1. The committer (the site's server key) publishes commitments in advance:
///            `commitments[i] = keccak256(abi.encode(seed_i))`. Each request takes the next unused
///            index, so every seed was fixed before its request existed.
///         2. A request records its block `B`. The hash of block `B + 1`, which does not exist when
///            the request is mined, is the other input.
///         3. `word = keccak256(abi.encode(seed_i, blockhash(B + 1), requestId, consumer, chainId,
///            address(this)))`. The `blockhash` opcode reaches back 256 blocks; past that the hash is
///            read from the EIP-2935 history contract (8191 blocks), which Ink runs.
///
///         Liveness (the lesson of edition 3)
///         ----------------------------------
///         Requests are independent: each has its own commitment, so a missing reveal blocks only
///         that request. Once `deadlineOf(id)` has passed without a reveal, anyone may call
///         `reportMissed(id)`. The request becomes Failed, the pool refunds the player in full, and a
///         penalty is paid from the operator's bond to the pool for that player.
///
///         Trust model
///         -----------
///         Unaudited. Not a VRF. The operator cannot choose an outcome (the seed was committed, the
///         block hash did not exist), but once the block hash exists the operator can compute the
///         outcome and could WITHHOLD the reveal. Withholding never changes a result; it turns the
///         spin into a refund plus a bond penalty, and is counted publicly in `missedReveals`.
///         The block producer (Ink's sequencer) influences block hashes; a sequencer that also knew
///         the seeds could bias results.
contract InkSpinRandom is ReentrancyGuard {
    enum State {
        None,
        Pending,
        Fulfilled,
        Failed
    }

    struct Request {
        address consumer;
        uint64 requestBlock;
        uint32 index;
        State state;
        bytes32 anchorHash;
        uint256 word;
    }

    /// @notice EIP-2935 system contract: hash of any of the last 8191 blocks.
    address public constant HISTORY = 0x0000F90827F1C53a10cb7A02335B175320002935;
    uint256 public constant HISTORY_WINDOW = 8191;
    /// @notice Longest allowed reveal window: inside the history window with a margin.
    uint64 public constant MAX_REVEAL_WINDOW = 8000;

    /// @notice Binds the consumer once, sets the committer, withdraws idle bond.
    address public immutable admin;
    /// @notice Blocks after `B + 1` during which a request may be revealed.
    uint64 public immutable revealWindow;
    /// @notice Wei paid from the bond to the pool, for the player, per missed reveal.
    uint256 public immutable missPenalty;

    /// @notice May append commitments (the site's server key). Changed by the admin.
    address public committer;
    /// @notice The only address allowed to request (the pool). Zero until bound.
    address public consumer;
    /// @notice ETH held to pay missed-reveal penalties.
    uint256 public bond;
    uint256 public missedReveals;
    uint256 public pendingCount;
    uint256 public nextRequestId = 1;
    /// @notice Index of the next unused commitment.
    uint256 public nextIndex;

    bytes32[] private _commitments;
    mapping(uint256 requestId => Request) private _requests;
    mapping(uint256 requestId => uint256) public penaltyCreditedFor;

    event ConsumerBound(address indexed consumer);
    event CommitterSet(address indexed committer);
    event CommitmentsAppended(uint256 fromIndex, uint256 count);
    event BondDeposited(address indexed from, uint256 amount, uint256 bondAfter);
    event BondWithdrawn(address indexed to, uint256 amount, uint256 bondAfter);
    event Requested(uint256 indexed requestId, address indexed consumer, uint64 requestBlock, uint32 index);
    event Revealed(uint256 indexed requestId, uint32 index, bytes32 seed, bytes32 anchorHash, uint256 word);
    event Missed(uint256 indexed requestId, uint32 index, uint256 penalty);

    error ZeroAddress();
    error NotAdmin(address caller);
    error NotCommitter(address caller);
    error NotConsumer(address caller);
    error ConsumerAlreadyBound(address consumer);
    error NotAContract(address account);
    error BadWindow(uint64 window);
    error NoCommitmentsLeft();
    error EmptyCommitment(uint256 index);
    error UnknownRequest(uint256 requestId);
    error NotPending(uint256 requestId, State state);
    error InvalidSeed(uint256 requestId);
    error AnchorNotMined(uint256 requestId);
    error AnchorUnavailable(uint256 requestId);
    error RevealWindowClosed(uint256 requestId, uint256 deadline);
    error RevealWindowOpen(uint256 requestId, uint256 deadline);
    error BondInUse(uint256 pending);
    error ExceedsBond(uint256 amount, uint256 bond);
    error EthTransferFailed();

    constructor(address admin_, address committer_, uint64 revealWindow_, uint256 missPenalty_) {
        if (admin_ == address(0) || committer_ == address(0)) revert ZeroAddress();
        if (revealWindow_ < 10 || revealWindow_ > MAX_REVEAL_WINDOW) revert BadWindow(revealWindow_);
        admin = admin_;
        committer = committer_;
        revealWindow = revealWindow_;
        missPenalty = missPenalty_;
        emit CommitterSet(committer_);
    }

    modifier onlyAdmin() {
        if (msg.sender != admin) revert NotAdmin(msg.sender);
        _;
    }

    // ------------------------------------------------------------------ setup

    function bindConsumer(address pool) external onlyAdmin {
        if (consumer != address(0)) revert ConsumerAlreadyBound(consumer);
        if (pool == address(0)) revert ZeroAddress();
        if (pool.code.length == 0) revert NotAContract(pool);
        consumer = pool;
        emit ConsumerBound(pool);
    }

    function setCommitter(address committer_) external onlyAdmin {
        if (committer_ == address(0)) revert ZeroAddress();
        committer = committer_;
        emit CommitterSet(committer_);
    }

    /// @notice Publish future commitments. Append-only: a published commitment can never change.
    function appendCommitments(bytes32[] calldata hashes) external {
        if (msg.sender != committer && msg.sender != admin) revert NotCommitter(msg.sender);
        uint256 from = _commitments.length;
        for (uint256 i; i < hashes.length; ++i) {
            if (hashes[i] == bytes32(0)) revert EmptyCommitment(from + i);
            _commitments.push(hashes[i]);
        }
        emit CommitmentsAppended(from, hashes.length);
    }

    /// @notice Anyone may add to the bond.
    function depositBond() external payable {
        bond += msg.value;
        emit BondDeposited(msg.sender, msg.value, bond);
    }

    /// @notice The admin may take bond back only while no request is pending, so the bond always
    ///         stands behind every spin in flight.
    function withdrawBond(address payable to, uint256 amount) external onlyAdmin nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        if (pendingCount != 0) revert BondInUse(pendingCount);
        if (amount > bond) revert ExceedsBond(amount, bond);
        bond -= amount;
        _send(to, amount);
        emit BondWithdrawn(to, amount, bond);
    }

    // ------------------------------------------------------------------ requests

    /// @notice One word for the consumer. Free. Never calls back.
    function requestRandomness() external returns (uint256 requestId) {
        if (msg.sender != consumer) revert NotConsumer(msg.sender);
        uint256 index = nextIndex;
        if (index >= _commitments.length) revert NoCommitmentsLeft();
        nextIndex = index + 1;
        requestId = nextRequestId++;
        _requests[requestId] = Request({
            consumer: msg.sender,
            requestBlock: uint64(block.number),
            index: uint32(index),
            state: State.Pending,
            anchorHash: bytes32(0),
            word: 0
        });
        ++pendingCount;
        emit Requested(requestId, msg.sender, uint64(block.number), uint32(index));
    }

    /// @notice Reveal the seed for `requestId`. Permissionless; only the committer knows seeds.
    function reveal(uint256 requestId, bytes32 seed) external nonReentrant {
        Request storage r = _requests[requestId];
        if (r.consumer == address(0)) revert UnknownRequest(requestId);
        if (r.state != State.Pending) revert NotPending(requestId, r.state);
        uint256 deadline = _deadline(r);
        if (block.number > deadline) revert RevealWindowClosed(requestId, deadline);
        if (keccak256(abi.encode(seed)) != _commitments[r.index]) revert InvalidSeed(requestId);

        uint256 target = uint256(r.requestBlock) + 1;
        if (block.number <= target) revert AnchorNotMined(requestId);
        bytes32 anchor = blockhash(target);
        if (anchor == bytes32(0)) anchor = _historicalHash(target);
        if (anchor == bytes32(0)) revert AnchorUnavailable(requestId);

        uint256 word = computeWord(seed, anchor, requestId, r.consumer, block.chainid, address(this));
        r.state = State.Fulfilled;
        r.anchorHash = anchor;
        r.word = word;
        --pendingCount;
        emit Revealed(requestId, r.index, seed, anchor, word);
    }

    /// @notice Mark an unrevealed request as missed once its window has closed, and pay the
    ///         penalty from the bond to the consumer. Permissionless: a stuck spin must be
    ///         resolvable without the operator.
    function reportMissed(uint256 requestId) external nonReentrant {
        Request storage r = _requests[requestId];
        if (r.consumer == address(0)) revert UnknownRequest(requestId);
        if (r.state != State.Pending) revert NotPending(requestId, r.state);
        uint256 deadline = _deadline(r);
        if (block.number <= deadline) revert RevealWindowOpen(requestId, deadline);

        r.state = State.Failed;
        --pendingCount;
        ++missedReveals;
        uint256 penalty = missPenalty > bond ? bond : missPenalty;
        if (penalty != 0) {
            bond -= penalty;
            penaltyCreditedFor[requestId] = penalty;
            _send(payable(r.consumer), penalty);
        }
        emit Missed(requestId, r.index, penalty);
    }

    // ------------------------------------------------------------------ reads

    function computeWord(
        bytes32 seed,
        bytes32 anchorHash,
        uint256 requestId,
        address consumer_,
        uint256 chainId,
        address provider
    ) public pure returns (uint256) {
        return uint256(keccak256(abi.encode(seed, anchorHash, requestId, consumer_, chainId, provider)));
    }

    function getRequest(uint256 requestId) external view returns (Request memory) {
        return _requests[requestId];
    }

    function stateOf(uint256 requestId) external view returns (State) {
        return _requests[requestId].state;
    }

    function wordOf(uint256 requestId) external view returns (uint256) {
        Request storage r = _requests[requestId];
        if (r.state != State.Fulfilled) revert NotPending(requestId, r.state);
        return r.word;
    }

    /// @notice Last block in which `requestId` can be revealed.
    function deadlineOf(uint256 requestId) external view returns (uint256) {
        Request storage r = _requests[requestId];
        if (r.consumer == address(0)) revert UnknownRequest(requestId);
        return _deadline(r);
    }

    function commitmentAt(uint256 index) external view returns (bytes32) {
        return _commitments[index];
    }

    function commitmentCount() external view returns (uint256) {
        return _commitments.length;
    }

    function commitmentsLeft() external view returns (uint256) {
        return _commitments.length - nextIndex;
    }

    /// @notice Blocks back a block hash can be read here (256, or 8191 with EIP-2935).
    function pinWindow() external view returns (uint256) {
        return HISTORY.code.length == 0 ? 256 : HISTORY_WINDOW;
    }

    function PROVIDER_KIND() external pure returns (string memory) {
        return "inkspin-random-v2";
    }

    // ------------------------------------------------------------------ internals

    function _deadline(Request storage r) private view returns (uint256) {
        return uint256(r.requestBlock) + 1 + revealWindow;
    }

    function _historicalHash(uint256 target) private view returns (bytes32) {
        if (HISTORY.code.length == 0 || block.number - target > HISTORY_WINDOW) return bytes32(0);
        (bool ok, bytes memory ret) = HISTORY.staticcall(abi.encode(target));
        if (!ok || ret.length != 32) return bytes32(0);
        return abi.decode(ret, (bytes32));
    }

    function _send(address payable to, uint256 amount) private {
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert EthTransferFailed();
    }
}
