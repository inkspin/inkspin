// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Test} from "forge-std/Test.sol";
import {Deploy} from "../script/Deploy.s.sol";
import {InkSpinMachine} from "../src/InkSpinMachine.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {MockRandomnessProvider} from "../src/mocks/MockRandomnessProvider.sol";
import {InkSpinEntropy} from "../src/InkSpinEntropy.sol";
import {IRandomnessAdapter} from "../src/interfaces/IRandomnessAdapter.sol";

/// @dev Stand-in for a non-mock provider: has code, no IS_MOCK marker.
contract PlainProvider is IRandomnessAdapter {
    function fee() external pure returns (uint256) {
        return 0;
    }

    function requestRandomness() external payable returns (uint256) {
        return 1;
    }
}

/// @dev A provider that explicitly reports IS_MOCK() == false.
contract NotMockProvider is PlainProvider {
    function IS_MOCK() external pure returns (bool) {
        return false;
    }
}

contract DeployScriptTest is Test {
    Deploy internal deployer;
    MockRandomnessProvider internal mock;
    PlainProvider internal plain;

    function setUp() public {
        vm.warp(1_800_000_000);
        deployer = new Deploy();
        mock = new MockRandomnessProvider(address(this), 0);
        plain = new PlainProvider();
    }

    function test_preflight_refusesUnknownChains() public {
        uint256[6] memory bad = [uint256(1), 10, 8453, 11155111, 57072, 763374];
        for (uint256 i = 0; i < bad.length; ++i) {
            vm.expectRevert(abi.encodeWithSelector(Deploy.UnsupportedChain.selector, bad[i]));
            deployer.preflight(bad[i], address(plain), true);
        }
    }

    function test_preflight_refusesMockOnInkMainnet() public {
        assertTrue(mock.IS_MOCK());
        assertTrue(deployer.isMock(address(mock)));
        vm.expectRevert(abi.encodeWithSelector(Deploy.MockProviderOnMainnet.selector, address(mock)));
        deployer.preflight(57073, address(mock), true);
        // The operator attestation cannot override the mock refusal, and vice versa.
        vm.expectRevert(abi.encodeWithSelector(Deploy.MockProviderOnMainnet.selector, address(mock)));
        deployer.preflight(57073, address(mock), false);
    }

    function test_preflight_mainnetNeedsReviewedProvider() public {
        assertFalse(deployer.isMock(address(plain)));
        vm.expectRevert(Deploy.MainnetProviderNotReviewed.selector);
        deployer.preflight(57073, address(plain), false);
        deployer.preflight(57073, address(plain), true);
        deployer.preflight(57073, address(new NotMockProvider()), true);
    }

    function test_preflight_allowsMockOnLocalAndTestnet() public view {
        deployer.preflight(31337, address(mock), false);
        deployer.preflight(763373, address(mock), false);
    }

    function test_preflight_refusesProviderWithoutCode() public {
        address eoa = makeAddr("eoa");
        vm.expectRevert(abi.encodeWithSelector(Deploy.ProviderHasNoCode.selector, eoa));
        deployer.preflight(31337, eoa, false);
        assertFalse(deployer.isMock(eoa));
    }

    function test_run_refusesMockWhenChainIsInkMainnet() public {
        // The real script entry point, on a simulated chain id 57073 (no network involved).
        MockERC20 t = new MockERC20("T", "T", 18);
        string memory path = "./test/vectors/.deploy-test-config.json";
        vm.writeFile(path, _configJson(address(mock), address(t)));
        vm.setEnv("INKSPIN_CONFIG", path);
        vm.setEnv("INKSPIN_MAINNET_PROVIDER_REVIEWED", "true");
        vm.chainId(57073);
        vm.expectRevert(abi.encodeWithSelector(Deploy.MockProviderOnMainnet.selector, address(mock)));
        deployer.run();
        vm.chainId(1);
        vm.expectRevert(abi.encodeWithSelector(Deploy.UnsupportedChain.selector, 1));
        deployer.run();
        vm.setEnv("INKSPIN_MAINNET_PROVIDER_REVIEWED", "false");
        vm.removeFile(path);
    }

    function test_parseConfig_andDeployLocally() public {
        MockERC20 t = new MockERC20("T", "T", 6);
        (InkSpinMachine.Config memory cfg, InkSpinMachine.Slot[] memory slots) =
            deployer.parseConfig(_configJson(address(mock), address(t)));
        assertEq(cfg.editionId, bytes32(uint256(0x1234)));
        assertEq(cfg.provider, address(mock));
        assertEq(cfg.eligibilitySigner, address(0xE1));
        assertEq(cfg.perWalletLimit, 2);
        assertEq(cfg.closesAt, 1_900_000_000);
        assertEq(cfg.requestTimeout, 3600);
        assertEq(cfg.configurator, address(0xC1));
        assertEq(cfg.pauser, address(0xC2));
        assertEq(cfg.treasurer, address(0xC3));
        assertEq(cfg.entryToken, address(t));
        assertEq(cfg.entryPrice, 5e6);
        assertEq(slots.length, 1);
        assertEq(slots[0].token, address(t));
        assertEq(slots[0].amountPerCapsule, 123456789012345678901234567890);
        assertEq(slots[0].initialCount, 22);

        deployer.preflight(block.chainid, cfg.provider, false);
        InkSpinMachine m = new InkSpinMachine(cfg, slots);
        assertEq(uint8(m.state()), 0);
        assertEq(m.totalRemaining(), 22);
        assertEq(m.entryToken(), address(t));
        assertEq(m.entryPrice(), 5e6);
    }

    function test_exampleConfigParses() public view {
        (InkSpinMachine.Config memory cfg, InkSpinMachine.Slot[] memory slots) =
            deployer.parseConfig(vm.readFile("./config/example.json"));
        assertEq(cfg.perWalletLimit, 1);
        assertEq(cfg.entryToken, slots[1].token);
        assertEq(cfg.entryPrice, 5e6);
        assertFalse(deployer.usesEntropy(vm.readFile("./config/example.json")));
        assertEq(slots.length, 2);
        assertEq(slots[0].amountPerCapsule, 100e18);
        assertEq(slots[1].amountPerCapsule, 5e6);
    }

    // ------------------------------------------------------------------ "provider": "entropy"

    bytes32 internal constant HEAD = keccak256("some chain head");

    function _entropyJson(address token, address admin_) internal pure returns (string memory) {
        return _json(
            string.concat(
                'entropy","entropy":{"chainHead":"',
                vm.toString(HEAD),
                '","chainLength":22,"fee":"1000000000000","admin":"',
                vm.toString(admin_),
                '"},"x":"'
            ),
            token
        );
    }

    function test_entropy_exampleConfigParses() public view {
        string memory json = vm.readFile("./config/example.entropy.json");
        assertTrue(deployer.usesEntropy(json));
        Deploy.EntropyParams memory p = deployer.parseEntropy(json);
        assertEq(p.chainLength, 27);
        assertEq(p.fee, 0);
        assertEq(p.admin, address(6));
        (InkSpinMachine.Config memory cfg, InkSpinMachine.Slot[] memory slots) = deployer.parseConfig(json);
        assertEq(cfg.provider, address(0), "filled in at deploy time");
        assertEq(cfg.entryPrice, 5e6);
        assertEq(slots.length, 2);
    }

    function test_entropy_deploysProviderThenMachine_adminMustBind() public {
        MockERC20 t = new MockERC20("T", "T", 6);
        address admin_ = makeAddr("entropyAdmin");
        string memory json = _entropyJson(address(t), admin_);
        deployer.preflightConfig(31337, json, false);

        // Broadcaster is NOT the entropy admin: nothing is bound, the admin does it afterwards.
        (InkSpinMachine m, InkSpinEntropy e, bool bound) = deployer.deployAll(json, address(deployer));
        assertFalse(bound);
        assertEq(m.provider(), address(e));
        assertEq(e.commitment(), HEAD);
        assertEq(e.chainLength(), 22);
        assertEq(e.fee(), 1e12);
        assertEq(e.admin(), admin_);
        assertEq(e.consumer(), address(0));
        assertFalse(e.IS_MOCK());
        assertFalse(deployer.isMock(address(e)));
        assertEq(m.entryPrice(), 5e6);

        vm.prank(admin_);
        e.bindConsumer(address(m));
        assertEq(e.consumer(), address(m));
    }

    function test_entropy_bindsInScriptWhenBroadcasterIsAdmin() public {
        MockERC20 t = new MockERC20("T", "T", 6);
        string memory json = _entropyJson(address(t), address(deployer));
        (InkSpinMachine m, InkSpinEntropy e, bool bound) = deployer.deployAll(json, address(deployer));
        assertTrue(bound);
        assertEq(e.consumer(), address(m));
        assertEq(m.provider(), address(e));
    }

    function test_entropy_preflightRefusals() public {
        MockERC20 t = new MockERC20("T", "T", 6);
        string memory json = _entropyJson(address(t), makeAddr("entropyAdmin"));
        vm.expectRevert(abi.encodeWithSelector(Deploy.UnsupportedChain.selector, 1));
        deployer.preflightConfig(1, json, true);
        // Mainnet stays blocked without the explicit operator attestation, entropy included.
        vm.expectRevert(Deploy.MainnetProviderNotReviewed.selector);
        deployer.preflightConfig(57073, json, false);
        deployer.preflightConfig(57073, json, true);
        deployer.preflightConfig(763373, json, false);
        // A mock address provider is still refused on mainnet through the config path.
        string memory mockJson = _configJson(address(mock), address(t));
        vm.expectRevert(abi.encodeWithSelector(Deploy.MockProviderOnMainnet.selector, address(mock)));
        deployer.preflightConfig(57073, mockJson, true);
    }

    function _configJson(address provider_, address token) internal pure returns (string memory) {
        return _json(vm.toString(provider_), token);
    }

    /// @dev `providerValue` is spliced inside the quotes of the "provider" value.
    function _json(string memory providerValue, address token) internal pure returns (string memory) {
        return string.concat(
            '{"editionId":"0x0000000000000000000000000000000000000000000000000000000000001234",',
            '"provider":"',
            providerValue,
            '","eligibilitySigner":"0x00000000000000000000000000000000000000E1","perWalletLimit":2,',
            '"closesAt":1900000000,"requestTimeout":3600,',
            '"configurator":"0x00000000000000000000000000000000000000c1",',
            '"pauser":"0x00000000000000000000000000000000000000c2",',
            '"treasurer":"0x00000000000000000000000000000000000000c3",',
            '"entryToken":"',
            vm.toString(token),
            '","entryPrice":"5000000",',
            '"slots":[{"token":"',
            vm.toString(token),
            '","amountPerCapsule":"123456789012345678901234567890","initialCount":22}]}'
        );
    }
}
