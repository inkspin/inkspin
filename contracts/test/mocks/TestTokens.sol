// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {InkSpinMachine} from "../../src/InkSpinMachine.sol";
import {IRandomnessAdapter, IRandomnessConsumer} from "../../src/interfaces/IRandomnessAdapter.sol";

/// @dev Takes a 1% fee on every transfer (burned).
contract FeeOnTransferToken is ERC20 {
    constructor() ERC20("Taxed", "TAX") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function _update(address from, address to, uint256 value) internal override {
        if (from != address(0) && to != address(0)) {
            uint256 tax = value / 100;
            super._update(from, address(0), tax);
            super._update(from, to, value - tax);
        } else {
            super._update(from, to, value);
        }
    }
}

/// @dev Transfers can be frozen globally (like a paused/blacklisting stablecoin).
contract FreezableToken is ERC20 {
    bool public frozen;
    uint8 private immutable _dec;

    error Frozen();

    constructor(uint8 dec_) ERC20("Freezable", "FRZ") {
        _dec = dec_;
    }

    function decimals() public view override returns (uint8) {
        return _dec;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function setFrozen(bool f) external {
        frozen = f;
    }

    /// @dev Simulates an issuer seizing funds from a holder.
    function seize(address from, uint256 amount) external {
        _burn(from, amount);
    }

    function _update(address from, address to, uint256 value) internal override {
        if (frozen && from != address(0) && to != address(0)) revert Frozen();
        super._update(from, to, value);
    }
}

/// @dev On every transfer, tries to re-enter the machine with a configured call.
contract ReentrantToken is ERC20 {
    InkSpinMachine public machine;
    bytes public attack;
    bool public attackSucceeded;
    bool public attackAttempted;
    bytes public lastRevert;

    constructor() ERC20("Reentrant", "RE") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function arm(InkSpinMachine machine_, bytes calldata attack_) external {
        machine = machine_;
        attack = attack_;
        attackAttempted = false;
        attackSucceeded = false;
    }

    function disarm() external {
        delete attack;
    }

    function _update(address from, address to, uint256 value) internal override {
        super._update(from, to, value);
        if (attack.length != 0 && from != address(0) && to != address(0)) {
            attackAttempted = true;
            (bool ok, bytes memory ret) = address(machine).call(attack);
            attackSucceeded = ok;
            lastRevert = ret;
        }
    }
}

/// @dev Provider that calls back synchronously inside requestRandomness (must be rejected).
contract SyncProvider is IRandomnessAdapter {
    function fee() external pure returns (uint256) {
        return 0;
    }

    function requestRandomness() external payable returns (uint256) {
        IRandomnessConsumer(msg.sender).fulfillRandomness(0, 123);
        return 0;
    }
}
