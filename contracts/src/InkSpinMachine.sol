// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {IRandomnessAdapter, IRandomnessConsumer} from "./interfaces/IRandomnessAdapter.sol";
import {SelectionLib} from "./SelectionLib.sol";

/// @title InkSpinMachine
/// @notice One non-upgradeable, sponsor-funded capsule machine per edition. The contract holds the
///         prefunded ERC-20 reward inventory (the "vault") and the draw state machine.
///
///         A finite bag of capsules is drawn WITHOUT replacement. Every remaining capsule is equally
///         likely. An edition is either FREE (`entryPrice == 0`: players pay nothing and grant no
///         allowance) or PAID (each draw pulls exactly `entryPrice` of `entryToken` from the player).
///
///         Paid entries: the fee of the in-flight draw is ESCROWED and becomes withdrawable revenue
///         only when that draw is finalized. Escrow and un-withdrawn revenue are part of the
///         protected balance of `entryToken`, which may also be a prize token.
///         There is deliberately NO refund or cancel function: a draw that could be aborted after
///         its request would be a selective-abort / reroll path. If a request is never fulfilled its
///         fee stays escrowed (not withdrawable by any role); making that player whole is an
///         off-chain incident-policy matter that must be decided before any public edition.
///
///         Lifecycle:  Draft --fund()/open()--> Open --close()--> Closed
///
///         Draw flow:  requestDraw (player, signed eligibility)  ->  fulfillRandomness (provider only)
///                     ->  finalize (anyone)  ->  claim (anyone; pays only the bound player)
///
///         There is exactly ONE in-flight request per machine, so every accepted player gets exactly
///         the odds of the inventory revision they accepted.
///
/// @dev    Unaudited. No role can edit prize definitions, choose an outcome, redirect or sweep a
///         claim, or withdraw below the protected liability of any token.
contract InkSpinMachine is EIP712, ReentrancyGuard, IRandomnessConsumer {
    using SafeERC20 for IERC20;

    // ------------------------------------------------------------------------------------------
    // Types
    // ------------------------------------------------------------------------------------------

    enum State {
        Draft,
        Open,
        Closed
    }

    enum DrawStatus {
        None,
        Requested,
        WordDelivered,
        Settled,
        Claimed
    }

    enum Role {
        Configurator,
        Pauser,
        Treasurer
    }

    /// @notice One prize slot. The order of the slot array is part of the committed configuration.
    struct Slot {
        address token;
        uint256 amountPerCapsule;
        uint32 initialCount;
    }

    /// @notice Constructor parameters other than the slot list.
    struct Config {
        bytes32 editionId;
        address provider;
        address eligibilitySigner;
        uint32 perWalletLimit;
        uint64 closesAt;
        uint64 requestTimeout;
        address configurator;
        address pauser;
        address treasurer;
        address entryToken; // address(0) in free mode
        uint256 entryPrice; // 0 = free mode
    }

    /// @notice Scalar inputs of the configuration hash (see `computeConfigHash`).
    struct ConfigHashInput {
        uint256 chainId;
        address machine;
        bytes32 editionId;
        address provider;
        address eligibilitySigner;
        uint32 perWalletLimit;
        uint64 closesAt;
        uint64 requestTimeout;
        address entryToken;
        uint256 entryPrice;
    }

    /// @notice Full record of one draw. Fields after `deadline` are zero until settlement.
    struct Draw {
        address player;
        uint256 requestId;
        DrawStatus status;
        uint64 revisionAtRequest;
        uint32 totalBefore;
        uint32 slotCountBefore;
        uint8 slot;
        uint32 index;
        uint32 serial;
        uint256 word;
        uint64 deadline;
        address token;
        uint256 amount;
    }

    // ------------------------------------------------------------------------------------------
    // Constants and immutables
    // ------------------------------------------------------------------------------------------

    uint256 public constant MAX_SLOTS = 32;
    uint256 public constant MAX_TOTAL_CAPSULES = 10_000;
    uint64 public constant MIN_REQUEST_TIMEOUT = 1 minutes;
    uint64 public constant MAX_REQUEST_TIMEOUT = 30 days;

    bytes32 public constant DRAW_AUTHORIZATION_TYPEHASH =
        keccak256("DrawAuthorization(address player,bytes32 editionId,uint256 nonce,uint64 expiry)");

    bytes32 public immutable editionId;
    bytes32 public immutable configHash;
    address public immutable provider;
    address public immutable eligibilitySigner;
    uint32 public immutable perWalletLimit;
    uint64 public immutable closesAt;
    uint64 public immutable requestTimeout;
    /// @notice Token players pay with (address(0) when the edition is free).
    address public immutable entryToken;
    /// @notice Exact price per draw in `entryToken` base units (0 = free).
    uint256 public immutable entryPrice;

    // ------------------------------------------------------------------------------------------
    // Storage
    // ------------------------------------------------------------------------------------------

    Slot[] private _slots; // written once in the constructor; no setter exists
    uint32[] private _remaining; // remaining capsule count per slot
    mapping(address token => uint256 slotPlusOne) private _slotOf;

    State public state;
    bool public paused;
    bool public halted;
    /// @notice Draw whose stall caused the halt (0 when not halted).
    uint256 public haltedDrawId;

    uint64 public inventoryRevision;
    uint32 public totalRemaining;
    uint32 public settledCount;

    /// @notice Id of the single in-flight draw, or 0 when the machine is free. Draw ids start at 1.
    uint256 public pendingDrawId;
    uint256 public drawCount;

    /// @notice ETH reserved for provider fees. Entirely separate from ERC-20 reward reserves.
    uint256 public feeBalance;

    mapping(uint256 drawId => Draw) private _draws;
    mapping(address player => uint256[]) private _drawsOf;
    mapping(address player => uint32) public drawsUsed;
    mapping(address player => mapping(uint256 nonce => bool)) public nonceUsed;

    /// @notice Settled-but-unclaimed amount per token. Protected forever, in every state.
    mapping(address token => uint256) public unclaimed;
    mapping(uint256 slot => bool) public inventoryReleased;

    /// @notice Entry fees of draws that are requested but not yet finalized. Never withdrawable.
    uint256 public escrowedEntries;
    /// @notice Entry fees of finalized draws not yet withdrawn by the treasurer.
    uint256 public revenueAvailable;
    /// @notice Cumulative entry fees ever received.
    uint256 public totalEntriesPaid;

    mapping(Role => address) private _roleHolder;
    mapping(Role => address) private _pendingRoleHolder;

    // ------------------------------------------------------------------------------------------
    // Events (sufficient to replay the whole edition from logs)
    // ------------------------------------------------------------------------------------------

    event Configured(
        bytes32 indexed editionId,
        bytes32 indexed configHash,
        uint256 chainId,
        address provider,
        address eligibilitySigner,
        uint32 perWalletLimit,
        uint64 closesAt,
        uint64 requestTimeout,
        Slot[] slots,
        address entryToken,
        uint256 entryPrice
    );
    event EntryPaid(uint256 indexed drawId, address indexed player, address indexed token, uint256 amount);
    event RevenueRecognized(uint256 indexed drawId, uint256 amount, uint256 revenueAvailableAfter);
    event RevenueWithdrawn(address indexed to, uint256 amount, uint256 revenueAvailableAfter);
    event Funded(address indexed token, address indexed from, uint256 amount, uint256 balanceAfter);
    event FeesFunded(address indexed from, uint256 amount, uint256 feeBalanceAfter);
    event FeesWithdrawn(address indexed to, uint256 amount, uint256 feeBalanceAfter);
    event Opened(uint64 revision, uint32 totalRemaining, uint64 openedAt);
    event DrawRequested(
        uint256 indexed drawId,
        address indexed player,
        uint256 indexed requestId,
        uint64 revision,
        uint32 totalRemaining,
        uint64 deadline
    );
    event AuthorizationConsumed(address indexed player, uint256 nonce, uint256 indexed drawId);
    event ProviderFeePaid(uint256 indexed drawId, uint256 fee, uint256 feeBalanceAfter);
    event RandomnessDelivered(uint256 indexed drawId, uint256 indexed requestId, uint256 word);
    event DrawSettled(
        uint256 indexed drawId,
        address indexed player,
        uint8 slot,
        uint32 index,
        uint32 totalBefore,
        uint32 slotCountBefore,
        address indexed token,
        uint256 amount,
        uint64 newRevision,
        uint32 serial
    );
    event Claimed(
        uint256 indexed drawId, address indexed player, address indexed token, uint256 amount, address caller
    );
    event Paused(address indexed by);
    event Unpaused(address indexed by);
    event Stalled(uint256 indexed drawId, uint256 indexed requestId, uint64 deadline, address flaggedBy);
    event Halted(uint256 indexed drawId);
    event HaltCleared(uint256 indexed drawId);
    event Closed(uint64 closedAt, uint32 undistributed, uint64 finalRevision);
    event SurplusWithdrawn(address indexed token, address indexed to, uint256 amount);
    event InventoryReleased(
        uint8 indexed slot, address indexed token, address indexed to, uint32 count, uint256 amount
    );
    event RoleTransferStarted(Role indexed role, address indexed currentHolder, address indexed pendingHolder);
    event RoleTransferred(Role indexed role, address indexed previousHolder, address indexed newHolder);

    // ------------------------------------------------------------------------------------------
    // Errors
    // ------------------------------------------------------------------------------------------

    error ZeroAddress();
    error NotAContract(address account);
    error InvalidSlotCount();
    error InvalidSlot(uint256 slot);
    error DuplicateToken(address token);
    error TooManyCapsules();
    error InvalidPerWalletLimit();
    error InvalidClosesAt();
    error InvalidRequestTimeout();
    error Unauthorized(Role role, address caller);
    error NotPendingRoleHolder(Role role, address caller);
    error WrongState(State expected, State actual);
    error UnknownToken(address token);
    error ZeroAmount();
    error FundingDeltaMismatch(address token, uint256 expected, uint256 received);
    error Underfunded(address token, uint256 required, uint256 balance);
    error EditionEnded();
    error MachinePaused();
    error MachineHalted();
    error NotPaused();
    error AlreadyPaused();
    error SoldOut();
    error StaleRevision(uint64 expected, uint64 current);
    error DrawInProgress(uint256 pendingDrawId);
    error WalletLimitReached(address player);
    error AuthorizationExpired(uint64 expiry);
    error NonceAlreadyUsed(address player, uint256 nonce);
    error InvalidSignature();
    error TokenDeficient(address token, uint256 required, uint256 balance);
    error InsufficientFeeBudget(uint256 required, uint256 available);
    error NotProvider(address caller);
    error SynchronousCallback();
    error UnknownRequest(uint256 requestId);
    error InvalidDrawStatus(uint256 drawId, DrawStatus status);
    error NotPendingDraw(uint256 drawId);
    error DeadlineNotReached(uint64 deadline);
    error AlreadyHalted();
    error CloseConditionsNotMet();
    error ExceedsSurplus(address token, uint256 requested, uint256 available);
    error ProtectedBalanceViolated(address token);
    error NothingToRelease(address token);
    error EthTransferFailed();
    error DirectEthNotAccepted();
    error InvalidEntryConfig();
    error EntryDeltaMismatch(address token, uint256 expected, uint256 received);
    error ExceedsRevenue(uint256 requested, uint256 available);

    // ------------------------------------------------------------------------------------------
    // Modifiers
    // ------------------------------------------------------------------------------------------

    modifier onlyRole(Role role) {
        if (msg.sender != _roleHolder[role]) revert Unauthorized(role, msg.sender);
        _;
    }

    // ------------------------------------------------------------------------------------------
    // Construction (= configuration). Everything set here is final.
    // ------------------------------------------------------------------------------------------

    constructor(Config memory cfg, Slot[] memory slots_) EIP712("InkSpinMachine", "1") {
        if (cfg.provider == address(0) || cfg.eligibilitySigner == address(0)) revert ZeroAddress();
        if (cfg.configurator == address(0) || cfg.pauser == address(0) || cfg.treasurer == address(0)) {
            revert ZeroAddress();
        }
        if (cfg.provider.code.length == 0) revert NotAContract(cfg.provider);
        if (cfg.perWalletLimit == 0) revert InvalidPerWalletLimit();
        if (cfg.closesAt <= block.timestamp) revert InvalidClosesAt();
        if (cfg.requestTimeout < MIN_REQUEST_TIMEOUT || cfg.requestTimeout > MAX_REQUEST_TIMEOUT) {
            revert InvalidRequestTimeout();
        }
        uint256 n = slots_.length;
        if (n == 0 || n > MAX_SLOTS) revert InvalidSlotCount();

        uint256 total;
        for (uint256 i = 0; i < n; ++i) {
            Slot memory s = slots_[i];
            if (s.token == address(0) || s.amountPerCapsule == 0 || s.initialCount == 0) revert InvalidSlot(i);
            if (s.token.code.length == 0) revert NotAContract(s.token);
            if (_slotOf[s.token] != 0) revert DuplicateToken(s.token);
            _slotOf[s.token] = i + 1;
            _slots.push(s);
            _remaining.push(s.initialCount);
            total += s.initialCount;
        }
        if (total > MAX_TOTAL_CAPSULES) revert TooManyCapsules();
        totalRemaining = uint32(total);

        editionId = cfg.editionId;
        provider = cfg.provider;
        eligibilitySigner = cfg.eligibilitySigner;
        perWalletLimit = cfg.perWalletLimit;
        closesAt = cfg.closesAt;
        requestTimeout = cfg.requestTimeout;

        if (cfg.entryPrice == 0) {
            if (cfg.entryToken != address(0)) revert InvalidEntryConfig();
        } else {
            if (cfg.entryToken == address(0)) revert InvalidEntryConfig();
            if (cfg.entryToken.code.length == 0) revert NotAContract(cfg.entryToken);
        }
        entryToken = cfg.entryToken;
        entryPrice = cfg.entryPrice;

        bytes32 hash_ = computeConfigHash(
            ConfigHashInput({
                chainId: block.chainid,
                machine: address(this),
                editionId: cfg.editionId,
                provider: cfg.provider,
                eligibilitySigner: cfg.eligibilitySigner,
                perWalletLimit: cfg.perWalletLimit,
                closesAt: cfg.closesAt,
                requestTimeout: cfg.requestTimeout,
                entryToken: cfg.entryToken,
                entryPrice: cfg.entryPrice
            }),
            slots_
        );
        configHash = hash_;

        _setRole(Role.Configurator, cfg.configurator);
        _setRole(Role.Pauser, cfg.pauser);
        _setRole(Role.Treasurer, cfg.treasurer);

        emit Configured(
            cfg.editionId,
            hash_,
            block.chainid,
            cfg.provider,
            cfg.eligibilitySigner,
            cfg.perWalletLimit,
            cfg.closesAt,
            cfg.requestTimeout,
            slots_,
            cfg.entryToken,
            cfg.entryPrice
        );
    }

    /// @notice Plain ETH transfers are rejected; use `fundFees()`.
    receive() external payable {
        revert DirectEthNotAccepted();
    }

    // ------------------------------------------------------------------------------------------
    // Pure helpers shared with the off-chain verifier
    // ------------------------------------------------------------------------------------------

    /// @notice Recompute the committed configuration hash.
    /// @dev `keccak256(abi.encode(chainId, machine, editionId, provider, eligibilitySigner,
    ///      perWalletLimit, closesAt, requestTimeout, slots, entryToken, entryPrice))` -- a FLAT
    ///      eleven-value encoding with `slots` in the NINTH position (the
    ///      struct argument is only a calling convenience and is not encoded as a tuple) where `slots`
    ///      is the dynamic array of `(address token, uint256 amountPerCapsule, uint32 initialCount)`
    ///      tuples in slot order.
    function computeConfigHash(ConfigHashInput memory h, Slot[] memory slots_) public pure returns (bytes32) {
        return keccak256(
            abi.encode(
                h.chainId,
                h.machine,
                h.editionId,
                h.provider,
                h.eligibilitySigner,
                h.perWalletLimit,
                h.closesAt,
                h.requestTimeout,
                slots_,
                h.entryToken,
                h.entryPrice
            )
        );
    }

    /// @notice Canonical unbiased conversion of a 256-bit random word into an index in `[0, n)`.
    /// @dev See {SelectionLib.toIndex}: rejection sampling with `threshold = 2^256 mod n`; a word
    ///      below the threshold is replaced by `keccak256(abi.encode(word))` and re-tested; the result
    ///      is `word % n`. Deterministic in `(word, n)`. Reverts with `EmptyRange` when `n == 0`.
    function toIndex(uint256 word, uint256 n) public pure returns (uint256) {
        return SelectionLib.toIndex(word, n);
    }

    /// @notice Walk cumulative remaining counts in slot order and return the first slot whose
    ///         cumulative count is strictly greater than `index`.
    /// @dev Reverts with `IndexOutOfRange` if `index >= sum(counts)`.
    function selectSlot(uint32[] memory counts, uint256 index) public pure returns (uint256) {
        return SelectionLib.selectSlot(counts, index);
    }

    // ------------------------------------------------------------------------------------------
    // Roles: two-step handover, suitable for moving each role to a multisig
    // ------------------------------------------------------------------------------------------

    function configurator() external view returns (address) {
        return _roleHolder[Role.Configurator];
    }

    function pauser() external view returns (address) {
        return _roleHolder[Role.Pauser];
    }

    function treasurer() external view returns (address) {
        return _roleHolder[Role.Treasurer];
    }

    function roleHolder(Role role) external view returns (address) {
        return _roleHolder[role];
    }

    function pendingRoleHolder(Role role) external view returns (address) {
        return _pendingRoleHolder[role];
    }

    /// @notice Step 1: the current holder nominates a successor (address(0) cancels a nomination).
    function transferRole(Role role, address newHolder) external onlyRole(role) {
        _pendingRoleHolder[role] = newHolder;
        emit RoleTransferStarted(role, msg.sender, newHolder);
    }

    /// @notice Step 2: the nominated successor accepts.
    function acceptRole(Role role) external {
        if (msg.sender != _pendingRoleHolder[role] || msg.sender == address(0)) {
            revert NotPendingRoleHolder(role, msg.sender);
        }
        _setRole(role, msg.sender);
    }

    function _setRole(Role role, address holder) private {
        address previous = _roleHolder[role];
        _roleHolder[role] = holder;
        delete _pendingRoleHolder[role];
        emit RoleTransferred(role, previous, holder);
    }

    // ------------------------------------------------------------------------------------------
    // Funding and activation
    // ------------------------------------------------------------------------------------------

    /// @notice Deposit `amount` of a slot token from the caller. Anyone may fund with their own
    ///         tokens. The received balance delta must equal `amount` exactly, which rejects
    ///         fee-on-transfer and rebasing-on-transfer tokens.
    function fund(address token, uint256 amount) external nonReentrant {
        if (_slotOf[token] == 0) revert UnknownToken(token);
        if (amount == 0) revert ZeroAmount();
        uint256 beforeBal = IERC20(token).balanceOf(address(this));
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        uint256 afterBal = IERC20(token).balanceOf(address(this));
        uint256 received = afterBal > beforeBal ? afterBal - beforeBal : 0;
        if (received != amount) revert FundingDeltaMismatch(token, amount, received);
        emit Funded(token, msg.sender, amount, afterBal);
    }

    /// @notice Add ETH to the provider-fee budget. Never mixed with ERC-20 reserves.
    function fundFees() external payable {
        if (msg.value == 0) revert ZeroAmount();
        feeBalance += msg.value;
        emit FeesFunded(msg.sender, msg.value, feeBalance);
    }

    /// @notice Treasurer may withdraw unused provider-fee ETH. This only affects the ability to
    ///         start NEW draws; it can never touch ERC-20 rewards.
    function withdrawFees(address payable to, uint256 amount) external onlyRole(Role.Treasurer) nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        if (amount > feeBalance) revert InsufficientFeeBudget(amount, feeBalance);
        feeBalance -= amount;
        emit FeesWithdrawn(to, amount, feeBalance);
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert EthTransferFailed();
    }

    /// @notice Activate the edition. Requires every slot to be fully prefunded.
    function open() external onlyRole(Role.Configurator) {
        if (state != State.Draft) revert WrongState(State.Draft, state);
        if (block.timestamp >= closesAt) revert EditionEnded();
        uint256 n = _slots.length;
        for (uint256 i = 0; i < n; ++i) {
            Slot storage s = _slots[i];
            uint256 required = uint256(s.initialCount) * s.amountPerCapsule;
            uint256 bal = IERC20(s.token).balanceOf(address(this));
            if (bal < required) revert Underfunded(s.token, required, bal);
        }
        state = State.Open;
        emit Opened(inventoryRevision, totalRemaining, uint64(block.timestamp));
    }

    // ------------------------------------------------------------------------------------------
    // Emergency pause: stops NEW draws only
    // ------------------------------------------------------------------------------------------

    function pause() external onlyRole(Role.Pauser) {
        if (paused) revert AlreadyPaused();
        paused = true;
        emit Paused(msg.sender);
    }

    function unpause() external onlyRole(Role.Pauser) {
        if (!paused) revert NotPaused();
        paused = false;
        emit Unpaused(msg.sender);
    }

    // ------------------------------------------------------------------------------------------
    // Draw request
    // ------------------------------------------------------------------------------------------

    /// @notice EIP-712 digest the eligibility signer must sign for `player`.
    /// @dev Bound to player, edition, nonce, expiry and (via the domain) chain id and this contract.
    ///      It contains no prize, slot or outcome input.
    function authorizationDigest(address player, uint256 nonce, uint64 expiry) public view returns (bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(DRAW_AUTHORIZATION_TYPEHASH, player, editionId, nonce, expiry)));
    }

    function domainSeparator() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    /// @notice Request one draw for `msg.sender` against inventory revision `expectedRevision`.
    /// @dev The authorization nonce is consumed only if this call succeeds.
    function requestDraw(uint64 expectedRevision, uint256 nonce, uint64 expiry, bytes calldata signature)
        external
        nonReentrant
        returns (uint256 drawId)
    {
        if (state != State.Open) revert WrongState(State.Open, state);
        if (paused) revert MachinePaused();
        if (halted) revert MachineHalted();
        if (block.timestamp >= closesAt) revert EditionEnded();
        if (pendingDrawId != 0) revert DrawInProgress(pendingDrawId);
        if (totalRemaining == 0) revert SoldOut();
        if (expectedRevision != inventoryRevision) revert StaleRevision(expectedRevision, inventoryRevision);

        address player = msg.sender;
        if (drawsUsed[player] >= perWalletLimit) revert WalletLimitReached(player);
        if (block.timestamp > expiry) revert AuthorizationExpired(expiry);
        if (nonceUsed[player][nonce]) revert NonceAlreadyUsed(player, nonce);
        _checkSignature(player, nonce, expiry, signature);
        _requireSolvent();

        uint256 fee_ = IRandomnessAdapter(provider).fee();
        if (fee_ > feeBalance) revert InsufficientFeeBudget(fee_, feeBalance);

        // Effects
        feeBalance -= fee_;
        nonceUsed[player][nonce] = true;
        drawsUsed[player] += 1;
        drawId = ++drawCount;
        pendingDrawId = drawId;
        uint64 deadline = uint64(block.timestamp) + requestTimeout;
        Draw storage d = _draws[drawId];
        d.player = player;
        d.status = DrawStatus.Requested;
        d.revisionAtRequest = inventoryRevision;
        d.totalBefore = totalRemaining;
        d.deadline = deadline;
        _drawsOf[player].push(drawId);

        // Paid entry: pull exactly `entryPrice` from the player. The fee is escrowed for this draw.
        // Any failure reverts the whole request, so the authorization nonce is not consumed.
        if (entryPrice != 0) _collectEntry(drawId, player);

        // Interaction: the provider is immutable and must be asynchronous. A synchronous callback is
        // rejected by `fulfillRandomness` because the reentrancy guard is held here.
        uint256 requestId = IRandomnessAdapter(provider).requestRandomness{value: fee_}();
        d.requestId = requestId;

        emit AuthorizationConsumed(player, nonce, drawId);
        emit ProviderFeePaid(drawId, fee_, feeBalance);
        emit DrawRequested(drawId, player, requestId, d.revisionAtRequest, d.totalBefore, deadline);
    }

    function _collectEntry(uint256 drawId, address player) private {
        uint256 price = entryPrice;
        IERC20 token = IERC20(entryToken);
        escrowedEntries += price;
        totalEntriesPaid += price;
        uint256 beforeBal = token.balanceOf(address(this));
        token.safeTransferFrom(player, address(this), price);
        uint256 afterBal = token.balanceOf(address(this));
        uint256 received = afterBal > beforeBal ? afterBal - beforeBal : 0;
        if (received != price) revert EntryDeltaMismatch(address(token), price, received);
        emit EntryPaid(drawId, player, address(token), price);
    }

    function _checkSignature(address player, uint256 nonce, uint64 expiry, bytes calldata signature) private view {
        (address recovered, ECDSA.RecoverError err,) =
            ECDSA.tryRecover(authorizationDigest(player, nonce, expiry), signature);
        if (err != ECDSA.RecoverError.NoError || recovered != eligibilitySigner) revert InvalidSignature();
    }

    // ------------------------------------------------------------------------------------------
    // Randomness callback: minimal work, no ERC-20 transfer, works while paused/halted
    // ------------------------------------------------------------------------------------------

    /// @notice Provider callback. Accepted only from the immutable provider, only for the exact
    ///         pending request, and only once. A zero word is a valid word.
    function fulfillRandomness(uint256 requestId, uint256 word) external override {
        if (msg.sender != provider) revert NotProvider(msg.sender);
        if (_reentrancyGuardEntered()) revert SynchronousCallback();
        uint256 drawId = pendingDrawId;
        if (drawId == 0) revert UnknownRequest(requestId);
        Draw storage d = _draws[drawId];
        if (d.requestId != requestId) revert UnknownRequest(requestId);
        if (d.status != DrawStatus.Requested) revert InvalidDrawStatus(drawId, d.status);
        d.word = word;
        d.status = DrawStatus.WordDelivered;
        emit RandomnessDelivered(drawId, requestId, word);
    }

    // ------------------------------------------------------------------------------------------
    // Finalization: permissionless and deterministic
    // ------------------------------------------------------------------------------------------

    /// @notice Convert the stored word into a slot, settle the draw and release the machine.
    /// @dev No external calls. Works while paused, halted or past `closesAt`.
    function finalize(uint256 drawId) external {
        Draw storage d = _draws[drawId];
        if (d.status != DrawStatus.WordDelivered) revert InvalidDrawStatus(drawId, d.status);
        // Only the pending draw can be in WordDelivered, so inventory is unchanged since the request.

        uint32 total = totalRemaining;
        uint256 index = SelectionLib.toIndex(d.word, total);
        uint256 slot = SelectionLib.selectSlot(_remaining, index);
        uint32 countBefore = _remaining[slot];
        Slot storage s = _slots[slot];

        _remaining[slot] = countBefore - 1;
        totalRemaining = total - 1;
        ++inventoryRevision;
        uint32 serial = ++settledCount;
        unclaimed[s.token] += s.amountPerCapsule;

        d.status = DrawStatus.Settled;
        d.slotCountBefore = countBefore;
        d.slot = uint8(slot);
        d.index = uint32(index);
        d.serial = serial;
        d.token = s.token;
        d.amount = s.amountPerCapsule;

        pendingDrawId = 0;
        if (halted && haltedDrawId == drawId) {
            halted = false;
            haltedDrawId = 0;
            emit HaltCleared(drawId);
        }

        _emitSettled(drawId);

        // The draw is resolved: its entry fee leaves escrow and becomes withdrawable revenue.
        uint256 price = entryPrice;
        if (price != 0) {
            escrowedEntries -= price;
            uint256 available = revenueAvailable + price;
            revenueAvailable = available;
            emit RevenueRecognized(drawId, price, available);
        }
    }

    function _emitSettled(uint256 drawId) private {
        Draw storage d = _draws[drawId];
        emit DrawSettled(
            drawId,
            d.player,
            d.slot,
            d.index,
            d.totalBefore,
            d.slotCountBefore,
            d.token,
            d.amount,
            inventoryRevision,
            d.serial
        );
    }

    // ------------------------------------------------------------------------------------------
    // Failure recovery: never a reroll
    // ------------------------------------------------------------------------------------------

    /// @notice Anyone may flag the pending request as stalled after its deadline. This halts NEW
    ///         draws and surfaces an incident. The same request can still be fulfilled later; no
    ///         replacement word is ever requested.
    function flagStalled(uint256 drawId) external {
        if (drawId == 0 || drawId != pendingDrawId) revert NotPendingDraw(drawId);
        Draw storage d = _draws[drawId];
        if (d.status != DrawStatus.Requested) revert InvalidDrawStatus(drawId, d.status);
        if (block.timestamp <= d.deadline) revert DeadlineNotReached(d.deadline);
        if (halted) revert AlreadyHalted();
        halted = true;
        haltedDrawId = drawId;
        emit Stalled(drawId, d.requestId, d.deadline, msg.sender);
        emit Halted(drawId);
    }

    // ------------------------------------------------------------------------------------------
    // Claims: permissionless, pays only the bound player
    // ------------------------------------------------------------------------------------------

    /// @notice Pay a settled draw to its player. Works in every state. If the token transfer fails
    ///         the whole call reverts and the claim stays available for retry.
    function claim(uint256 drawId) external nonReentrant {
        Draw storage d = _draws[drawId];
        if (d.status != DrawStatus.Settled) revert InvalidDrawStatus(drawId, d.status);
        address token = d.token;
        uint256 amount = d.amount;
        address player = d.player;

        d.status = DrawStatus.Claimed;
        unclaimed[token] -= amount;

        IERC20(token).safeTransfer(player, amount);
        emit Claimed(drawId, player, token, amount, msg.sender);
    }

    // ------------------------------------------------------------------------------------------
    // Closing and treasury
    // ------------------------------------------------------------------------------------------

    /// @notice Permissionless close once the disclosed end has passed (or the bag is empty) and no
    ///         request is unresolved.
    function close() external {
        if (state != State.Open) revert WrongState(State.Open, state);
        if (pendingDrawId != 0) revert DrawInProgress(pendingDrawId);
        if (block.timestamp < closesAt && totalRemaining != 0) revert CloseConditionsNotMet();
        state = State.Closed;
        emit Closed(uint64(block.timestamp), totalRemaining, inventoryRevision);
    }

    /// @notice Amount of `token` that no role can withdraw.
    /// @dev Draft/Open: `remaining[slot] * amountPerCapsule + unclaimed`. Closed: `unclaimed`.
    ///      For `entryToken`, in every state, plus `escrowedEntries + revenueAvailable`.
    ///      A pending request is already covered because its capsule is still in `remaining`.
    function protectedAmount(address token) public view returns (uint256) {
        uint256 p = unclaimed[token];
        if (token == entryToken && token != address(0)) p += escrowedEntries + revenueAvailable;
        if (state != State.Closed) {
            uint256 slotPlusOne = _slotOf[token];
            if (slotPlusOne != 0) {
                p += uint256(_remaining[slotPlusOne - 1]) * _slots[slotPlusOne - 1].amountPerCapsule;
            }
        }
        return p;
    }

    /// @notice Withdraw recognised entry revenue (fees of finalized draws). Works in every state.
    /// @dev Escrowed fees of an unresolved draw can never be withdrawn. There is no refund path by
    ///      design (see the contract-level note); a stalled draw's fee stays escrowed.
    function withdrawRevenue(address to, uint256 amount) external onlyRole(Role.Treasurer) nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        uint256 available = revenueAvailable;
        if (amount > available) revert ExceedsRevenue(amount, available);
        available -= amount;
        revenueAvailable = available;
        IERC20(entryToken).safeTransfer(to, amount);
        emit RevenueWithdrawn(to, amount, available);
    }

    /// @notice Withdraw balance above the protected amount (any ERC-20, including stray tokens).
    function withdrawSurplus(address token, address to, uint256 amount) external onlyRole(Role.Treasurer) nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        _withdrawAboveProtected(token, to, amount);
        emit SurplusWithdrawn(token, to, amount);
    }

    /// @notice After close, release the undistributed capsules of one slot token.
    function releaseInventory(address token, address to) external onlyRole(Role.Treasurer) nonReentrant {
        if (state != State.Closed) revert WrongState(State.Closed, state);
        if (to == address(0)) revert ZeroAddress();
        uint256 slotPlusOne = _slotOf[token];
        if (slotPlusOne == 0) revert UnknownToken(token);
        uint256 slot = slotPlusOne - 1;
        uint32 count = _remaining[slot];
        if (count == 0 || inventoryReleased[slot]) revert NothingToRelease(token);
        uint256 amount = uint256(count) * _slots[slot].amountPerCapsule;
        inventoryReleased[slot] = true;
        _withdrawAboveProtected(token, to, amount);
        emit InventoryReleased(uint8(slot), token, to, count, amount);
    }

    function _withdrawAboveProtected(address token, address to, uint256 amount) private {
        uint256 prot = protectedAmount(token);
        uint256 bal = IERC20(token).balanceOf(address(this));
        uint256 available = bal > prot ? bal - prot : 0;
        if (amount > available) revert ExceedsSurplus(token, amount, available);
        IERC20(token).safeTransfer(to, amount);
        if (IERC20(token).balanceOf(address(this)) < prot) revert ProtectedBalanceViolated(token);
    }

    // ------------------------------------------------------------------------------------------
    // Solvency
    // ------------------------------------------------------------------------------------------

    /// @notice Current balance and protected amount of `token`.
    function solvency(address token) public view returns (uint256 balance, uint256 protectedAmount_) {
        balance = IERC20(token).balanceOf(address(this));
        protectedAmount_ = protectedAmount(token);
    }

    /// @notice Slot tokens whose balance is below their protected amount.
    function deficientTokens() external view returns (address[] memory tokens) {
        uint256 n = _slots.length;
        address[] memory tmp = new address[](n);
        uint256 k = 0;
        for (uint256 i = 0; i < n; ++i) {
            address token = _slots[i].token;
            (uint256 bal, uint256 prot) = solvency(token);
            if (bal < prot) tmp[k++] = token;
        }
        tokens = new address[](k);
        for (uint256 i = 0; i < k; ++i) {
            tokens[i] = tmp[i];
        }
    }

    function isSolvent() external view returns (bool) {
        uint256 n = _slots.length;
        for (uint256 i = 0; i < n; ++i) {
            (uint256 bal, uint256 prot) = solvency(_slots[i].token);
            if (bal < prot) return false;
        }
        return true;
    }

    function _requireSolvent() private view {
        uint256 n = _slots.length;
        for (uint256 i = 0; i < n; ++i) {
            address token = _slots[i].token;
            (uint256 bal, uint256 prot) = solvency(token);
            if (bal < prot) revert TokenDeficient(token, prot, bal);
        }
    }

    // ------------------------------------------------------------------------------------------
    // Views
    // ------------------------------------------------------------------------------------------

    function getSlots() external view returns (Slot[] memory) {
        return _slots;
    }

    function slotCount() external view returns (uint256) {
        return _slots.length;
    }

    function slotOf(address token) external view returns (bool exists, uint256 slot) {
        uint256 slotPlusOne = _slotOf[token];
        if (slotPlusOne == 0) return (false, 0);
        return (true, slotPlusOne - 1);
    }

    function remainingCounts() external view returns (uint32[] memory) {
        return _remaining;
    }

    function getDraw(uint256 drawId) external view returns (Draw memory) {
        return _draws[drawId];
    }

    function drawsOf(address player) external view returns (uint256[] memory) {
        return _drawsOf[player];
    }
}
