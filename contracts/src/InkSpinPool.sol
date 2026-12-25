// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {InkSpinRandom} from "./InkSpinRandom.sol";

interface IERC20Min {
    function balanceOf(address) external view returns (uint256);
    function transfer(address, uint256) external returns (bool);
    function transferFrom(address, address, uint256) external returns (bool);
}

/// @title InkSpinPool
/// @notice A restockable prize pool. Pay ETH, spin 1 to 5 times in one transaction, and each pull
///         pays one prize from a published table with fixed odds.
///
///         Odds:      prize `i` has probability `weight_i / totalWeight` on every pull. They are fixed
///                    for a table version; a new version can only be published with no spin in flight.
///         Solvency:  a spin is accepted only if, for every prize token, the pool holds enough to pay
///                    the largest prize in that token for every pull in flight plus the new ones.
///         Payment:   the ETH stays in escrow until the spin settles (then it is revenue) or is
///                    refunded. Settlement is permissionless and deterministic from the random word.
///         Refunds:   if the randomness is not revealed in its window, anyone can trigger the refund;
///                    the player gets the full price back plus the randomness bond penalty.
///         Restock:   send prize tokens to the pool at any time (or call `fund`). Restocking needs no
///                    redeployment. The owner can only withdraw tokens above what in-flight pulls need.
///
/// @dev Unaudited.
contract InkSpinPool is EIP712, ReentrancyGuard {
    struct Prize {
        address token;
        uint96 weight;
        uint8 rarity; // 0 common, 1 rare, 2 epic, 3 legendary (presentational, published)
        uint256 amount;
    }

    enum SpinStatus {
        None,
        Pending,
        Settled,
        Refunded
    }

    struct Spin {
        address player;
        uint32 version;
        uint8 count;
        SpinStatus status;
        uint64 requestBlock;
        uint256 requestId;
        uint256 paid;
    }

    bytes32 public constant SPIN_AUTHORIZATION_TYPEHASH =
        keccak256("SpinAuthorization(address player,uint256 nonce,uint64 expiry)");
    uint256 public constant MAX_PRIZES = 24;
    uint8 public constant MAX_SPINS_PER_TX = 5;

    InkSpinRandom public immutable random;

    address public owner;
    address public pendingOwner;
    /// @notice Signs short-lived spin permissions (the site's country check). Changed by the owner.
    address public eligibilitySigner;
    bool public paused;

    uint32 public version;
    uint256 public price;
    uint256 public totalWeight;
    bytes32 public configHash;

    uint256 public spinCount;
    uint256 public outstandingPulls;
    uint256 public escrowed;
    uint256 public revenue;
    uint256 public totalRefundable;
    uint256 public totalPulls;

    mapping(uint32 version => Prize[]) private _prizes;
    mapping(uint32 version => address[]) private _tokens;
    mapping(uint32 version => mapping(address token => uint256)) private _worstCase;
    mapping(uint256 spinId => Spin) private _spins;
    mapping(address player => uint256[]) private _spinsOf;
    mapping(address player => mapping(uint256 nonce => bool)) public nonceUsed;
    mapping(address player => uint256) public refundable;
    /// @notice Prizes whose transfer failed at settlement, claimable by the player.
    mapping(address player => mapping(address token => uint256)) public owed;
    mapping(address token => uint256) public totalOwed;

    event OwnershipTransferStarted(address indexed owner, address indexed pendingOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event EligibilitySignerSet(address indexed signer);
    event Paused(bool paused);
    event TablePublished(uint32 indexed version, uint256 price, uint256 totalWeight, bytes32 configHash, Prize[] prizes);
    event Funded(address indexed token, address indexed from, uint256 amount);
    event SpinRequested(
        uint256 indexed spinId, address indexed player, uint32 version, uint8 count, uint256 paid, uint256 requestId
    );
    event Pulled(
        uint256 indexed spinId,
        address indexed player,
        uint8 pull,
        uint256 prizeIndex,
        address indexed token,
        uint256 amount,
        uint8 rarity,
        bool delivered
    );
    event SpinSettled(uint256 indexed spinId, address indexed player, uint256 word);
    event SpinRefunded(uint256 indexed spinId, address indexed player, uint256 amount);
    event RefundWithdrawn(address indexed player, uint256 amount);
    event OwedClaimed(address indexed player, address indexed token, uint256 amount);
    event RevenueWithdrawn(address indexed to, uint256 amount);
    event TokensWithdrawn(address indexed token, address indexed to, uint256 amount);

    error ZeroAddress();
    error NotOwner(address caller);
    error NotPendingOwner(address caller);
    error IsPaused();
    error NoTable();
    error SpinsInFlight(uint256 pulls);
    error BadTable();
    error BadCount(uint8 count);
    error WrongVersion(uint32 expected, uint32 actual);
    error WrongPayment(uint256 expected, uint256 sent);
    error AuthorizationExpired(uint64 expiry);
    error NonceAlreadyUsed(address player, uint256 nonce);
    error InvalidSignature();
    error InsufficientStock(address token, uint256 required, uint256 available);
    error UnknownSpin(uint256 spinId);
    error NotPending(uint256 spinId);
    error RandomnessNotReady(uint256 spinId);
    error NotRefundable(uint256 spinId);
    error NothingToWithdraw();
    error ExceedsRevenue(uint256 amount, uint256 revenue);
    error ExceedsFree(address token, uint256 amount, uint256 free);
    error EthTransferFailed();
    error TransferFailed(address token);
    error UnexpectedEth();

    constructor(InkSpinRandom random_, address owner_, address eligibilitySigner_) EIP712("InkSpinPool", "1") {
        if (address(random_) == address(0) || owner_ == address(0) || eligibilitySigner_ == address(0)) {
            revert ZeroAddress();
        }
        random = random_;
        owner = owner_;
        eligibilitySigner = eligibilitySigner_;
        emit OwnershipTransferred(address(0), owner_);
        emit EligibilitySignerSet(eligibilitySigner_);
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner(msg.sender);
        _;
    }

    /// @notice Only the randomness contract sends ETH here (missed-reveal penalties for players).
    receive() external payable {
        if (msg.sender != address(random)) revert UnexpectedEth();
    }

    // ------------------------------------------------------------------ owner

    function transferOwnership(address newOwner) external onlyOwner {
        pendingOwner = newOwner;
        emit OwnershipTransferStarted(owner, newOwner);
    }

    function acceptOwnership() external {
        if (msg.sender != pendingOwner) revert NotPendingOwner(msg.sender);
        emit OwnershipTransferred(owner, msg.sender);
        owner = msg.sender;
        pendingOwner = address(0);
    }

    function setEligibilitySigner(address signer) external onlyOwner {
        if (signer == address(0)) revert ZeroAddress();
        eligibilitySigner = signer;
        emit EligibilitySignerSet(signer);
    }

    function setPaused(bool paused_) external onlyOwner {
        paused = paused_;
        emit Paused(paused_);
    }

    /// @notice Publish a new prize table and price. Only with no spin in flight, so every pending
    ///         spin settles against the odds and price it was accepted at.
    function publish(Prize[] calldata table, uint256 price_) external onlyOwner {
        if (outstandingPulls != 0) revert SpinsInFlight(outstandingPulls);
        uint256 n = table.length;
        if (n == 0 || n > MAX_PRIZES || price_ == 0) revert BadTable();
        uint32 v = version + 1;
        uint256 total;
        for (uint256 i; i < n; ++i) {
            Prize calldata p = table[i];
            if (p.token == address(0) || p.token.code.length == 0 || p.weight == 0 || p.amount == 0 || p.rarity > 3) {
                revert BadTable();
            }
            total += p.weight;
            _prizes[v].push(p);
            uint256 worst = _worstCase[v][p.token];
            if (worst == 0) _tokens[v].push(p.token);
            if (p.amount > worst) _worstCase[v][p.token] = p.amount;
        }
        version = v;
        price = price_;
        totalWeight = total;
        configHash = keccak256(abi.encode(block.chainid, address(this), address(random), v, price_, table));
        emit TablePublished(v, price_, total, configHash, table);
    }

    /// @notice Recognised revenue (ETH from settled spins) to `to`.
    function withdrawRevenue(address payable to, uint256 amount) external onlyOwner nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        if (amount > revenue) revert ExceedsRevenue(amount, revenue);
        revenue -= amount;
        _sendEth(to, amount);
        emit RevenueWithdrawn(to, amount);
    }

    /// @notice Prize tokens above what in-flight pulls and failed deliveries need.
    function withdrawTokens(address token, address to, uint256 amount) external onlyOwner nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        uint256 free = freeStock(token);
        if (amount > free) revert ExceedsFree(token, amount, free);
        _pushOrRevert(token, to, amount);
        emit TokensWithdrawn(token, to, amount);
    }

    // ------------------------------------------------------------------ anyone

    /// @notice Convenience restock: pull `amount` of `token` from the caller (needs approval).
    ///         Sending tokens straight to the pool works too.
    function fund(address token, uint256 amount) external nonReentrant {
        uint256 before = IERC20Min(token).balanceOf(address(this));
        (bool ok, bytes memory ret) =
            token.call(abi.encodeCall(IERC20Min.transferFrom, (msg.sender, address(this), amount)));
        if (!ok || (ret.length != 0 && !abi.decode(ret, (bool)))) revert TransferFailed(token);
        emit Funded(token, msg.sender, IERC20Min(token).balanceOf(address(this)) - before);
    }

    // ------------------------------------------------------------------ spins

    function authorizationDigest(address player, uint256 nonce, uint64 expiry) public view returns (bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(SPIN_AUTHORIZATION_TYPEHASH, player, nonce, expiry)));
    }

    function domainSeparator() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    /// @notice Spin `count` times (1-5) in one transaction. `msg.value` must be `price * count`.
    function spin(uint8 count, uint32 expectedVersion, uint256 nonce, uint64 expiry, bytes calldata signature)
        external
        payable
        nonReentrant
        returns (uint256 spinId)
    {
        if (paused) revert IsPaused();
        uint32 v = version;
        if (v == 0) revert NoTable();
        if (count == 0 || count > MAX_SPINS_PER_TX) revert BadCount(count);
        if (expectedVersion != v) revert WrongVersion(expectedVersion, v);
        uint256 due = price * count;
        if (msg.value != due) revert WrongPayment(due, msg.value);
        _checkAuthorization(nonce, expiry, signature);
        uint256 pulls = outstandingPulls + count;
        _checkStock(v, pulls);

        nonceUsed[msg.sender][nonce] = true;
        outstandingPulls = pulls;
        escrowed += msg.value;
        spinId = ++spinCount;
        uint256 requestId = random.requestRandomness();
        _spins[spinId] = Spin({
            player: msg.sender,
            version: v,
            count: count,
            status: SpinStatus.Pending,
            requestBlock: uint64(block.number),
            requestId: requestId,
            paid: msg.value
        });
        _spinsOf[msg.sender].push(spinId);
        emit SpinRequested(spinId, msg.sender, v, count, msg.value, requestId);
    }

    /// @notice Pay out a spin once its random word is revealed. Permissionless and deterministic.
    function settle(uint256 spinId) external nonReentrant {
        Spin storage s = _spins[spinId];
        if (s.player == address(0)) revert UnknownSpin(spinId);
        if (s.status != SpinStatus.Pending) revert NotPending(spinId);
        if (random.stateOf(s.requestId) != InkSpinRandom.State.Fulfilled) revert RandomnessNotReady(spinId);
        uint256 word = random.wordOf(s.requestId);

        s.status = SpinStatus.Settled;
        outstandingPulls -= s.count;
        escrowed -= s.paid;
        revenue += s.paid;
        totalPulls += s.count;

        Prize[] storage table = _prizes[s.version];
        for (uint8 i; i < s.count; ++i) {
            uint256 idx = pickPrize(s.version, word, i);
            Prize storage p = table[idx];
            bool delivered = _tryPush(p.token, s.player, p.amount);
            if (!delivered) {
                owed[s.player][p.token] += p.amount;
                totalOwed[p.token] += p.amount;
            }
            emit Pulled(spinId, s.player, i, idx, p.token, p.amount, p.rarity, delivered);
        }
        emit SpinSettled(spinId, s.player, word);
    }

    /// @notice Refund a spin whose randomness was missed. Permissionless once the reveal window has
    ///         closed. The player gets the full price plus the bond penalty, to withdraw.
    function refund(uint256 spinId) external nonReentrant {
        Spin storage s = _spins[spinId];
        if (s.player == address(0)) revert UnknownSpin(spinId);
        if (s.status != SpinStatus.Pending) revert NotPending(spinId);
        InkSpinRandom.State st = random.stateOf(s.requestId);
        if (st == InkSpinRandom.State.Pending) {
            if (block.number <= random.deadlineOf(s.requestId)) revert NotRefundable(spinId);
            random.reportMissed(s.requestId);
        } else if (st != InkSpinRandom.State.Failed) {
            revert NotRefundable(spinId);
        }

        s.status = SpinStatus.Refunded;
        outstandingPulls -= s.count;
        escrowed -= s.paid;
        uint256 amount = s.paid + random.penaltyCreditedFor(s.requestId);
        refundable[s.player] += amount;
        totalRefundable += amount;
        emit SpinRefunded(spinId, s.player, amount);
    }

    function withdrawRefund() external nonReentrant {
        uint256 amount = refundable[msg.sender];
        if (amount == 0) revert NothingToWithdraw();
        refundable[msg.sender] = 0;
        totalRefundable -= amount;
        _sendEth(payable(msg.sender), amount);
        emit RefundWithdrawn(msg.sender, amount);
    }

    /// @notice Claim a prize whose transfer failed at settlement.
    function claimOwed(address token) external nonReentrant {
        uint256 amount = owed[msg.sender][token];
        if (amount == 0) revert NothingToWithdraw();
        owed[msg.sender][token] = 0;
        totalOwed[token] -= amount;
        _pushOrRevert(token, msg.sender, amount);
        emit OwedClaimed(msg.sender, token, amount);
    }

    // ------------------------------------------------------------------ reads

    /// @notice Prize index for pull `pull` of a spin with random `word`. Public so anyone can
    ///         reproduce an outcome from the revealed word.
    function pickPrize(uint32 version_, uint256 word, uint8 pull) public view returns (uint256) {
        Prize[] storage table = _prizes[version_];
        uint256 total;
        for (uint256 i; i < table.length; ++i) total += table[i].weight;
        uint256 r = uint256(keccak256(abi.encode(word, pull))) % total;
        uint256 acc;
        for (uint256 i; i < table.length; ++i) {
            acc += table[i].weight;
            if (r < acc) return i;
        }
        return table.length - 1; // unreachable
    }

    function prizes(uint32 version_) external view returns (Prize[] memory) {
        return _prizes[version_];
    }

    function currentPrizes() external view returns (Prize[] memory) {
        return _prizes[version];
    }

    function tokensOf(uint32 version_) external view returns (address[] memory) {
        return _tokens[version_];
    }

    function worstCase(uint32 version_, address token) external view returns (uint256) {
        return _worstCase[version_][token];
    }

    /// @notice Tokens held for prizes, net of failed deliveries owed to players.
    function stockOf(address token) external view returns (uint256) {
        return _held(token);
    }

    /// @notice Tokens the owner may withdraw now.
    function freeStock(address token) public view returns (uint256) {
        uint256 have = _held(token);
        uint256 locked = _worstCase[version][token] * outstandingPulls;
        return have > locked ? have - locked : 0;
    }

    /// @notice Most pulls the current stock can accept right now (for the site).
    function pullsAvailable() external view returns (uint256 n) {
        uint32 v = version;
        address[] storage toks = _tokens[v];
        if (toks.length == 0) return 0;
        n = type(uint256).max;
        for (uint256 i; i < toks.length; ++i) {
            uint256 k = _held(toks[i]) / _worstCase[v][toks[i]];
            if (k < n) n = k;
        }
        n = n > outstandingPulls ? n - outstandingPulls : 0;
    }

    function spinOf(uint256 spinId) external view returns (Spin memory) {
        return _spins[spinId];
    }

    function spinsOf(address player) external view returns (uint256[] memory) {
        return _spinsOf[player];
    }

    // ------------------------------------------------------------------ internals

    function _checkAuthorization(uint256 nonce, uint64 expiry, bytes calldata signature) private view {
        if (block.timestamp > expiry) revert AuthorizationExpired(expiry);
        if (nonceUsed[msg.sender][nonce]) revert NonceAlreadyUsed(msg.sender, nonce);
        (address recovered, ECDSA.RecoverError err,) =
            ECDSA.tryRecover(authorizationDigest(msg.sender, nonce, expiry), signature);
        if (err != ECDSA.RecoverError.NoError || recovered != eligibilitySigner) revert InvalidSignature();
    }

    /// @dev Every prize token must cover its largest prize for `pulls` pulls.
    function _checkStock(uint32 v, uint256 pulls) private view {
        address[] storage toks = _tokens[v];
        for (uint256 i; i < toks.length; ++i) {
            address t = toks[i];
            uint256 required = _worstCase[v][t] * pulls;
            uint256 have = _held(t);
            if (have < required) revert InsufficientStock(t, required, have);
        }
    }

    function _held(address token) private view returns (uint256) {
        uint256 bal = IERC20Min(token).balanceOf(address(this));
        uint256 o = totalOwed[token];
        return bal > o ? bal - o : 0;
    }

    function _tryPush(address token, address to, uint256 amount) private returns (bool) {
        (bool ok, bytes memory ret) = token.call(abi.encodeCall(IERC20Min.transfer, (to, amount)));
        return ok && (ret.length == 0 || (ret.length == 32 && abi.decode(ret, (bool))));
    }

    function _pushOrRevert(address token, address to, uint256 amount) private {
        if (!_tryPush(token, to, amount)) revert TransferFailed(token);
    }

    function _sendEth(address payable to, uint256 amount) private {
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert EthTransferFailed();
    }
}
