// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Script} from "forge-std/Script.sol";
import {console2} from "forge-std/console2.sol";
import {InkSpinMachine} from "../src/InkSpinMachine.sol";
import {InkSpinEntropy} from "../src/InkSpinEntropy.sol";

interface IMockMarker {
    function IS_MOCK() external pure returns (bool);
}

/// @title Deploy
/// @notice Generic InkSpinMachine deployment from a JSON config file.
///
///         INKSPIN_CONFIG=config/<file>.json forge script script/Deploy.s.sol --rpc-url <url> [--broadcast ...]
///
///         No key is read or embedded here: the broadcaster comes from the forge CLI
///         (--account / --ledger / --private-key supplied by the operator at run time).
///
///         Provider: `"provider"` is either the address of an already deployed IRandomnessAdapter, or
///         the literal string "entropy". With "entropy" the script first deploys InkSpinEntropy from
///         `"entropy": { "chainHead", "chainLength", "fee", "admin" }`, then the machine. The machine
///         cannot draw until the entropy admin calls `bindConsumer(machine)`; the script does that
///         itself only when the broadcaster IS that admin, otherwise it prints the call to make.
///         The chain SEED never appears in the config: only its head (a hash) does.
///
///         Refusals (all revert before any transaction is prepared):
///           * chain id other than 31337 (Anvil), 763373 (Ink Sepolia), 57073 (Ink)
///           * an address provider without code
///           * on Ink mainnet (57073): a provider that reports IS_MOCK() == true
///           * on Ink mainnet (57073): missing INKSPIN_MAINNET_PROVIDER_REVIEWED=true. This applies to
///             the in-house entropy provider as well: it is unaudited, operator-run randomness, and
///             using it with real value must be an explicit, reviewed operator decision.
///
///         The script only DEPLOYS (state Draft). Funding and `open()` are separate, deliberate steps.
contract Deploy is Script {
    uint256 internal constant CHAIN_ANVIL = 31337;
    uint256 internal constant CHAIN_INK_SEPOLIA = 763373;
    uint256 internal constant CHAIN_INK = 57073;

    struct EntropyParams {
        bytes32 chainHead;
        uint64 chainLength;
        uint256 fee;
        address admin;
    }

    error UnsupportedChain(uint256 chainId);
    error ProviderHasNoCode(address provider);
    error MockProviderOnMainnet(address provider);
    error MainnetProviderNotReviewed();

    function run() external returns (InkSpinMachine machine, InkSpinEntropy entropy) {
        string memory json = vm.readFile(vm.envString("INKSPIN_CONFIG"));
        bool reviewed = vm.envOr("INKSPIN_MAINNET_PROVIDER_REVIEWED", false);
        // Every refusal happens before the first broadcast call.
        preflightConfig(block.chainid, json, reviewed);

        vm.startBroadcast();
        (, address broadcaster,) = vm.readCallers();
        bool bound;
        (machine, entropy, bound) = deployAll(json, broadcaster);
        vm.stopBroadcast();

        _report(machine, entropy, bound);
    }

    /// @notice All chain / provider refusals for a config, without deploying anything.
    function preflightConfig(uint256 chainId, string memory json, bool mainnetProviderReviewed) public view {
        if (usesEntropy(json)) {
            preflightChain(chainId, mainnetProviderReviewed);
            parseEntropy(json); // must be well formed
        } else {
            preflight(chainId, vm.parseJsonAddress(json, ".provider"), mainnetProviderReviewed);
        }
    }

    /// @notice Deploy (entropy +) machine with the current msg.sender context. `broadcaster` is the
    ///         account that sends the transactions; binding happens only if it is the entropy admin.
    function deployAll(string memory json, address broadcaster)
        public
        returns (InkSpinMachine machine, InkSpinEntropy entropy, bool bound)
    {
        (InkSpinMachine.Config memory cfg, InkSpinMachine.Slot[] memory slots) = parseConfig(json);
        if (usesEntropy(json)) {
            EntropyParams memory p = parseEntropy(json);
            entropy = new InkSpinEntropy(p.chainHead, p.chainLength, p.fee, p.admin);
            cfg.provider = address(entropy);
            machine = new InkSpinMachine(cfg, slots);
            if (p.admin == broadcaster) {
                entropy.bindConsumer(address(machine));
                bound = true;
            }
        } else {
            machine = new InkSpinMachine(cfg, slots);
        }
    }

    function _report(InkSpinMachine machine, InkSpinEntropy entropy, bool bound) private view {
        console2.log("chainId            ", block.chainid);
        console2.log("InkSpinMachine     ", address(machine));
        console2.log("deployment block   ", block.number);
        console2.log("provider           ", machine.provider());
        console2.log("eligibilitySigner  ", machine.eligibilitySigner());
        console2.log("configurator       ", machine.configurator());
        console2.log("pauser             ", machine.pauser());
        console2.log("treasurer          ", machine.treasurer());
        console2.log("entryToken         ", machine.entryToken());
        console2.log("entryPrice (base)  ", machine.entryPrice());
        console2.log("editionId");
        console2.logBytes32(machine.editionId());
        console2.log("configHash");
        console2.logBytes32(machine.configHash());
        console2.log("machine runtime code hash");
        console2.logBytes32(address(machine).codehash);
        if (address(entropy) != address(0)) {
            console2.log("InkSpinEntropy     ", address(entropy));
            console2.log("entropy admin      ", entropy.admin());
            console2.log("entropy chainLength", entropy.chainLength());
            console2.log("entropy fee (wei)  ", entropy.fee());
            console2.log("entropy chain head");
            console2.logBytes32(entropy.commitment());
            if (bound) {
                console2.log("entropy consumer bound to the machine in this run.");
            } else {
                console2.log("NEXT STEP (unsigned, entropy admin must send it):");
                console2.log("  InkSpinEntropy.bindConsumer(machine)  to:", address(entropy));
                console2.log("  argument machine:", address(machine));
                console2.log("  Until then every requestDraw reverts with NotConsumer.");
            }
        }
        console2.log("state: Draft. Next: fund every slot, fundFees, then configurator calls open().");
    }

    /// @notice Chain allow-list and mainnet attestation (no provider address involved).
    function preflightChain(uint256 chainId, bool mainnetProviderReviewed) public pure {
        if (chainId != CHAIN_ANVIL && chainId != CHAIN_INK_SEPOLIA && chainId != CHAIN_INK) {
            revert UnsupportedChain(chainId);
        }
        if (chainId == CHAIN_INK && !mainnetProviderReviewed) revert MainnetProviderNotReviewed();
    }

    /// @notice Chain and provider checks for an already deployed provider.
    function preflight(uint256 chainId, address provider, bool mainnetProviderReviewed) public view {
        if (chainId != CHAIN_ANVIL && chainId != CHAIN_INK_SEPOLIA && chainId != CHAIN_INK) {
            revert UnsupportedChain(chainId);
        }
        if (provider.code.length == 0) revert ProviderHasNoCode(provider);
        if (chainId == CHAIN_INK) {
            if (isMock(provider)) revert MockProviderOnMainnet(provider);
            if (!mainnetProviderReviewed) revert MainnetProviderNotReviewed();
        }
    }

    function isMock(address provider) public view returns (bool) {
        (bool ok, bytes memory ret) = provider.staticcall(abi.encodeCall(IMockMarker.IS_MOCK, ()));
        return ok && ret.length == 32 && abi.decode(ret, (bool));
    }

    /// @notice True when the config asks for an in-house InkSpinEntropy provider.
    function usesEntropy(string memory json) public pure returns (bool) {
        return keccak256(bytes(vm.parseJsonString(json, ".provider"))) == keccak256("entropy");
    }

    function parseEntropy(string memory json) public pure returns (EntropyParams memory p) {
        p.chainHead = vm.parseJsonBytes32(json, ".entropy.chainHead");
        p.chainLength = uint64(_u(json, ".entropy.chainLength", type(uint64).max));
        p.fee = vm.parseJsonUint(json, ".entropy.fee");
        p.admin = vm.parseJsonAddress(json, ".entropy.admin");
        require(p.chainHead != bytes32(0) && p.chainLength != 0 && p.admin != address(0), "entropy: invalid params");
    }

    /// @notice Parse the JSON config. Amounts are decimal strings in base units (never floats).
    ///         `cfg.provider` is address(0) when the config uses "entropy".
    function parseConfig(string memory json)
        public
        view
        returns (InkSpinMachine.Config memory cfg, InkSpinMachine.Slot[] memory slots)
    {
        cfg.editionId = vm.parseJsonBytes32(json, ".editionId");
        cfg.provider = usesEntropy(json) ? address(0) : vm.parseJsonAddress(json, ".provider");
        cfg.eligibilitySigner = vm.parseJsonAddress(json, ".eligibilitySigner");
        cfg.perWalletLimit = uint32(_u(json, ".perWalletLimit", type(uint32).max));
        cfg.closesAt = uint64(_u(json, ".closesAt", type(uint64).max));
        cfg.requestTimeout = uint64(_u(json, ".requestTimeout", type(uint64).max));
        cfg.configurator = vm.parseJsonAddress(json, ".configurator");
        cfg.pauser = vm.parseJsonAddress(json, ".pauser");
        cfg.treasurer = vm.parseJsonAddress(json, ".treasurer");
        // Paid entries: both keys are REQUIRED so that a free edition is always an explicit choice
        // ("entryToken": zero address, "entryPrice": "0").
        cfg.entryToken = vm.parseJsonAddress(json, ".entryToken");
        cfg.entryPrice = vm.parseJsonUint(json, ".entryPrice");

        uint256 n = 0;
        while (n <= 32 && vm.keyExistsJson(json, string.concat(".slots[", vm.toString(n), "]"))) {
            ++n;
        }
        require(n > 0 && n <= 32, "slots: need 1..32 entries");
        slots = new InkSpinMachine.Slot[](n);
        for (uint256 i = 0; i < n; ++i) {
            string memory base = string.concat(".slots[", vm.toString(i), "]");
            slots[i] = InkSpinMachine.Slot({
                token: vm.parseJsonAddress(json, string.concat(base, ".token")),
                amountPerCapsule: vm.parseJsonUint(json, string.concat(base, ".amountPerCapsule")),
                initialCount: uint32(_u(json, string.concat(base, ".initialCount"), type(uint32).max))
            });
        }
    }

    function _u(string memory json, string memory key, uint256 max) private pure returns (uint256 v) {
        v = vm.parseJsonUint(json, key);
        require(v <= max, string.concat("config value out of range: ", key));
    }
}
