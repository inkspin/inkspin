// GENERATED FILE - DO NOT EDIT.
// Source: contracts/out (Foundry). Regenerate with: node contracts/script/export-abi.mjs
// Plain data only: ABIs and creation bytecode as hex strings.
// Mock* exports are test-only and must never be deployed to Ink mainnet.

export const ABI_VERSION = "1" as const;

export const inkSpinMachineAbi = [
  {
    "type": "constructor",
    "inputs": [
      {
        "name": "cfg",
        "type": "tuple",
        "internalType": "struct InkSpinMachine.Config",
        "components": [
          {
            "name": "editionId",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "provider",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "eligibilitySigner",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "perWalletLimit",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "closesAt",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "requestTimeout",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "configurator",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "pauser",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "treasurer",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "entryToken",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "entryPrice",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "name": "slots_",
        "type": "tuple[]",
        "internalType": "struct InkSpinMachine.Slot[]",
        "components": [
          {
            "name": "token",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "amountPerCapsule",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "initialCount",
            "type": "uint32",
            "internalType": "uint32"
          }
        ]
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "receive",
    "stateMutability": "payable"
  },
  {
    "type": "function",
    "name": "DRAW_AUTHORIZATION_TYPEHASH",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "MAX_REQUEST_TIMEOUT",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "MAX_SLOTS",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "MAX_TOTAL_CAPSULES",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "MIN_REQUEST_TIMEOUT",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "acceptRole",
    "inputs": [
      {
        "name": "role",
        "type": "uint8",
        "internalType": "enum InkSpinMachine.Role"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "authorizationDigest",
    "inputs": [
      {
        "name": "player",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "expiry",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "claim",
    "inputs": [
      {
        "name": "drawId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "close",
    "inputs": [],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "closesAt",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "computeConfigHash",
    "inputs": [
      {
        "name": "h",
        "type": "tuple",
        "internalType": "struct InkSpinMachine.ConfigHashInput",
        "components": [
          {
            "name": "chainId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "machine",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "editionId",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "provider",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "eligibilitySigner",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "perWalletLimit",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "closesAt",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "requestTimeout",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "entryToken",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "entryPrice",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "name": "slots_",
        "type": "tuple[]",
        "internalType": "struct InkSpinMachine.Slot[]",
        "components": [
          {
            "name": "token",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "amountPerCapsule",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "initialCount",
            "type": "uint32",
            "internalType": "uint32"
          }
        ]
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "stateMutability": "pure"
  },
  {
    "type": "function",
    "name": "configHash",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "configurator",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "deficientTokens",
    "inputs": [],
    "outputs": [
      {
        "name": "tokens",
        "type": "address[]",
        "internalType": "address[]"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "domainSeparator",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "drawCount",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "drawsOf",
    "inputs": [
      {
        "name": "player",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256[]",
        "internalType": "uint256[]"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "drawsUsed",
    "inputs": [
      {
        "name": "player",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint32",
        "internalType": "uint32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "editionId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "eip712Domain",
    "inputs": [],
    "outputs": [
      {
        "name": "fields",
        "type": "bytes1",
        "internalType": "bytes1"
      },
      {
        "name": "name",
        "type": "string",
        "internalType": "string"
      },
      {
        "name": "version",
        "type": "string",
        "internalType": "string"
      },
      {
        "name": "chainId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "verifyingContract",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "salt",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "extensions",
        "type": "uint256[]",
        "internalType": "uint256[]"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "eligibilitySigner",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "entryPrice",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "entryToken",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "escrowedEntries",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "feeBalance",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "finalize",
    "inputs": [
      {
        "name": "drawId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "flagStalled",
    "inputs": [
      {
        "name": "drawId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "fulfillRandomness",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "word",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "fund",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "fundFees",
    "inputs": [],
    "outputs": [],
    "stateMutability": "payable"
  },
  {
    "type": "function",
    "name": "getDraw",
    "inputs": [
      {
        "name": "drawId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct InkSpinMachine.Draw",
        "components": [
          {
            "name": "player",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "requestId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "status",
            "type": "uint8",
            "internalType": "enum InkSpinMachine.DrawStatus"
          },
          {
            "name": "revisionAtRequest",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "totalBefore",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "slotCountBefore",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "slot",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "index",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "serial",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "word",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "deadline",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "token",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "amount",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "getSlots",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "tuple[]",
        "internalType": "struct InkSpinMachine.Slot[]",
        "components": [
          {
            "name": "token",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "amountPerCapsule",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "initialCount",
            "type": "uint32",
            "internalType": "uint32"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "halted",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "haltedDrawId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "inventoryReleased",
    "inputs": [
      {
        "name": "slot",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "inventoryRevision",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "isSolvent",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "nonceUsed",
    "inputs": [
      {
        "name": "player",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "open",
    "inputs": [],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "pause",
    "inputs": [],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "paused",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "pauser",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "pendingDrawId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "pendingRoleHolder",
    "inputs": [
      {
        "name": "role",
        "type": "uint8",
        "internalType": "enum InkSpinMachine.Role"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "perWalletLimit",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint32",
        "internalType": "uint32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "protectedAmount",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "provider",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "releaseInventory",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "to",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "remainingCounts",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint32[]",
        "internalType": "uint32[]"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "requestDraw",
    "inputs": [
      {
        "name": "expectedRevision",
        "type": "uint64",
        "internalType": "uint64"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "expiry",
        "type": "uint64",
        "internalType": "uint64"
      },
      {
        "name": "signature",
        "type": "bytes",
        "internalType": "bytes"
      }
    ],
    "outputs": [
      {
        "name": "drawId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "requestTimeout",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "revenueAvailable",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "roleHolder",
    "inputs": [
      {
        "name": "role",
        "type": "uint8",
        "internalType": "enum InkSpinMachine.Role"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "selectSlot",
    "inputs": [
      {
        "name": "counts",
        "type": "uint32[]",
        "internalType": "uint32[]"
      },
      {
        "name": "index",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "pure"
  },
  {
    "type": "function",
    "name": "settledCount",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint32",
        "internalType": "uint32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "slotCount",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "slotOf",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "exists",
        "type": "bool",
        "internalType": "bool"
      },
      {
        "name": "slot",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "solvency",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "balance",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "protectedAmount_",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "state",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint8",
        "internalType": "enum InkSpinMachine.State"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "toIndex",
    "inputs": [
      {
        "name": "word",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "n",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "pure"
  },
  {
    "type": "function",
    "name": "totalEntriesPaid",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "totalRemaining",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint32",
        "internalType": "uint32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "transferRole",
    "inputs": [
      {
        "name": "role",
        "type": "uint8",
        "internalType": "enum InkSpinMachine.Role"
      },
      {
        "name": "newHolder",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "treasurer",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "unclaimed",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "unpause",
    "inputs": [],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "withdrawFees",
    "inputs": [
      {
        "name": "to",
        "type": "address",
        "internalType": "address payable"
      },
      {
        "name": "amount",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "withdrawRevenue",
    "inputs": [
      {
        "name": "to",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "withdrawSurplus",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "to",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "event",
    "name": "AuthorizationConsumed",
    "inputs": [
      {
        "name": "player",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "drawId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Claimed",
    "inputs": [
      {
        "name": "drawId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "player",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "token",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "caller",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Closed",
    "inputs": [
      {
        "name": "closedAt",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "undistributed",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "finalRevision",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Configured",
    "inputs": [
      {
        "name": "editionId",
        "type": "bytes32",
        "indexed": true,
        "internalType": "bytes32"
      },
      {
        "name": "configHash",
        "type": "bytes32",
        "indexed": true,
        "internalType": "bytes32"
      },
      {
        "name": "chainId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "provider",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "eligibilitySigner",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "perWalletLimit",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "closesAt",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "requestTimeout",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "slots",
        "type": "tuple[]",
        "indexed": false,
        "internalType": "struct InkSpinMachine.Slot[]",
        "components": [
          {
            "name": "token",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "amountPerCapsule",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "initialCount",
            "type": "uint32",
            "internalType": "uint32"
          }
        ]
      },
      {
        "name": "entryToken",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "entryPrice",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "DrawRequested",
    "inputs": [
      {
        "name": "drawId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "player",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "requestId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "revision",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "totalRemaining",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "deadline",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "DrawSettled",
    "inputs": [
      {
        "name": "drawId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "player",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "slot",
        "type": "uint8",
        "indexed": false,
        "internalType": "uint8"
      },
      {
        "name": "index",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "totalBefore",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "slotCountBefore",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "token",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "newRevision",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "serial",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "EIP712DomainChanged",
    "inputs": [],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "EntryPaid",
    "inputs": [
      {
        "name": "drawId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "player",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "token",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "FeesFunded",
    "inputs": [
      {
        "name": "from",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "feeBalanceAfter",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "FeesWithdrawn",
    "inputs": [
      {
        "name": "to",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "feeBalanceAfter",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Funded",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "from",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "balanceAfter",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "HaltCleared",
    "inputs": [
      {
        "name": "drawId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Halted",
    "inputs": [
      {
        "name": "drawId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "InventoryReleased",
    "inputs": [
      {
        "name": "slot",
        "type": "uint8",
        "indexed": true,
        "internalType": "uint8"
      },
      {
        "name": "token",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "to",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "count",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Opened",
    "inputs": [
      {
        "name": "revision",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "totalRemaining",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "openedAt",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Paused",
    "inputs": [
      {
        "name": "by",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "ProviderFeePaid",
    "inputs": [
      {
        "name": "drawId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "fee",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "feeBalanceAfter",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "RandomnessDelivered",
    "inputs": [
      {
        "name": "drawId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "requestId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "word",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "RevenueRecognized",
    "inputs": [
      {
        "name": "drawId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "revenueAvailableAfter",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "RevenueWithdrawn",
    "inputs": [
      {
        "name": "to",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "revenueAvailableAfter",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "RoleTransferStarted",
    "inputs": [
      {
        "name": "role",
        "type": "uint8",
        "indexed": true,
        "internalType": "enum InkSpinMachine.Role"
      },
      {
        "name": "currentHolder",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "pendingHolder",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "RoleTransferred",
    "inputs": [
      {
        "name": "role",
        "type": "uint8",
        "indexed": true,
        "internalType": "enum InkSpinMachine.Role"
      },
      {
        "name": "previousHolder",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "newHolder",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Stalled",
    "inputs": [
      {
        "name": "drawId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "requestId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "deadline",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "flaggedBy",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SurplusWithdrawn",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "to",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Unpaused",
    "inputs": [
      {
        "name": "by",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "error",
    "name": "AlreadyHalted",
    "inputs": []
  },
  {
    "type": "error",
    "name": "AlreadyPaused",
    "inputs": []
  },
  {
    "type": "error",
    "name": "AuthorizationExpired",
    "inputs": [
      {
        "name": "expiry",
        "type": "uint64",
        "internalType": "uint64"
      }
    ]
  },
  {
    "type": "error",
    "name": "CloseConditionsNotMet",
    "inputs": []
  },
  {
    "type": "error",
    "name": "DeadlineNotReached",
    "inputs": [
      {
        "name": "deadline",
        "type": "uint64",
        "internalType": "uint64"
      }
    ]
  },
  {
    "type": "error",
    "name": "DirectEthNotAccepted",
    "inputs": []
  },
  {
    "type": "error",
    "name": "DrawInProgress",
    "inputs": [
      {
        "name": "pendingDrawId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "DuplicateToken",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "EditionEnded",
    "inputs": []
  },
  {
    "type": "error",
    "name": "EmptyRange",
    "inputs": []
  },
  {
    "type": "error",
    "name": "EntryDeltaMismatch",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "expected",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "received",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "EthTransferFailed",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ExceedsRevenue",
    "inputs": [
      {
        "name": "requested",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "available",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "ExceedsSurplus",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "requested",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "available",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "FundingDeltaMismatch",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "expected",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "received",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "IndexOutOfRange",
    "inputs": [
      {
        "name": "index",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "total",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "InsufficientFeeBudget",
    "inputs": [
      {
        "name": "required",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "available",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "InvalidClosesAt",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidDrawStatus",
    "inputs": [
      {
        "name": "drawId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "status",
        "type": "uint8",
        "internalType": "enum InkSpinMachine.DrawStatus"
      }
    ]
  },
  {
    "type": "error",
    "name": "InvalidEntryConfig",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidPerWalletLimit",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidRequestTimeout",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidShortString",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidSignature",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidSlot",
    "inputs": [
      {
        "name": "slot",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "InvalidSlotCount",
    "inputs": []
  },
  {
    "type": "error",
    "name": "MachineHalted",
    "inputs": []
  },
  {
    "type": "error",
    "name": "MachinePaused",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NonceAlreadyUsed",
    "inputs": [
      {
        "name": "player",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "NotAContract",
    "inputs": [
      {
        "name": "account",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "NotPaused",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NotPendingDraw",
    "inputs": [
      {
        "name": "drawId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "NotPendingRoleHolder",
    "inputs": [
      {
        "name": "role",
        "type": "uint8",
        "internalType": "enum InkSpinMachine.Role"
      },
      {
        "name": "caller",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "NotProvider",
    "inputs": [
      {
        "name": "caller",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "NothingToRelease",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "ProtectedBalanceViolated",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "ReentrancyGuardReentrantCall",
    "inputs": []
  },
  {
    "type": "error",
    "name": "SafeERC20FailedOperation",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "SoldOut",
    "inputs": []
  },
  {
    "type": "error",
    "name": "StaleRevision",
    "inputs": [
      {
        "name": "expected",
        "type": "uint64",
        "internalType": "uint64"
      },
      {
        "name": "current",
        "type": "uint64",
        "internalType": "uint64"
      }
    ]
  },
  {
    "type": "error",
    "name": "StringTooLong",
    "inputs": [
      {
        "name": "str",
        "type": "string",
        "internalType": "string"
      }
    ]
  },
  {
    "type": "error",
    "name": "SynchronousCallback",
    "inputs": []
  },
  {
    "type": "error",
    "name": "TokenDeficient",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "required",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "balance",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "TooManyCapsules",
    "inputs": []
  },
  {
    "type": "error",
    "name": "Unauthorized",
    "inputs": [
      {
        "name": "role",
        "type": "uint8",
        "internalType": "enum InkSpinMachine.Role"
      },
      {
        "name": "caller",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "Underfunded",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "required",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "balance",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "UnknownRequest",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "UnknownToken",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "WalletLimitReached",
    "inputs": [
      {
        "name": "player",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "WrongState",
    "inputs": [
      {
        "name": "expected",
        "type": "uint8",
        "internalType": "enum InkSpinMachine.State"
      },
      {
        "name": "actual",
        "type": "uint8",
        "internalType": "enum InkSpinMachine.State"
      }
    ]
  },
  {
    "type": "error",
    "name": "ZeroAddress",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ZeroAmount",
    "inputs": []
  }
] as const;

export const inkSpinMachineBytecode = "0x610280604052348015610010575f5ffd5b50604051615bcc380380615bcc83398101604081905261002f91610b8d565b6040518060400160405280600e81526020016d496e6b5370696e4d616368696e6560901b815250604051806040016040528060018152602001603160f81b81525061007f8261082d60201b60201c565b6101205261008c8161082d565b61014052815160208084019190912060e052815190820120610100524660a05261011860e05161010051604080517f8b73c3c69bb8fe3d512ecc4cf759cc79239f7b179b0ffacaa9a75d522b39400f60208201529081019290925260608201524660808201523060a08201525f9060c00160405160208183030381529060405280519060200120905090565b60805250503060c05260017f9b779b17422d0df92223018b32b4d1fa46e071723d6817e2486d003becc55f005560208201516001600160a01b0316158061016a575060408201516001600160a01b0316155b156101885760405163d92e233d60e01b815260040160405180910390fd5b60c08201516001600160a01b031615806101ad575060e08201516001600160a01b0316155b806101c457506101008201516001600160a01b0316155b156101e25760405163d92e233d60e01b815260040160405180910390fd5b81602001516001600160a01b03163b5f036102265760208201516040516322a2d07b60e21b81526001600160a01b0390911660048201526024015b60405180910390fd5b816060015163ffffffff165f036102505760405163c9ca733b60e01b815260040160405180910390fd5b4282608001516001600160401b03161161027d5760405163bb20132160e01b815260040160405180910390fd5b603c6001600160401b03168260a001516001600160401b031610806102ba575062278d006001600160401b03168260a001516001600160401b0316115b156102d857604051637271194f60e01b815260040160405180910390fd5b80518015806102e75750602081115b1561030557604051637894fcef60e01b815260040160405180910390fd5b5f805b8281101561054f575f84828151811061032357610323610c95565b602002602001015190505f6001600160a01b0316815f01516001600160a01b0316148061035257506020810151155b806103655750604081015163ffffffff16155b156103865760405163233c041b60e01b81526004810183905260240161021d565b80516001600160a01b03163b5f036103bf5780516040516322a2d07b60e21b81526001600160a01b03909116600482015260240161021d565b80516001600160a01b03165f90815260046020526040902054156104045780516040516308ab912560e21b81526001600160a01b03909116600482015260240161021d565b61040f826001610ca9565b81516001600160a01b039081165f90815260046020818152604080842095909555600280546001808201835591855287517f405787fa12a823e0f2b7631cc41b3ba8828b3321ca811111fa75cd3aa3bb5ace600392830290810180546001600160a01b0319169290981691909117909655918701517f405787fa12a823e0f2b7631cc41b3ba8828b3321ca811111fa75cd3aa3bb5acf86015594860180517f405787fa12a823e0f2b7631cc41b3ba8828b3321ca811111fa75cd3aa3bb5ad0909501805463ffffffff191663ffffffff96871690811790915582549687018355919093527fc2575a0e9e593c00f959f8c92f12db2869c3395a3b0502d05e2516446f71f85b6008860401805460079096169092026101000a808502199095169402939093179092559051610544911684610ca9565b925050600101610308565b506127108111156105735760405163cdd9d12b60e01b815260040160405180910390fd5b6007805463ffffffff808416680100000000000000000263ffffffff60401b199092169190911790915584516101605260208501516001600160a01b039081166101a0526040860151166101c0526060850151166101e05260808401516001600160401b039081166102005260a085015116610220526101408401515f03610627576101208401516001600160a01b031615610622576040516316aec1bb60e31b815260040160405180910390fd5b610694565b6101208401516001600160a01b0316610653576040516316aec1bb60e31b815260040160405180910390fd5b8361012001516001600160a01b03163b5f03610694576101208401516040516322a2d07b60e21b81526001600160a01b03909116600482015260240161021d565b8361012001516001600160a01b0316610240816001600160a01b03168152505083610140015161026081815250505f610775604051806101400160405280468152602001306001600160a01b03168152602001875f0151815260200187602001516001600160a01b0316815260200187604001516001600160a01b03168152602001876060015163ffffffff16815260200187608001516001600160401b031681526020018760a001516001600160401b031681526020018761012001516001600160a01b031681526020018761014001518152508561086a60201b60201c565b61018081905260c086015190915061078e905f906108d2565b6107a360018660e001516108d260201b60201c565b6107b960028661010001516108d260201b60201c565b80855f01517f50231d56671192241f14baccbb38aaee3c6661f334e1222d95a004f82ff5931646886020015189604001518a606001518b608001518c60a001518c8e61012001518f610140015160405161081b99989796959493929190610d2a565b60405180910390a35050505050610e99565b5f5f829050601f81511115610857578260405163305a27a960e01b815260040161021d9190610da1565b805161086282610dd6565b179392505050565b81516020808401516040808601516060870151608088015160a089015160c08a015160e08b01516101008c01516101208d015197515f9b6108b39b909a998e9392909101610dfc565b6040516020818303038152906040528051906020012090505b92915050565b5f60145f8460028111156108e8576108e8610e85565b60028111156108f9576108f9610e85565b815260208101919091526040015f908120546001600160a01b03169150829060149085600281111561092d5761092d610e85565b600281111561093e5761093e610e85565b81526020019081526020015f205f6101000a8154816001600160a01b0302191690836001600160a01b0316021790555060155f84600281111561098357610983610e85565b600281111561099457610994610e85565b815260208101919091526040015f2080546001600160a01b03191690556001600160a01b038281169082168460028111156109d1576109d1610e85565b6040517f796d9fd27d307e851f66684ea6fe5e98600f0d922d136a5717ae5949892cfcf7905f90a4505050565b634e487b7160e01b5f52604160045260245ffd5b604051606081016001600160401b0381118282101715610a3457610a346109fe565b60405290565b60405161016081016001600160401b0381118282101715610a3457610a346109fe565b604051601f8201601f191681016001600160401b0381118282101715610a8557610a856109fe565b604052919050565b80516001600160a01b0381168114610aa3575f5ffd5b919050565b805163ffffffff81168114610aa3575f5ffd5b80516001600160401b0381168114610aa3575f5ffd5b5f82601f830112610ae0575f5ffd5b81516001600160401b03811115610af957610af96109fe565b610b0860208260051b01610a5d565b80828252602082019150602060608402860101925085831115610b29575f5ffd5b602085015b83811015610b835760608188031215610b45575f5ffd5b610b4d610a12565b610b5682610a8d565b815260208281015190820152610b6e60408301610aa8565b60408201528352602090920191606001610b2e565b5095945050505050565b5f5f828403610180811215610ba0575f5ffd5b610160811215610bae575f5ffd5b50610bb7610a3a565b83518152610bc760208501610a8d565b6020820152610bd860408501610a8d565b6040820152610be960608501610aa8565b6060820152610bfa60808501610abb565b6080820152610c0b60a08501610abb565b60a0820152610c1c60c08501610a8d565b60c0820152610c2d60e08501610a8d565b60e0820152610c3f6101008501610a8d565b610100820152610c526101208501610a8d565b61012082015261014084810151908201526101608401519092506001600160401b03811115610c7f575f5ffd5b610c8b85828601610ad1565b9150509250929050565b634e487b7160e01b5f52603260045260245ffd5b808201808211156108cc57634e487b7160e01b5f52601160045260245ffd5b5f8151808452602084019350602083015f5b82811015610d2057815180516001600160a01b031687526020808201518189015260409182015163ffffffff169188019190915260609096019590910190600101610cda565b5093949350505050565b8981526001600160a01b0389811660208301528816604082015263ffffffff871660608201526001600160401b038681166080830152851660a082015261012060c082018190525f90610d7f90830186610cc8565b6001600160a01b039490941660e0830152506101000152979650505050505050565b602081525f82518060208401528060208501604085015e5f604082850101526040601f19601f83011684010191505092915050565b80516020808301519190811015610df6575f198160200360031b1b821691505b50919050565b8b81526001600160a01b038b81166020830152604082018b905289811660608301528816608082015263ffffffff871660a08201526001600160401b0386811660c0830152851660e08201526101606101008201525f610e60610160830186610cc8565b6001600160a01b03949094166101208301525061014001529998505050505050505050565b634e487b7160e01b5f52602160045260245ffd5b60805160a05160c05160e05161010051610120516101405161016051610180516101a0516101c0516101e05161020051610220516102405161026051614c18610fb45f395f8181610cc70152818161110f015281816130200152613cb701525f8181610852015281816119df01528181611f300152613cd901525f818161067a0152612f1401525f81816106470152818161171701528181612bd8015261331b01525f8181610c030152612cd001525f81816106c10152613bd701525f81816104f2015281816111b501528181612dbf015261305101525f610c3601525f8181610a4c015261283101525f61388b01525f61386001525f613b1901525f613af101525f613a4c01525f613a7601525f613aa00152614c185ff3fe6080604052600436106103ed575f3560e01c806378c80f5c1161020a578063be6307c81161011e578063e1f1176d116100a8578063f745adfc11610078578063f745adfc14610cb6578063f89a980f14610ce9578063fab2c46914610d08578063fcfff16f14610d29578063fda49eb414610d3d575f5ffd5b8063e1f1176d14610c25578063ea98641314610c58578063ed08fa8014610c8e578063f698da2514610ca2575f5ffd5b8063cc48a01c116100ee578063cc48a01c14610b7c578063d715783114610b9b578063d8a5436014610bba578063d8b147f414610bdd578063de42c69e14610bf2575f5ffd5b8063be6307c814610af5578063c0f3f2e914610b21578063c19d93fb14610b35578063c6cce01214610b5b575f5ffd5b80639fd0506d1161019f578063b39b471a1161016f578063b39b471a14610a6e578063b516fd9814610a8d578063b5de4e3b14610aac578063b7343c8714610ac1578063b9b8af0b14610ad6575f5ffd5b80639fd0506d146109e7578063ad3b1b47146109fb578063adc6a89f14610a1a578063b11fa3ad14610a3b575f5ffd5b80638b63c267116101da5780638b63c267146109675780638ddc0f571461098657806390327524146109a55780639bf1f315146109c8575f5ffd5b806378c80f5c146108ee5780637b1837de1461090d5780638456cb591461092c57806384b0196e14610940575f5ffd5b8063412d76521161030157806360b71d4e116102965780636df99125116102665780636df991251461082c5780636e50fc46146108415780636eb9d8701461087457806372563e1b146108895780637435f379146108cf575f5ffd5b806360b71d4e146107af578063615efa67146107c45780636172890c146107f75780636339dad81461080d575f5ffd5b8063539c8094116102d1578063539c8094146107415780635c975abb146107495780635ce23950146107675780635d1554cd1461077b575f5ffd5b8063412d7652146106b057806343d726d6146106e3578063449fb59e146106f7578063505bd3da14610716575f5ffd5b80631084eebe1161038257806334529b0d1161035257806334529b0d146105eb578063379607f51461061757806339a3a99a146106365780633f20b4c9146106695780633f4ba83a1461069c575f5ffd5b80631084eebe1461056a5780631647795e146105895780631af2af91146105c25780632b507df8146105d7575f5ffd5b806308222d58116103bd57806308222d58146104be578063085d4883146104e15780630a3c0f481461052c57806310718d3b1461054b575f5ffd5b806301544e0d1461040f578063047e7a401461045257806305261aea1461047e5780630695a2521461049f575f5ffd5b3661040b5760405163867783b760e01b815260040160405180910390fd5b5f5ffd5b34801561041a575f5ffd5b5061043d61042936600461411b565b60106020525f908152604090205460ff1681565b60405190151581526020015b60405180910390f35b34801561045d575f5ffd5b50610466603c81565b6040516001600160401b039091168152602001610449565b348015610489575f5ffd5b5061049d61049836600461411b565b610d51565b005b3480156104aa575f5ffd5b5061049d6104b9366004614132565b6111aa565b3480156104c9575f5ffd5b506104d360095481565b604051908152602001610449565b3480156104ec575f5ffd5b506105147f000000000000000000000000000000000000000000000000000000000000000081565b6040516001600160a01b039091168152602001610449565b348015610537575f5ffd5b506104d361054636600461421b565b611319565b348015610556575f5ffd5b5061049d6105653660046142ec565b61132d565b348015610575575f5ffd5b50600754610466906001600160401b031681565b348015610594575f5ffd5b5061043d6105a3366004614321565b600e60209081525f928352604080842090915290825290205460ff1681565b3480156105cd575f5ffd5b506104d360115481565b3480156105e2575f5ffd5b50610514611422565b3480156105f6575f5ffd5b5061060a61060536600461434b565b611457565b60405161044991906143a0565b348015610622575f5ffd5b5061049d61063136600461411b565b6114c0565b348015610641575f5ffd5b506104667f000000000000000000000000000000000000000000000000000000000000000081565b348015610674575f5ffd5b506104667f000000000000000000000000000000000000000000000000000000000000000081565b3480156106a7575f5ffd5b5061049d6115f2565b3480156106bb575f5ffd5b506105147f000000000000000000000000000000000000000000000000000000000000000081565b3480156106ee575f5ffd5b5061049d6116ab565b348015610702575f5ffd5b5061049d6107113660046143b2565b6117e3565b348015610721575f5ffd5b506104d361073036600461434b565b600f6020525f908152604090205481565b61049d61185a565b348015610754575f5ffd5b5060055461043d90610100900460ff1681565b348015610772575f5ffd5b5061043d6118d6565b348015610786575f5ffd5b5061079a61079536600461434b565b611944565b60408051928352602083019190915201610449565b3480156107ba575f5ffd5b506104d3600a5481565b3480156107cf575f5ffd5b506104d37f809a07f04c081546c46c909b38ffdb0751324657122fa0940398141fdcd92cda81565b348015610802575f5ffd5b5061046662278d0081565b348015610818575f5ffd5b506104d361082736600461434b565b6119c0565b348015610837575f5ffd5b506104d360065481565b34801561084c575f5ffd5b506105147f000000000000000000000000000000000000000000000000000000000000000081565b34801561087f575f5ffd5b506104d360135481565b348015610894575f5ffd5b506108ba6108a336600461434b565b600d6020525f908152604090205463ffffffff1681565b60405163ffffffff9091168152602001610449565b3480156108da575f5ffd5b506105146108e93660046143b2565b611b08565b3480156108f9575f5ffd5b506104d3610908366004614132565b611b4e565b348015610918575f5ffd5b5061049d610927366004614321565b611b59565b348015610937575f5ffd5b5061049d611d4f565b34801561094b575f5ffd5b50610954611e0d565b60405161044997969594939291906143f9565b348015610972575f5ffd5b5061049d610981366004614321565b611e4f565b348015610991575f5ffd5b506105146109a03660046143b2565b611fb7565b3480156109b0575f5ffd5b506007546108ba90600160601b900463ffffffff1681565b3480156109d3575f5ffd5b506104d36109e2366004614522565b611fcd565b3480156109f2575f5ffd5b50610514612034565b348015610a06575f5ffd5b5061049d610a15366004614321565b61203f565b348015610a25575f5ffd5b50610a2e6121ef565b604051610449919061460f565b348015610a46575f5ffd5b506104d37f000000000000000000000000000000000000000000000000000000000000000081565b348015610a79575f5ffd5b5061049d610a8836600461411b565b612378565b348015610a98575f5ffd5b5061049d610aa736600461465a565b6124f8565b348015610ab7575f5ffd5b506104d360085481565b348015610acc575f5ffd5b506104d361271081565b348015610ae1575f5ffd5b5060055461043d9062010000900460ff1681565b348015610b00575f5ffd5b50610b14610b0f36600461411b565b612601565b60405161044991906146c0565b348015610b2c575f5ffd5b506104d3602081565b348015610b40575f5ffd5b50600554610b4e9060ff1681565b60405161044991906147e6565b348015610b66575f5ffd5b50610b6f612773565b60405161044991906147f9565b348015610b87575f5ffd5b506104d3610b96366004614836565b6127f4565b348015610ba6575f5ffd5b5061049d610bb5366004614871565b612899565b348015610bc5575f5ffd5b506007546108ba90600160401b900463ffffffff1681565b348015610be8575f5ffd5b506104d360125481565b348015610bfd575f5ffd5b506108ba7f000000000000000000000000000000000000000000000000000000000000000081565b348015610c30575f5ffd5b506104d37f000000000000000000000000000000000000000000000000000000000000000081565b348015610c63575f5ffd5b50610c77610c7236600461434b565b612ae7565b604080519215158352602083019190915201610449565b348015610c99575f5ffd5b506002546104d3565b348015610cad575f5ffd5b506104d3612b29565b348015610cc1575f5ffd5b506104d37f000000000000000000000000000000000000000000000000000000000000000081565b348015610cf4575f5ffd5b506104d3610d0336600461488d565b612b37565b348015610d13575f5ffd5b50610d1c6131fb565b6040516104499190614978565b348015610d34575f5ffd5b5061049d613281565b348015610d48575f5ffd5b506105146134cb565b5f818152600b6020526040902060028082015460ff166004811115610d7857610d78614698565b14610dac57600281015460405163351c595b60e21b8152610da391849160ff9091169060040161498a565b60405180910390fd5b6007546003820154600160401b90910463ffffffff16905f90610dcf90836134d6565b90505f610e556003805480602002602001604051908101604052809291908181526020018280548015610e4a57602002820191905f5260205f20905f905b82829054906101000a900463ffffffff1663ffffffff1681526020019060040190602082600301049283019260010382029150808411610e0d5790505b505050505083613558565b90505f60038281548110610e6b57610e6b61499e565b905f5260205f2090600891828204019190066004029054906101000a900463ffffffff1690505f60028381548110610ea557610ea561499e565b905f5260205f2090600302019050600182610ec091906149c6565b60038481548110610ed357610ed361499e565b905f5260205f2090600891828204019190066004026101000a81548163ffffffff021916908363ffffffff160217905550600185610f1191906149c6565b6007805463ffffffff92909216600160401b026bffffffff00000000000000001983168117825590915f91610f53916001600160401b039182169116176149e2565b91906101000a8154816001600160401b0302191690836001600160401b031602179055505f6007600c81819054906101000a900463ffffffff16610f9690614a0c565b825463ffffffff8083166101009490940a9384029302191691909117909155600183015483546001600160a01b03165f908152600f6020526040812080549394509192610fe4908490614a27565b9091555050600287018054600371ffffffffff000000000000000000000000ff19909116600160681b63ffffffff8781169190910260ff60881b191691909117600160881b60ff89811691909102919091179290921767ffffffffffffffff60901b1916600160901b8983160263ffffffff60b01b191617600160b01b9185169190910217909155825460048901805468010000000000000000600160e01b0319166001600160a01b03909216600160401b0291909117905560018301546005808a01919091555f600855546201000090041680156110c4575087600654145b15611104576005805462ff0000191690555f600681905560405189917fef337aea2265e332d639e9f8ecab0f1cc5b6a4679d67a5edea5a93aeeb88dbed91a25b61110d886135d3565b7f0000000000000000000000000000000000000000000000000000000000000000801561119f578060115f8282546111459190614a3a565b90915550506012545f9061115a908390614a27565b601281905560408051848152602081018390529192508b917f463f4f4d1245c5d75bc897c7eb7cdd03cd195abf6d2cb7532356673f5a84ca61910160405180910390a2505b505050505050505050565b336001600160a01b037f000000000000000000000000000000000000000000000000000000000000000016146111f557604051631bd2224f60e01b8152336004820152602401610da3565b5f516020614bf85f395f51905f5254600203611224576040516370e07fef60e11b815260040160405180910390fd5b6008545f81900361124b57604051631f79bbe760e01b815260048101849052602401610da3565b5f818152600b602052604090206001810154841461127f57604051631f79bbe760e01b815260048101859052602401610da3565b6001600282015460ff16600481111561129a5761129a614698565b146112c557600281015460405163351c595b60e21b8152610da391849160ff9091169060040161498a565b600381018390556002808201805460ff19169091179055604051838152849083907fda4b38c4e40bf1e58c5a39d40da9b5208f1272df7131de04ec2b87e2788d089d9060200160405180910390a350505050565b5f6113248383613558565b90505b92915050565b8160145f82600281111561134357611343614698565b600281111561135457611354614698565b815260208101919091526040015f20546001600160a01b031633146113905780336040516308b0697360e31b8152600401610da3929190614a4d565b8160155f8560028111156113a6576113a6614698565b60028111156113b7576113b7614698565b815260208101919091526040015f2080546001600160a01b0319166001600160a01b039283161790558216338460028111156113f5576113f5614698565b6040517f0c5d1761f1ed99b2497faa7a7c986ada197d9245aaa63e770b630ff605eb082f905f90a4505050565b5f601481805b600281111561143957611439614698565b815260208101919091526040015f20546001600160a01b0316919050565b6001600160a01b0381165f908152600c60209081526040918290208054835181840281018401909452808452606093928301828280156114b457602002820191905f5260205f20905b8154815260200190600101908083116114a0575b50505050509050919050565b6114c86136a7565b5f818152600b602052604090206003600282015460ff1660048111156114f0576114f0614698565b1461151b57600281015460405163351c595b60e21b8152610da391849160ff9091169060040161498a565b6004818101546005830154835460028501805460ff19169094179093556001600160a01b03600160401b90920482165f818152600f60205260408120805492959394909316928492909190611571908490614a3a565b9091555061158b90506001600160a01b03841682846136c2565b604080518381523360208201526001600160a01b03808616929084169188917f3d6ee5d712ace4ef69f02621c2ed8f1cec8c7105231e1cd93e9e6a843ed9242b910160405180910390a4505050506115ef60015f516020614bf85f395f51905f5255565b50565b60015f81905260146020527fb6c61a840592cc84133e4b25bd509abf4659307c57b160799b38490a5aa48f2c546001600160a01b0316331461164b5780336040516308b0697360e31b8152600401610da3929190614a4d565b600554610100900460ff1661167357604051636cd6020160e01b815260040160405180910390fd5b6005805461ff001916905560405133907f5db9ee0a495bf2e6ff9c91a7834c1ba4fdd244a5e8aa4e537bd38aeae4b073aa905f90a250565b600160055460ff1660028111156116c4576116c4614698565b146116ee57600554604051635649f63b60e01b8152610da39160019160ff90911690600401614a72565b6008541561171557600854604051633ac1a21b60e11b8152600401610da391815260200190565b7f00000000000000000000000000000000000000000000000000000000000000006001600160401b03164210801561175b5750600754600160401b900463ffffffff1615155b15611779576040516329efeea760e21b815260040160405180910390fd5b6005805460ff1916600217905560075460408051426001600160401b03908116825263ffffffff600160401b8504166020830152909216908201527fbc87bbd82f8252655d90a68bb996f8b3da0a367a268b2ab122b16b8e9c3a91a59060600160405180910390a1565b60155f8260028111156117f8576117f8614698565b600281111561180957611809614698565b815260208101919091526040015f20546001600160a01b03163314158061182e575033155b15611850578033604051635e7bf2ed60e01b8152600401610da3929190614a4d565b6115ef81336136f7565b345f0361187a57604051631f2a200560e01b815260040160405180910390fd5b34600a5f82825461188b9190614a27565b9091555050600a5460405133917fb742ecb29ae3fec8443bb34d22c015d12b7d1f3920d3def25bebfc15814631a3916118cc91348252602082015260400190565b60405180910390a2565b6002545f90815b8181101561193b575f5f61191b600284815481106118fd576118fd61499e565b5f9182526020909120600390910201546001600160a01b0316611944565b9150915080821015611931575f94505050505090565b50506001016118dd565b50600191505090565b6040516370a0823160e01b81523060048201525f9081906001600160a01b038416906370a0823190602401602060405180830381865afa15801561198a573d5f5f3e3d5ffd5b505050506040513d601f19601f820116820180604052508101906119ae9190614a98565b91506119b9836119c0565b9050915091565b6001600160a01b038082165f818152600f6020526040812054909290917f0000000000000000000000000000000000000000000000000000000000000000909116148015611a1657506001600160a01b03831615155b15611a3857601254601154611a2b9190614a27565b611a359082614a27565b90505b600260055460ff166002811115611a5157611a51614698565b14611327576001600160a01b0383165f908152600460205260409020548015611b01576002611a81600183614a3a565b81548110611a9157611a9161499e565b905f5260205f209060030201600101546003600183611ab09190614a3a565b81548110611ac057611ac061499e565b905f5260205f2090600891828204019190066004029054906101000a900463ffffffff1663ffffffff16611af49190614aaf565b611afe9083614a27565b91505b5092915050565b5f60155f836002811115611b1e57611b1e614698565b6002811115611b2f57611b2f614698565b815260208101919091526040015f20546001600160a01b031692915050565b5f61132483836134d6565b611b616136a7565b6001600160a01b0382165f908152600460205260408120549003611ba3576040516340d1d8df60e11b81526001600160a01b0383166004820152602401610da3565b805f03611bc357604051631f2a200560e01b815260040160405180910390fd5b6040516370a0823160e01b81523060048201525f906001600160a01b038416906370a0823190602401602060405180830381865afa158015611c07573d5f5f3e3d5ffd5b505050506040513d601f19601f82011682018060405250810190611c2b9190614a98565b9050611c426001600160a01b038416333085613823565b6040516370a0823160e01b81523060048201525f906001600160a01b038516906370a0823190602401602060405180830381865afa158015611c86573d5f5f3e3d5ffd5b505050506040513d601f19601f82011682018060405250810190611caa9190614a98565b90505f828211611cba575f611cc4565b611cc48383614a3a565b9050838114611cec57848482604051637f64269f60e11b8152600401610da393929190614ac6565b604080518581526020810184905233916001600160a01b038816917f73884fbf40e5433ea6f75b9343f3208649c9b8430641c927f0ed89d4eac6945b910160405180910390a3505050611d4b60015f516020614bf85f395f51905f5255565b5050565b60015f81905260146020527fb6c61a840592cc84133e4b25bd509abf4659307c57b160799b38490a5aa48f2c546001600160a01b03163314611da85780336040516308b0697360e31b8152600401610da3929190614a4d565b600554610100900460ff1615611dd157604051631785c68160e01b815260040160405180910390fd5b6005805461ff00191661010017905560405133907f62e78cea01bee320cd4e420270b5ea74000d11b0c9f74754ebdbfc544b05a258905f90a250565b5f6060805f5f5f6060611e1e613859565b611e26613884565b604080515f80825260208201909252600f60f81b9b939a50919850469750309650945092509050565b60025f81905260146020525f516020614bd85f395f51905f52546001600160a01b03163314611e955780336040516308b0697360e31b8152600401610da3929190614a4d565b611e9d6136a7565b6001600160a01b038316611ec45760405163d92e233d60e01b815260040160405180910390fd5b815f03611ee457604051631f2a200560e01b815260040160405180910390fd5b60125480831115611f125760405163eb47aceb60e01b81526004810184905260248101829052604401610da3565b611f1c8382614a3a565b60128190559050611f576001600160a01b037f00000000000000000000000000000000000000000000000000000000000000001685856136c2565b60408051848152602081018390526001600160a01b038616917fdba3075704a6834eaaf9d3215b423ea08bcf5b4e065493b54cdfba8c9203192d910160405180910390a250611fb260015f516020614bf85f395f51905f5255565b505050565b5f60145f836002811115611b1e57611b1e614698565b81516020808401516040808601516060870151608088015160a089015160c08a015160e08b01516101008c01516101208d015197515f9b6120169b909a998e9392909101614ae7565b60405160208183030381529060405280519060200120905092915050565b5f6014816001611428565b60025f81905260146020525f516020614bd85f395f51905f52546001600160a01b031633146120855780336040516308b0697360e31b8152600401610da3929190614a4d565b61208d6136a7565b6001600160a01b0383166120b45760405163d92e233d60e01b815260040160405180910390fd5b815f036120d457604051631f2a200560e01b815260040160405180910390fd5b600a5482111561210557600a5460405163502b4f5560e01b8152610da3918491600401918252602082015260400190565b81600a5f8282546121169190614a3a565b9091555050600a546040516001600160a01b038516917fdeb5099d7943aa2b4c1142e5d53d2f7636aa8f7bd130ec79816f151572bcdf459161216091868252602082015260400190565b60405180910390a25f836001600160a01b0316836040515f6040518083038185875af1925050503d805f81146121b1576040519150601f19603f3d011682016040523d82523d5f602084013e6121b6565b606091505b50509050806121d857604051630db2c7f160e31b815260040160405180910390fd5b50611fb260015f516020614bf85f395f51905f5255565b6002546060905f816001600160401b0381111561220e5761220e614152565b604051908082528060200260200182016040528015612237578160200160208202803683370190505b5090505f805b838110156122d6575f600282815481106122595761225961499e565b5f91825260208220600390910201546001600160a01b031691508061227d83611944565b91509150808210156122c85782868661229581614b70565b9750815181106122a7576122a761499e565b60200260200101906001600160a01b031690816001600160a01b0316815250505b50505080600101905061223d565b50806001600160401b038111156122ef576122ef614152565b604051908082528060200260200182016040528015612318578160200160208202803683370190505b5093505f5b81811015612371578281815181106123375761233761499e565b60200260200101518582815181106123515761235161499e565b6001600160a01b039092166020928302919091019091015260010161231d565b5050505090565b80158061238757506008548114155b156123a85760405163caf3f9c560e01b815260048101829052602401610da3565b5f818152600b602052604090206001600282015460ff1660048111156123d0576123d0614698565b146123fb57600281015460405163351c595b60e21b8152610da391849160ff9091169060040161498a565b60048101546001600160401b0316421161243c5760048181015460405163bd5145db60e01b81526001600160401b0390911691810191909152602401610da3565b60055462010000900460ff161561246657604051636b64897360e11b815260040160405180910390fd5b6005805462ff0000191662010000179055600682905560018101546004820154604080516001600160401b03909216825233602083015284917fc383a30b7167fb0cec47e0178c71add18d070527d69b7ada910bc5d2ca57cb03910160405180910390a360405182907f14a94dbc2f7e9418dbda76b366e946fd5e17923e5cc43d07703095c162035b97905f90a25050565b60025f81905260146020525f516020614bd85f395f51905f52546001600160a01b0316331461253e5780336040516308b0697360e31b8152600401610da3929190614a4d565b6125466136a7565b6001600160a01b03831661256d5760405163d92e233d60e01b815260040160405180910390fd5b815f0361258d57604051631f2a200560e01b815260040160405180910390fd5b6125988484846138af565b826001600160a01b0316846001600160a01b03167f35325b58b52583a05e1085a13763f4b3400154b793dedbac7371ee26a8940043846040516125dd91815260200190565b60405180910390a36125fb60015f516020614bf85f395f51905f5255565b50505050565b604080516101a080820183525f8083526020808401829052838501829052606084018290526080840182905260a0840182905260c0840182905260e0840182905261010084018290526101208401829052610140840182905261016084018290526101808401829052858252600b8152908490208451928301855280546001600160a01b03168352600181015491830191909152600281015492939192909183019060ff1660048111156126b7576126b7614698565b60048111156126c8576126c8614698565b815260028201546101008082046001600160401b039081166020850152600160481b830463ffffffff9081166040860152600160681b840481166060860152600160881b840460ff166080860152600160901b8404811660a0860152600160b01b90930490921660c0840152600384015460e0840152600484015491821690830152600160401b90046001600160a01b03166101208201526005909101546101409091015292915050565b606060038054806020026020016040519081016040528092919081815260200182805480156127ea57602002820191905f5260205f20905f905b82829054906101000a900463ffffffff1663ffffffff16815260200190600401906020826003010492830192600103820291508084116127ad5790505b5050505050905090565b604080517f809a07f04c081546c46c909b38ffdb0751324657122fa0940398141fdcd92cda60208201526001600160a01b038516918101919091527f00000000000000000000000000000000000000000000000000000000000000006060820152608081018390526001600160401b03821660a08201525f9061288f9060c00160405160208183030381529060405280519060200120613a14565b90505b9392505050565b60025f81905260146020525f516020614bd85f395f51905f52546001600160a01b031633146128df5780336040516308b0697360e31b8152600401610da3929190614a4d565b6128e76136a7565b600260055460ff16600281111561290057612900614698565b1461292a57600554604051635649f63b60e01b8152610da39160029160ff90911690600401614a72565b6001600160a01b0382166129515760405163d92e233d60e01b815260040160405180910390fd5b6001600160a01b0383165f9081526004602052604081205490819003612995576040516340d1d8df60e11b81526001600160a01b0385166004820152602401610da3565b5f6129a1600183614a3a565b90505f600382815481106129b7576129b761499e565b5f918252602090912060088204015460079091166004026101000a900463ffffffff1690508015806129f657505f8281526010602052604090205460ff165b15612a1f57604051634b90c98b60e11b81526001600160a01b0387166004820152602401610da3565b5f60028381548110612a3357612a3361499e565b905f5260205f209060030201600101548263ffffffff16612a549190614aaf565b5f848152601060205260409020805460ff191660011790559050612a798787836138af565b6040805163ffffffff84168152602081018390526001600160a01b0380891692908a169160ff8716917f0863fb53a6d2ae4d1400fea3f790c000cac5167a4559a30527052c2358514908910160405180910390a450505050611fb260015f516020614bf85f395f51905f5255565b6001600160a01b0381165f908152600460205260408120548190808203612b1357505f93849350915050565b6001612b1f8183614a3a565b9250925050915091565b5f612b32613a40565b905090565b5f612b406136a7565b600160055460ff166002811115612b5957612b59614698565b14612b8357600554604051635649f63b60e01b8152610da39160019160ff90911690600401614a72565b600554610100900460ff1615612bac5760405163aecec3c160e01b815260040160405180910390fd5b60055462010000900460ff1615612bd657604051637a28f65d60e11b815260040160405180910390fd5b7f00000000000000000000000000000000000000000000000000000000000000006001600160401b03164210612c1f57604051635f16a4d960e11b815260040160405180910390fd5b60085415612c4657600854604051633ac1a21b60e11b8152600401610da391815260200190565b600754600160401b900463ffffffff165f03612c75576040516352df9fe560e01b815260040160405180910390fd5b6007546001600160401b03878116911614612cba57600754604051637cc6110960e11b81526001600160401b0380891660048301529091166024820152604401610da3565b335f818152600d602052604090205463ffffffff7f00000000000000000000000000000000000000000000000000000000000000008116911610612d1c576040516368d6653160e11b81526001600160a01b0382166004820152602401610da3565b846001600160401b0316421115612d5157604051631f44372f60e11b81526001600160401b0386166004820152602401610da3565b6001600160a01b0381165f908152600e6020908152604080832089845290915290205460ff1615612da757604051633a42b7b560e21b81526001600160a01b038216600482015260248101879052604401610da3565b612db48187878787613b69565b612dbc613c33565b5f7f00000000000000000000000000000000000000000000000000000000000000006001600160a01b031663ddca3f436040518163ffffffff1660e01b8152600401602060405180830381865afa158015612e19573d5f5f3e3d5ffd5b505050506040513d601f19601f82011682018060405250810190612e3d9190614a98565b9050600a54811115612e7057600a5460405163502b4f5560e01b8152610da3918391600401918252602082015260400190565b80600a5f828254612e819190614a3a565b90915550506001600160a01b0382165f818152600e602090815260408083208b84528252808320805460ff19166001908117909155938352600d90915281208054909190612ed690849063ffffffff16614b88565b92506101000a81548163ffffffff021916908363ffffffff16021790555060095f8154612f0290614b70565b9182905550600881905592505f612f397f000000000000000000000000000000000000000000000000000000000000000042614ba4565b5f858152600b6020908152604080832080546001600160a01b0319166001600160a01b038916908117825560028201805460ff198116600190811783556007805468ffffffffffffffffff1984166101006001600160401b03928316029081178417865591546cffffffffffffffffffffffffff199094166cffffffff0000000000000000001990921691909117600160401b90930463ffffffff16600160481b0292909217811790925560048401805467ffffffffffffffff1916918916919091179055908552600c8452918420805492830181558452919092209091018690559091507f00000000000000000000000000000000000000000000000000000000000000001561304e5761304e8585613cb1565b5f7f00000000000000000000000000000000000000000000000000000000000000006001600160a01b031663f8413b07856040518263ffffffff1660e01b815260040160206040518083038185885af11580156130ad573d5f5f3e3d5ffd5b50505050506040513d601f19601f820116820180604052508101906130d29190614a98565b905080826001018190555085856001600160a01b03167f8ae2322ea2c798eaf16e76da214417e167d403a9b6b511b8e038d32b59eb2c268c60405161311991815260200190565b60405180910390a3857fe31cfe740e0d45c65ca9bcde5bc7782589568199ba96d23e2f41d692d217fc8f85600a5460405161315e929190918252602082015260400190565b60405180910390a260028201546040805161010083046001600160401b039081168252600160481b90930463ffffffff1660208201529185169082015281906001600160a01b0387169088907f493036a081387ccaac8b68ac8e02f41d5eb863439be9a2876bd4a198f4a54aeb9060600160405180910390a450505050506131f260015f516020614bf85f395f51905f5255565b95945050505050565b60606002805480602002602001604051908101604052809291908181526020015f905b82821015613278575f848152602090819020604080516060810182526003860290920180546001600160a01b031683526001808201548486015260029091015463ffffffff1691830191909152908352909201910161321e565b50505050905090565b5f80805260146020527f4f26c3876aa9f4b92579780beea1161a61f87ebf1ec6ee865b299e447ecba99c546001600160a01b031633146132d85780336040516308b0697360e31b8152600401610da3929190614a4d565b5f60055460ff1660028111156132f0576132f0614698565b1461331957600554604051635649f63b60e01b8152610da3915f9160ff90911690600401614a72565b7f00000000000000000000000000000000000000000000000000000000000000006001600160401b0316421061336257604051635f16a4d960e11b815260040160405180910390fd5b6002545f5b8181101561345d575f600282815481106133835761338361499e565b5f9182526020822060016003909202019081015460028201549193506133ae9163ffffffff16614aaf565b82546040516370a0823160e01b81523060048201529192505f916001600160a01b03909116906370a0823190602401602060405180830381865afa1580156133f8573d5f5f3e3d5ffd5b505050506040513d601f19601f8201168201806040525081019061341c9190614a98565b90508181101561344f57825460405163f589588b60e01b8152610da3916001600160a01b03169084908490600401614ac6565b505050806001019050613367565b5060058054600160ff19909116179055600754604080516001600160401b038084168252600160401b90930463ffffffff1660208201524290921682820152517f06fbdb7302fd73f3f13deac27c679d875d4deca7321de53f0d344e7c7ca105689181900360600190a15050565b5f6014816002611428565b5f815f036134f757604051631929b88360e21b815260040160405180910390fd5b5f82835f038161350957613509614bc3565b0690505b8084101561354057604080516020810186905201604051602081830303815290604052805190602001205f1c935061350d565b82848161354f5761354f614bc3565b06949350505050565b81515f908190815b818110156135af5785818151811061357a5761357a61499e565b602002602001015163ffffffff16836135939190614a27565b9250848311156135a7579250611327915050565b600101613560565b506040516394666f0d60e01b81526004810185905260248101839052604401610da3565b5f818152600b60209081526040918290206004810154815460028301546005840154600754875160ff600160881b850416815263ffffffff600160901b8504811698820198909852600160481b84048816818a0152600160681b84048816606082015260808101929092526001600160401b031660a0820152600160b01b90910490941660c0850152935191936001600160a01b03600160401b90920482169391169185917f2e1dfce7a9dbe82df26ff251a76485162f00dc61b4ae42cf97ab4b97c0e92967919081900360e00190a45050565b6136af613ea6565b60025f516020614bf85f395f51905f5255565b6136cf8383836001613ed7565b611fb257604051635274afe760e01b81526001600160a01b0384166004820152602401610da3565b5f60145f84600281111561370d5761370d614698565b600281111561371e5761371e614698565b815260208101919091526040015f908120546001600160a01b03169150829060149085600281111561375257613752614698565b600281111561376357613763614698565b81526020019081526020015f205f6101000a8154816001600160a01b0302191690836001600160a01b0316021790555060155f8460028111156137a8576137a8614698565b60028111156137b9576137b9614698565b815260208101919091526040015f2080546001600160a01b03191690556001600160a01b038281169082168460028111156137f6576137f6614698565b6040517f796d9fd27d307e851f66684ea6fe5e98600f0d922d136a5717ae5949892cfcf7905f90a4505050565b613831848484846001613f39565b6125fb57604051635274afe760e01b81526001600160a01b0385166004820152602401610da3565b6060612b327f0000000000000000000000000000000000000000000000000000000000000000613fa6565b6060612b327f0000000000000000000000000000000000000000000000000000000000000000613fa6565b5f6138b9846119c0565b6040516370a0823160e01b81523060048201529091505f906001600160a01b038616906370a0823190602401602060405180830381865afa158015613900573d5f5f3e3d5ffd5b505050506040513d601f19601f820116820180604052508101906139249190614a98565b90505f828211613934575f61393e565b61393e8383614a3a565b9050808411156139665785848260405162ea37cb60e21b8152600401610da393929190614ac6565b61397a6001600160a01b03871686866136c2565b6040516370a0823160e01b815230600482015283906001600160a01b038816906370a0823190602401602060405180830381865afa1580156139be573d5f5f3e3d5ffd5b505050506040513d601f19601f820116820180604052508101906139e29190614a98565b1015613a0c576040516364389c8160e01b81526001600160a01b0387166004820152602401610da3565b505050505050565b5f611327613a20613a40565b8360405161190160f01b8152600281019290925260228201526042902090565b5f306001600160a01b037f000000000000000000000000000000000000000000000000000000000000000016148015613a9857507f000000000000000000000000000000000000000000000000000000000000000046145b15613ac257507f000000000000000000000000000000000000000000000000000000000000000090565b612b32604080517f8b73c3c69bb8fe3d512ecc4cf759cc79239f7b179b0ffacaa9a75d522b39400f60208201527f0000000000000000000000000000000000000000000000000000000000000000918101919091527f000000000000000000000000000000000000000000000000000000000000000060608201524660808201523060a08201525f9060c00160405160208183030381529060405280519060200120905090565b5f5f613bb4613b798888886127f4565b85858080601f0160208091040260200160405190810160405280939291908181526020018383808284375f92019190915250613fe392505050565b5090925090505f816003811115613bcd57613bcd614698565b141580613c0c57507f00000000000000000000000000000000000000000000000000000000000000006001600160a01b0316826001600160a01b031614155b15613c2a57604051638baa579f60e01b815260040160405180910390fd5b50505050505050565b6002545f5b81811015611d4b575f60028281548110613c5457613c5461499e565b5f91825260208220600390910201546001600160a01b0316915080613c7883611944565b9150915080821015613ca3578281836040516312997aa560e01b8152600401610da393929190614ac6565b505050806001019050613c38565b601180547f0000000000000000000000000000000000000000000000000000000000000000917f0000000000000000000000000000000000000000000000000000000000000000918391905f90613d09908490614a27565b925050819055508160135f828254613d219190614a27565b90915550506040516370a0823160e01b81523060048201525f906001600160a01b038316906370a0823190602401602060405180830381865afa158015613d6a573d5f5f3e3d5ffd5b505050506040513d601f19601f82011682018060405250810190613d8e9190614a98565b9050613da56001600160a01b038316853086613823565b6040516370a0823160e01b81523060048201525f906001600160a01b038416906370a0823190602401602060405180830381865afa158015613de9573d5f5f3e3d5ffd5b505050506040513d601f19601f82011682018060405250810190613e0d9190614a98565b90505f828211613e1d575f613e27565b613e278383614a3a565b9050848114613e4f57838582604051635cd2fb0160e01b8152600401610da393929190614ac6565b836001600160a01b0316866001600160a01b0316887f7075782fc2da17b3e755bcc87614a0fd9abb4a8e8255eb7ad2ff1a74ebb7ee7088604051613e9591815260200190565b60405180910390a450505050505050565b5f516020614bf85f395f51905f5254600203613ed557604051633ee5aeb560e01b815260040160405180910390fd5b565b60405163a9059cbb60e01b5f8181526001600160a01b038616600452602485905291602083604481808b5af1925060015f51148316613f2d578383151615613f21573d5f823e3d81fd5b5f873b113d1516831692505b60405250949350505050565b6040516323b872dd60e01b5f8181526001600160a01b038781166004528616602452604485905291602083606481808c5af1925060015f51148316613f95578383151615613f89573d5f823e3d81fd5b5f883b113d1516831692505b604052505f60605295945050505050565b60605f613fb28361402c565b6040805160208082528183019092529192505f91906020820181803683375050509182525060208101929092525090565b5f5f5f835160410361401a576020840151604085015160608601515f1a61400c88828585614053565b955095509550505050614025565b505081515f91506002905b9250925092565b5f60ff8216601f81111561132757604051632cd44ac360e21b815260040160405180910390fd5b5f80807f7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a084111561408c57505f91506003905082614111565b604080515f808252602082018084528a905260ff891692820192909252606081018790526080810186905260019060a0016020604051602081039080840390855afa1580156140dd573d5f5f3e3d5ffd5b5050604051601f1901519150506001600160a01b03811661410857505f925060019150829050614111565b92505f91508190505b9450945094915050565b5f6020828403121561412b575f5ffd5b5035919050565b5f5f60408385031215614143575f5ffd5b50508035926020909101359150565b634e487b7160e01b5f52604160045260245ffd5b604051606081016001600160401b038111828210171561418857614188614152565b60405290565b60405161014081016001600160401b038111828210171561418857614188614152565b604051601f8201601f191681016001600160401b03811182821017156141d9576141d9614152565b604052919050565b5f6001600160401b038211156141f9576141f9614152565b5060051b60200190565b803563ffffffff81168114614216575f5ffd5b919050565b5f5f6040838503121561422c575f5ffd5b82356001600160401b03811115614241575f5ffd5b8301601f81018513614251575f5ffd5b803561426461425f826141e1565b6141b1565b8082825260208201915060208360051b850101925087831115614285575f5ffd5b6020840193505b828410156142ae5761429d84614203565b82526020938401939091019061428c565b976020969096013596505050505050565b803560038110614216575f5ffd5b6001600160a01b03811681146115ef575f5ffd5b8035614216816142cd565b5f5f604083850312156142fd575f5ffd5b614306836142bf565b91506020830135614316816142cd565b809150509250929050565b5f5f60408385031215614332575f5ffd5b823561433d816142cd565b946020939093013593505050565b5f6020828403121561435b575f5ffd5b8135612892816142cd565b5f8151808452602084019350602083015f5b82811015614396578151865260209586019590910190600101614378565b5093949350505050565b602081525f6113246020830184614366565b5f602082840312156143c2575f5ffd5b611324826142bf565b5f81518084528060208401602086015e5f602082860101526020601f19601f83011685010191505092915050565b60ff60f81b8816815260e060208201525f61441760e08301896143cb565b828103604084015261442981896143cb565b606084018890526001600160a01b038716608085015260a0840186905283810360c0850152905061445a8185614366565b9a9950505050505050505050565b80356001600160401b0381168114614216575f5ffd5b5f82601f83011261448d575f5ffd5b813561449b61425f826141e1565b808282526020820191506020606084028601019250858311156144bc575f5ffd5b602085015b8381101561451857606081880312156144d8575f5ffd5b6144e0614166565b81356144eb816142cd565b81526020828101359082015261450360408301614203565b604082015283526020909201916060016144c1565b5095945050505050565b5f5f828403610160811215614535575f5ffd5b610140811215614543575f5ffd5b5061454c61418e565b8335815261455c602085016142e1565b602082015260408481013590820152614577606085016142e1565b6060820152614588608085016142e1565b608082015261459960a08501614203565b60a08201526145aa60c08501614468565b60c08201526145bb60e08501614468565b60e08201526145cd61010085016142e1565b610100820152610120848101359082015291506101408301356001600160401b038111156145f9575f5ffd5b6146058582860161447e565b9150509250929050565b602080825282518282018190525f918401906040840190835b8181101561464f5783516001600160a01b0316835260209384019390920191600101614628565b509095945050505050565b5f5f5f6060848603121561466c575f5ffd5b8335614677816142cd565b92506020840135614687816142cd565b929592945050506040919091013590565b634e487b7160e01b5f52602160045260245ffd5b600581106146bc576146bc614698565b9052565b81516001600160a01b031681526101a081016020830151602083015260408301516146ee60408401826146ac565b50606083015161470960608401826001600160401b03169052565b506080830151614721608084018263ffffffff169052565b5060a083015161473960a084018263ffffffff169052565b5060c083015161474e60c084018260ff169052565b5060e083015161476660e084018263ffffffff169052565b5061010083015161478061010084018263ffffffff169052565b506101208301516101208301526101408301516147a96101408401826001600160401b03169052565b506101608301516147c66101608401826001600160a01b03169052565b5061018092830151919092015290565b600381106115ef576115ef614698565b602081016147f3836147d6565b91905290565b602080825282518282018190525f918401906040840190835b8181101561464f57835163ffffffff16835260209384019390920191600101614812565b5f5f5f60608486031215614848575f5ffd5b8335614853816142cd565b92506020840135915061486860408501614468565b90509250925092565b5f5f60408385031215614882575f5ffd5b8235614306816142cd565b5f5f5f5f5f608086880312156148a1575f5ffd5b6148aa86614468565b9450602086013593506148bf60408701614468565b925060608601356001600160401b038111156148d9575f5ffd5b8601601f810188136148e9575f5ffd5b80356001600160401b038111156148fe575f5ffd5b88602082840101111561490f575f5ffd5b959894975092955050506020019190565b5f8151808452602084019350602083015f5b8281101561439657815180516001600160a01b031687526020808201518189015260409182015163ffffffff169188019190915260609096019590910190600101614932565b602081525f6113246020830184614920565b8281526040810161289260208301846146ac565b634e487b7160e01b5f52603260045260245ffd5b634e487b7160e01b5f52601160045260245ffd5b63ffffffff8281168282160390811115611327576113276149b2565b5f6001600160401b0382166001600160401b038103614a0357614a036149b2565b60010192915050565b5f63ffffffff821663ffffffff8103614a0357614a036149b2565b80820180821115611327576113276149b2565b81810381811115611327576113276149b2565b60408101614a5a846147d6565b9281526001600160a01b039190911660209091015290565b60408101614a7f846147d6565b838252614a8b836147d6565b8260208301529392505050565b5f60208284031215614aa8575f5ffd5b5051919050565b8082028115828204841417611327576113276149b2565b6001600160a01b039390931683526020830191909152604082015260600190565b8b81526001600160a01b038b81166020830152604082018b905289811660608301528816608082015263ffffffff871660a08201526001600160401b0386811660c0830152851660e08201526101606101008201525f614b4b610160830186614920565b6001600160a01b03949094166101208301525061014001529998505050505050505050565b5f60018201614b8157614b816149b2565b5060010190565b63ffffffff8181168382160190811115611327576113276149b2565b6001600160401b038181168382160190811115611327576113276149b2565b634e487b7160e01b5f52601260045260245ffdfea1930aa930426c54c34daad2b9ada7c5d0ef0c96078a3c5bb79f6fa6602c4a7a9b779b17422d0df92223018b32b4d1fa46e071723d6817e2486d003becc55f00" as const;

export const inkSpinEntropyAbi = [
  {
    "type": "constructor",
    "inputs": [
      {
        "name": "chainHead",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "chainLength_",
        "type": "uint64",
        "internalType": "uint64"
      },
      {
        "name": "fee_",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "admin_",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "HISTORY",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "HISTORY_WINDOW",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "IS_MOCK",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "pure"
  },
  {
    "type": "function",
    "name": "PROVIDER_KIND",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "string",
        "internalType": "string"
      }
    ],
    "stateMutability": "pure"
  },
  {
    "type": "function",
    "name": "admin",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "bindConsumer",
    "inputs": [
      {
        "name": "machine",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "chainLength",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "commitment",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "computeWord",
    "inputs": [
      {
        "name": "secret",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "blockHash",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "consumer_",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "chainId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "provider",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "pure"
  },
  {
    "type": "function",
    "name": "consumer",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "fee",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "getRequest",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "consumer_",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "blockNumber",
        "type": "uint64",
        "internalType": "uint64"
      },
      {
        "name": "pinnedHash",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "fulfilled",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "nextRequestId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "pin",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "pinWindow",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "requestRandomness",
    "inputs": [],
    "outputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "payable"
  },
  {
    "type": "function",
    "name": "reveal",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "secret",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "revealedCount",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "withdrawFees",
    "inputs": [
      {
        "name": "to",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "event",
    "name": "Committed",
    "inputs": [
      {
        "name": "head",
        "type": "bytes32",
        "indexed": true,
        "internalType": "bytes32"
      },
      {
        "name": "length",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "ConsumerBound",
    "inputs": [
      {
        "name": "consumer",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "FeesWithdrawn",
    "inputs": [
      {
        "name": "to",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Pinned",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "blockHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Requested",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "consumer",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "blockNumber",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Revealed",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "secret",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "blockHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "word",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "error",
    "name": "BlockhashUnavailable",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "ChainExhausted",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ConsumerAlreadyBound",
    "inputs": [
      {
        "name": "consumer",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "EthTransferFailed",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidChain",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidSecret",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NotAContract",
    "inputs": [
      {
        "name": "account",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "NotAdmin",
    "inputs": [
      {
        "name": "caller",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "NotConsumer",
    "inputs": [
      {
        "name": "caller",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "OutOfOrder",
    "inputs": [
      {
        "name": "expectedRequestId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "ReentrancyGuardReentrantCall",
    "inputs": []
  },
  {
    "type": "error",
    "name": "UnknownRequest",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "WrongFee",
    "inputs": [
      {
        "name": "expected",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "sent",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "ZeroAddress",
    "inputs": []
  }
] as const;

export const inkSpinEntropyBytecode = "0x60e06040526001600355348015610014575f5ffd5b5060405161102b38038061102b83398101604081905261003391610113565b60017f9b779b17422d0df92223018b32b4d1fa46e071723d6817e2486d003becc55f00556001600160a01b03811661007e5760405163d92e233d60e01b815260040160405180910390fd5b6001600160401b0383161580610092575083155b156100b05760405163057f3fa760e51b815260040160405180910390fd5b5f8490556001600160401b03831660a081905260c08390526001600160a01b03821660805260405190815284907fd0dfbedc2bd51f16d0522a630c85cf42ee4a587c2d98e68a568d721d0044fa329060200160405180910390a250505050610172565b5f5f5f5f60808587031215610126575f5ffd5b845160208601519094506001600160401b0381168114610144575f5ffd5b6040860151606087015191945092506001600160a01b0381168114610167575f5ffd5b939692955090935050565b60805160a05160c051610e6c6101bf5f395f81816103ba01528181610953015261098701525f81816101b801526109c801525f81816104140152818161044901526108040152610e6c5ff3fe608060405260043610610110575f3560e01c80639b1733b31161009d578063c58343ef11610062578063c58343ef14610319578063ddca3f43146103a9578063e73e4fcc146103dc578063f8413b07146103fb578063f851a44014610403575f5ffd5b80639b1733b31461026a578063adf54cce14610289578063b2e8ef1a146102c6578063b4fd7296146102e5578063bbd78e9314610304575f5ffd5b80634036778f116100e35780634036778f146101f357806347e839121461021257806352ca66ce1461022c5780635892f9be146102405780636a84a98514610255575f5ffd5b80631303a48414610114578063164e68de1461013b5780631b2c52621461015c578063219ee89c146101a7575b5f5ffd5b34801561011f575f5ffd5b506101285f5481565b6040519081526020015b60405180910390f35b348015610146575f5ffd5b5061015a610155366004610d04565b610436565b005b348015610167575f5ffd5b50604080518082018252601881527f696e6b7370696e2d636f6d6d69742d72657665616c2d76310000000000000000602082015290516101329190610d24565b3480156101b2575f5ffd5b506101da7f000000000000000000000000000000000000000000000000000000000000000081565b60405167ffffffffffffffff9091168152602001610132565b3480156101fe575f5ffd5b5061015a61020d366004610d59565b610580565b34801561021d575f5ffd5b506040515f8152602001610132565b348015610237575f5ffd5b50610128610733565b34801561024b575f5ffd5b50610128611fff81565b348015610260575f5ffd5b5061012860035481565b348015610275575f5ffd5b50610128610284366004610d79565b61075b565b348015610294575f5ffd5b506102ae71f90827f1c53a10cb7a02335b17532000293581565b6040516001600160a01b039091168152602001610132565b3480156102d1575f5ffd5b5061015a6102e0366004610dcd565b6107b2565b3480156102f0575f5ffd5b506001546102ae906001600160a01b031681565b34801561030f575f5ffd5b5061012860025481565b348015610324575f5ffd5b50610374610333366004610dcd565b5f908152600460205260409020805460018201546002909201546001600160a01b03821693600160a01b90920467ffffffffffffffff16929160ff90911690565b604080516001600160a01b03909516855267ffffffffffffffff90931660208501529183015215156060820152608001610132565b3480156103b4575f5ffd5b506101287f000000000000000000000000000000000000000000000000000000000000000081565b3480156103e7575f5ffd5b5061015a6103f6366004610d04565b6107f9565b610128610922565b34801561040e575f5ffd5b506102ae7f000000000000000000000000000000000000000000000000000000000000000081565b61043e610ad7565b336001600160a01b037f0000000000000000000000000000000000000000000000000000000000000000161461048e57604051630bd4212160e11b81523360048201526024015b60405180910390fd5b6001600160a01b0381166104b55760405163d92e233d60e01b815260040160405180910390fd5b60405147808252906001600160a01b038316907fc0819c13be868895eb93e40eaceb96de976442fa1d404e5c55f14bb65a8c489a9060200160405180910390a25f826001600160a01b0316826040515f6040518083038185875af1925050503d805f811461053e576040519150601f19603f3d011682016040523d82523d5f602084013e610543565b606091505b505090508061056557604051630db2c7f160e31b815260040160405180910390fd5b505061057d60015f516020610e4c5f395f51905f5255565b50565b610588610ad7565b5f60025460016105989190610df8565b90508083146105c4576040516330440fc960e11b81526004810182905260248101849052604401610485565b5f83815260046020526040902080546001600160a01b0316806105fd57604051631f79bbe760e01b815260048101869052602401610485565b5f54604080516020810187905201604051602081830303815290604052805190602001201461063f5760405163abab6bd760e01b815260040160405180910390fd5b5f61064a8684610af2565b90505f61065b86838986463061075b565b5f8790556002858101805460ff19166001179055869055604080518881526020810185905290810182905290915087907fa9201c19708252c87a5f2e75fbbbc50d085135c5cbc5d261473b0326c0f5aceb9060600160405180910390a260405163034ad12960e11b815260048101889052602481018290526001600160a01b03841690630695a252906044015f604051808303815f87803b1580156106fe575f5ffd5b505af1158015610710573d5f5f3e3d5ffd5b50505050505050505061072f60015f516020610e4c5f395f51905f5255565b5050565b5f71f90827f1c53a10cb7a02335b1753200029353b156107545750611fff90565b5061010090565b604080516020808201989098528082019690965260608601949094526001600160a01b03928316608086015260a08501919091521660c0808401919091528151808403909101815260e09092019052805191012090565b5f81815260046020526040902080546001600160a01b03166107ea57604051631f79bbe760e01b815260048101839052602401610485565b6107f48282610af2565b505050565b336001600160a01b037f0000000000000000000000000000000000000000000000000000000000000000161461084457604051630bd4212160e11b8152336004820152602401610485565b6001546001600160a01b03161561087d5760015460405163e1eeddad60e01b81526001600160a01b039091166004820152602401610485565b6001600160a01b0381166108a45760405163d92e233d60e01b815260040160405180910390fd5b806001600160a01b03163b5f036108d9576040516322a2d07b60e21b81526001600160a01b0382166004820152602401610485565b600180546001600160a01b0319166001600160a01b0383169081179091556040517f4797ce912808e2e98dd607b96d5511f64249c8e8f34f082033a0b8cc163fc46c905f90a250565b6001545f906001600160a01b03163314610951576040516316f28f7960e21b8152336004820152602401610485565b7f000000000000000000000000000000000000000000000000000000000000000034146109b9576040516323b18f5f60e01b81527f00000000000000000000000000000000000000000000000000000000000000006004820152346024820152604401610485565b5060035467ffffffffffffffff7f000000000000000000000000000000000000000000000000000000000000000016811115610a085760405163808a06c360e01b815260040160405180910390fd5b610a13816001610df8565b600355604080516080810182523380825267ffffffffffffffff43811660208085018281525f868801818152606088018281528a83526004855291899020975188549351909616600160a01b026001600160e01b03199093166001600160a01b03909616959095179190911786559251600186015591516002909401805494151560ff199095169490941790935592519182529183917fe48714d3cf4677c2a441d4ebbf12c3838967465163ac56d1330afd0414b59f78910160405180910390a390565b610adf610bbb565b60025f516020610e4c5f395f51905f5255565b600181015480610bb55781545f90610b1c90600160a01b900467ffffffffffffffff166001610df8565b9050804311610b4157604051634aad959160e01b815260048101859052602401610485565b8040915081610b5657610b5381610bec565b91505b81610b7757604051634aad959160e01b815260048101859052602401610485565b6001830182905560405182815284907f5eff5d82ee14d021c3f8507d909b5ab2f7a4703fe206447c6f08eb6405f395379060200160405180910390a2505b92915050565b5f516020610e4c5f395f51905f5254600203610bea57604051633ee5aeb560e01b815260040160405180910390fd5b565b5f71f90827f1c53a10cb7a02335b1753200029353b1580610c175750611fff610c158343610e0b565b115b15610c2357505f919050565b5f5f71f90827f1c53a10cb7a02335b1753200029356001600160a01b031684604051602001610c5491815260200190565b60408051601f1981840301815290829052610c6e91610e1e565b5f60405180830381855afa9150503d805f8114610ca6576040519150601f19603f3d011682016040523d82523d5f602084013e610cab565b606091505b5091509150811580610cbf57508051602014155b15610ccd57505f9392505050565b80806020019051810190610ce19190610e34565b949350505050565b80356001600160a01b0381168114610cff575f5ffd5b919050565b5f60208284031215610d14575f5ffd5b610d1d82610ce9565b9392505050565b602081525f82518060208401528060208501604085015e5f604082850101526040601f19601f83011684010191505092915050565b5f5f60408385031215610d6a575f5ffd5b50508035926020909101359150565b5f5f5f5f5f5f60c08789031215610d8e575f5ffd5b863595506020870135945060408701359350610dac60608801610ce9565b925060808701359150610dc160a08801610ce9565b90509295509295509295565b5f60208284031215610ddd575f5ffd5b5035919050565b634e487b7160e01b5f52601160045260245ffd5b80820180821115610bb557610bb5610de4565b81810381811115610bb557610bb5610de4565b5f82518060208501845e5f920191825250919050565b5f60208284031215610e44575f5ffd5b505191905056fe9b779b17422d0df92223018b32b4d1fa46e071723d6817e2486d003becc55f00" as const;

export const inkSpinPoolAbi = [
  {
    "type": "constructor",
    "inputs": [
      {
        "name": "random_",
        "type": "address",
        "internalType": "contract InkSpinRandom"
      },
      {
        "name": "owner_",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "eligibilitySigner_",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "receive",
    "stateMutability": "payable"
  },
  {
    "type": "function",
    "name": "MAX_PRIZES",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "MAX_SPINS_PER_TX",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint8",
        "internalType": "uint8"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "SPIN_AUTHORIZATION_TYPEHASH",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "acceptOwnership",
    "inputs": [],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "authorizationDigest",
    "inputs": [
      {
        "name": "player",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "expiry",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "claimOwed",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "configHash",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "currentPrizes",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "tuple[]",
        "internalType": "struct InkSpinPool.Prize[]",
        "components": [
          {
            "name": "token",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "weight",
            "type": "uint96",
            "internalType": "uint96"
          },
          {
            "name": "rarity",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "amount",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "domainSeparator",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "eip712Domain",
    "inputs": [],
    "outputs": [
      {
        "name": "fields",
        "type": "bytes1",
        "internalType": "bytes1"
      },
      {
        "name": "name",
        "type": "string",
        "internalType": "string"
      },
      {
        "name": "version",
        "type": "string",
        "internalType": "string"
      },
      {
        "name": "chainId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "verifyingContract",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "salt",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "extensions",
        "type": "uint256[]",
        "internalType": "uint256[]"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "eligibilitySigner",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "escrowed",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "freeStock",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "fund",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "nonceUsed",
    "inputs": [
      {
        "name": "player",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "outstandingPulls",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "owed",
    "inputs": [
      {
        "name": "player",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "owner",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "paused",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "pendingOwner",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "pickPrize",
    "inputs": [
      {
        "name": "version_",
        "type": "uint32",
        "internalType": "uint32"
      },
      {
        "name": "word",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "pull",
        "type": "uint8",
        "internalType": "uint8"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "price",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "prizes",
    "inputs": [
      {
        "name": "version_",
        "type": "uint32",
        "internalType": "uint32"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple[]",
        "internalType": "struct InkSpinPool.Prize[]",
        "components": [
          {
            "name": "token",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "weight",
            "type": "uint96",
            "internalType": "uint96"
          },
          {
            "name": "rarity",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "amount",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "publish",
    "inputs": [
      {
        "name": "table",
        "type": "tuple[]",
        "internalType": "struct InkSpinPool.Prize[]",
        "components": [
          {
            "name": "token",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "weight",
            "type": "uint96",
            "internalType": "uint96"
          },
          {
            "name": "rarity",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "amount",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      },
      {
        "name": "price_",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "pullsAvailable",
    "inputs": [],
    "outputs": [
      {
        "name": "n",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "random",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "contract InkSpinRandom"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "refund",
    "inputs": [
      {
        "name": "spinId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "refundable",
    "inputs": [
      {
        "name": "player",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "revenue",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "setEligibilitySigner",
    "inputs": [
      {
        "name": "signer",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "setPaused",
    "inputs": [
      {
        "name": "paused_",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "settle",
    "inputs": [
      {
        "name": "spinId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "spin",
    "inputs": [
      {
        "name": "count",
        "type": "uint8",
        "internalType": "uint8"
      },
      {
        "name": "expectedVersion",
        "type": "uint32",
        "internalType": "uint32"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "expiry",
        "type": "uint64",
        "internalType": "uint64"
      },
      {
        "name": "signature",
        "type": "bytes",
        "internalType": "bytes"
      }
    ],
    "outputs": [
      {
        "name": "spinId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "payable"
  },
  {
    "type": "function",
    "name": "spinCount",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "spinOf",
    "inputs": [
      {
        "name": "spinId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct InkSpinPool.Spin",
        "components": [
          {
            "name": "player",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "version",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "count",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "status",
            "type": "uint8",
            "internalType": "enum InkSpinPool.SpinStatus"
          },
          {
            "name": "requestBlock",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "requestId",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "paid",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "spinsOf",
    "inputs": [
      {
        "name": "player",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256[]",
        "internalType": "uint256[]"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "stockOf",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "tokensOf",
    "inputs": [
      {
        "name": "version_",
        "type": "uint32",
        "internalType": "uint32"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "address[]",
        "internalType": "address[]"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "totalOwed",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "totalPulls",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "totalRefundable",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "totalWeight",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "transferOwnership",
    "inputs": [
      {
        "name": "newOwner",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "version",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint32",
        "internalType": "uint32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "withdrawRefund",
    "inputs": [],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "withdrawRevenue",
    "inputs": [
      {
        "name": "to",
        "type": "address",
        "internalType": "address payable"
      },
      {
        "name": "amount",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "withdrawTokens",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "to",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "worstCase",
    "inputs": [
      {
        "name": "version_",
        "type": "uint32",
        "internalType": "uint32"
      },
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "event",
    "name": "EIP712DomainChanged",
    "inputs": [],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "EligibilitySignerSet",
    "inputs": [
      {
        "name": "signer",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Funded",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "from",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "OwedClaimed",
    "inputs": [
      {
        "name": "player",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "token",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "OwnershipTransferStarted",
    "inputs": [
      {
        "name": "owner",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "pendingOwner",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "OwnershipTransferred",
    "inputs": [
      {
        "name": "previousOwner",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "newOwner",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Paused",
    "inputs": [
      {
        "name": "paused",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Pulled",
    "inputs": [
      {
        "name": "spinId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "player",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "pull",
        "type": "uint8",
        "indexed": false,
        "internalType": "uint8"
      },
      {
        "name": "prizeIndex",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "token",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "rarity",
        "type": "uint8",
        "indexed": false,
        "internalType": "uint8"
      },
      {
        "name": "delivered",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "RefundWithdrawn",
    "inputs": [
      {
        "name": "player",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "RevenueWithdrawn",
    "inputs": [
      {
        "name": "to",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SpinRefunded",
    "inputs": [
      {
        "name": "spinId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "player",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SpinRequested",
    "inputs": [
      {
        "name": "spinId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "player",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "version",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "count",
        "type": "uint8",
        "indexed": false,
        "internalType": "uint8"
      },
      {
        "name": "paid",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "requestId",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SpinSettled",
    "inputs": [
      {
        "name": "spinId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "player",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "word",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "TablePublished",
    "inputs": [
      {
        "name": "version",
        "type": "uint32",
        "indexed": true,
        "internalType": "uint32"
      },
      {
        "name": "price",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "totalWeight",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "configHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "prizes",
        "type": "tuple[]",
        "indexed": false,
        "internalType": "struct InkSpinPool.Prize[]",
        "components": [
          {
            "name": "token",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "weight",
            "type": "uint96",
            "internalType": "uint96"
          },
          {
            "name": "rarity",
            "type": "uint8",
            "internalType": "uint8"
          },
          {
            "name": "amount",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "TokensWithdrawn",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "to",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "error",
    "name": "AuthorizationExpired",
    "inputs": [
      {
        "name": "expiry",
        "type": "uint64",
        "internalType": "uint64"
      }
    ]
  },
  {
    "type": "error",
    "name": "BadCount",
    "inputs": [
      {
        "name": "count",
        "type": "uint8",
        "internalType": "uint8"
      }
    ]
  },
  {
    "type": "error",
    "name": "BadTable",
    "inputs": []
  },
  {
    "type": "error",
    "name": "EthTransferFailed",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ExceedsFree",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "free",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "ExceedsRevenue",
    "inputs": [
      {
        "name": "amount",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "revenue",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "InsufficientStock",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "required",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "available",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "InvalidShortString",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidSignature",
    "inputs": []
  },
  {
    "type": "error",
    "name": "IsPaused",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NoTable",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NonceAlreadyUsed",
    "inputs": [
      {
        "name": "player",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "nonce",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "NotOwner",
    "inputs": [
      {
        "name": "caller",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "NotPending",
    "inputs": [
      {
        "name": "spinId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "NotPendingOwner",
    "inputs": [
      {
        "name": "caller",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "NotRefundable",
    "inputs": [
      {
        "name": "spinId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "NothingToWithdraw",
    "inputs": []
  },
  {
    "type": "error",
    "name": "RandomnessNotReady",
    "inputs": [
      {
        "name": "spinId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "ReentrancyGuardReentrantCall",
    "inputs": []
  },
  {
    "type": "error",
    "name": "SpinsInFlight",
    "inputs": [
      {
        "name": "pulls",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "StringTooLong",
    "inputs": [
      {
        "name": "str",
        "type": "string",
        "internalType": "string"
      }
    ]
  },
  {
    "type": "error",
    "name": "TransferFailed",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "UnexpectedEth",
    "inputs": []
  },
  {
    "type": "error",
    "name": "UnknownSpin",
    "inputs": [
      {
        "name": "spinId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "WrongPayment",
    "inputs": [
      {
        "name": "expected",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "sent",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "WrongVersion",
    "inputs": [
      {
        "name": "expected",
        "type": "uint32",
        "internalType": "uint32"
      },
      {
        "name": "actual",
        "type": "uint32",
        "internalType": "uint32"
      }
    ]
  },
  {
    "type": "error",
    "name": "ZeroAddress",
    "inputs": []
  }
] as const;

export const inkSpinPoolBytecode = "0x610180604052348015610010575f5ffd5b50604051613b84380380613b8483398101604081905261002f9161028a565b6040518060400160405280600b81526020016a125b9ad4dc1a5b941bdbdb60aa1b815250604051806040016040528060018152602001603160f81b81525061007c8261022d60201b60201c565b610120526100898161022d565b61014052815160208084019190912060e052815190820120610100524660a05261011560e05161010051604080517f8b73c3c69bb8fe3d512ecc4cf759cc79239f7b179b0ffacaa9a75d522b39400f60208201529081019290925260608201524660808201523060a08201525f9060c00160405160208183030381529060405280519060200120905090565b60805250503060c05260017f9b779b17422d0df92223018b32b4d1fa46e071723d6817e2486d003becc55f00556001600160a01b038316158061015f57506001600160a01b038216155b8061017157506001600160a01b038116155b1561018f5760405163d92e233d60e01b815260040160405180910390fd5b6001600160a01b0380841661016052600280548483166001600160a01b031991821681179092556004805493851693909116929092179091556040515f907f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e0908290a36040516001600160a01b038216907f5922c99c5dfe0954986bfe04501d62bc39717cfa0d582bd0410c05cbe4cbe856905f90a250505061032f565b5f5f829050601f81511115610260578260405163305a27a960e01b815260040161025791906102d4565b60405180910390fd5b805161026b82610309565b179392505050565b6001600160a01b0381168114610287575f5ffd5b50565b5f5f5f6060848603121561029c575f5ffd5b83516102a781610273565b60208501519093506102b881610273565b60408501519092506102c981610273565b809150509250925092565b602081525f82518060208401528060208501604085015e5f604082850101526040601f19601f83011684010191505092915050565b80516020808301519190811015610329575f198160200360031b1b821691505b50919050565b60805160a05160c05160e051610100516101205161014051610160516137bb6103c95f395f818161029e015281816105c001528181610e4b015281816110f00152818161119d0152818161124c0152818161135201528181611c3f01528181611d00015261217a01525f61298501525f61295a01525f612d6d01525f612d4501525f612ca001525f612cca01525f612cf401526137bb5ff3fe60806040526004361061028e575f3560e01c8063798a6ca5116101555780639d79ba8a116100be578063e1f1176d11610078578063e1f1176d14610861578063e30c397814610876578063e99c30e314610895578063ee3de769146108de578063f2fde38b1461090a578063f698da2514610929575f5ffd5b80639d79ba8a146107b0578063a035b1fe146107cf578063a54edd30146107e4578063a5b214ad146107f8578063cc48a01c14610817578063d7e9ec0414610836575f5ffd5b80638da5cb5b1161010f5780638da5cb5b1461070f5780638df828001461072e57806391a9207b1461074d57806396c82e571461076257806396d2752714610777578063989662fb1461079d575f5ffd5b8063798a6ca51461064b57806379ba50971461066a5780637b1837de1461067e578063844709ad1461069d57806384b0196e146106c95780638b63c267146106f0575f5ffd5b806329cc8474116101f75780635c975abb116101b15780635c975abb146105705780635e35359e146105905780635ec01e4d146105af578063617e3da9146105e257806368ec0d991461060157806372ab84411461062c575f5ffd5b806329cc8474146104ae5780632dea805b146104c35780633e9491a2146104d85780633fa41c0c146104ed578063412d76521461050157806354fd4d5014610538575f5ffd5b80631647795e116102485780631647795e146103b057806316c38b3c146103f957806318e61a50146104185780631d3ad23d1461042d578063278ecde11461045957806328079e4a14610478575f5ffd5b806301522b1e146102e2578063018f090a1461030a578063074d4025146103295780630af849ec1461034a578063110f88741461037d578063153b1e5b14610391575f5ffd5b366102de57336001600160a01b037f000000000000000000000000000000000000000000000000000000000000000016146102dc5760405163cc43410f60e01b815260040160405180910390fd5b005b5f5ffd5b3480156102ed575f5ffd5b506102f7600a5481565b6040519081526020015b60405180910390f35b348015610315575f5ffd5b506102dc610324366004612f75565b61093d565b348015610334575f5ffd5b5061033d6109df565b6040516103019190612f90565b348015610355575f5ffd5b506102f77f955835d5c01c133ccbff9a88a1ed7a00ef2b303032cf1de29a36b9a9ba386d6d81565b348015610388575f5ffd5b506102dc610a90565b34801561039c575f5ffd5b506102dc6103ab36600461300a565b610b49565b3480156103bb575f5ffd5b506103e96103ca36600461307d565b601360209081525f928352604080842090915290825290205460ff1681565b6040519015158152602001610301565b348015610404575f5ffd5b506102dc6104133660046130b4565b610ee4565b348015610423575f5ffd5b506102f7600d5481565b348015610438575f5ffd5b5061044c6104473660046130cf565b610f69565b60405161030191906130fa565b348015610464575f5ffd5b506102dc6104733660046130cf565b611052565b348015610483575f5ffd5b506102f7610492366004613186565b601560209081525f928352604080842090915290825290205481565b3480156104b9575f5ffd5b506102f760095481565b3480156104ce575f5ffd5b506102f760085481565b3480156104e3575f5ffd5b506102f7600b5481565b3480156104f8575f5ffd5b506102f7601881565b34801561050c575f5ffd5b50600454610520906001600160a01b031681565b6040516001600160a01b039091168152602001610301565b348015610543575f5ffd5b5060045461055b90600160a81b900463ffffffff1681565b60405163ffffffff9091168152602001610301565b34801561057b575f5ffd5b506004546103e990600160a01b900460ff1681565b34801561059b575f5ffd5b506102dc6105aa3660046131bd565b611481565b3480156105ba575f5ffd5b506105207f000000000000000000000000000000000000000000000000000000000000000081565b3480156105ed575f5ffd5b506102f76105fc366004612f75565b611597565b34801561060c575f5ffd5b506102f761061b366004612f75565b60146020525f908152604090205481565b348015610637575f5ffd5b5061033d610646366004613213565b6115a7565b348015610656575f5ffd5b506102dc610665366004612f75565b611651565b348015610675575f5ffd5b506102dc611741565b348015610689575f5ffd5b506102dc61069836600461307d565b6117c5565b3480156106a8575f5ffd5b506106bc6106b7366004612f75565b6119f0565b6040516103019190613266565b3480156106d4575f5ffd5b506106dd611a59565b60405161030197969594939291906132a6565b3480156106fb575f5ffd5b506102dc61070a36600461307d565b611a9b565b34801561071a575f5ffd5b50600254610520906001600160a01b031681565b348015610739575f5ffd5b506102dc6107483660046130cf565b611ba2565b348015610758575f5ffd5b506102f7600c5481565b34801561076d575f5ffd5b506102f760065481565b348015610782575f5ffd5b5061078b600581565b60405160ff9091168152602001610301565b6102f76107ab366004613339565b611fe2565b3480156107bb575f5ffd5b506102f76107ca3660046133e1565b6123f2565b3480156107da575f5ffd5b506102f760055481565b3480156107ef575f5ffd5b506102f7612521565b348015610803575f5ffd5b506102f7610812366004612f75565b612624565b348015610822575f5ffd5b506102f761083136600461341e565b612693565b348015610841575f5ffd5b506102f7610850366004612f75565b60166020525f908152604090205481565b34801561086c575f5ffd5b506102f760075481565b348015610881575f5ffd5b50600354610520906001600160a01b031681565b3480156108a0575f5ffd5b506102f76108af366004613459565b63ffffffff82165f9081526010602090815260408083206001600160a01b038516845290915290205492915050565b3480156108e9575f5ffd5b506108fd6108f8366004613213565b612708565b6040516103019190613473565b348015610915575f5ffd5b506102dc610924366004612f75565b612777565b348015610934575f5ffd5b506102f76127f5565b6002546001600160a01b0316331461096f5760405163245aecd360e01b81523360048201526024015b60405180910390fd5b6001600160a01b0381166109965760405163d92e233d60e01b815260040160405180910390fd5b600480546001600160a01b0319166001600160a01b0383169081179091556040517f5922c99c5dfe0954986bfe04501d62bc39717cfa0d582bd0410c05cbe4cbe856905f90a250565b600454600160a81b900463ffffffff165f908152600e60209081526040808320805482518185028101850190935280835260609492939192909184015b82821015610a87575f848152602090819020604080516080810182526003860290920180546001600160a01b0381168452600160a01b90046001600160601b03168385015260018082015460ff16928401929092526002015460608301529083529092019101610a1c565b50505050905090565b610a98612803565b335f9081526014602052604081205490819003610ac857604051630686827b60e51b815260040160405180910390fd5b335f908152601460205260408120819055600c8054839290610aeb9084906134c7565b90915550610afb9050338261281e565b60405181815233907f3d97f39b86d061200a7834082f5926e58ec10fd85a9d6930f497729d5e6cc35c9060200160405180910390a250610b4760015f51602061379b5f395f51905f5255565b565b6002546001600160a01b03163314610b765760405163245aecd360e01b8152336004820152602401610966565b60095415610b9d57600954604051637b0c9ff760e01b815260040161096691815260200190565b81801580610bab5750601881115b80610bb4575081155b15610bd2576040516340da064760e01b815260040160405180910390fd5b6004545f90610bef90600160a81b900463ffffffff1660016134da565b90505f5f5b83811015610e155736878783818110610c0f57610c0f6134f6565b6080029190910191505f9050610c286020830183612f75565b6001600160a01b03161480610c515750610c456020820182612f75565b6001600160a01b03163b155b80610c725750610c67604082016020830161351e565b6001600160601b0316155b80610c7f57506060810135155b80610c9c57506003610c976060830160408401613539565b60ff16115b15610cba576040516340da064760e01b815260040160405180910390fd5b610cca604082016020830161351e565b610cdd906001600160601b031684613554565b63ffffffff85165f908152600e602090815260408220805460018101825590835291209194508291600390910201610d158282613567565b505063ffffffff84165f9081526010602090815260408220908290610d3c90850185612f75565b6001600160a01b03166001600160a01b031681526020019081526020015f20549050805f03610dbb5763ffffffff85165f908152600f6020908152604090912090610d8990840184612f75565b81546001810183555f928352602090922090910180546001600160a01b0319166001600160a01b039092169190911790555b8082606001351115610e0b5763ffffffff85165f90815260106020908152604082206060850135929091610df190860186612f75565b6001600160a01b0316815260208101919091526040015f20555b5050600101610bf4565b506004805463ffffffff60a81b1916600160a81b63ffffffff85160217905560058490556006819055604051610e7b90469030907f000000000000000000000000000000000000000000000000000000000000000090869089908c908c90602001613649565b60408051601f19818403018152908290528051602090910120600781905563ffffffff8416917f978bc45b3fcbf288c0f41fb2c408b7b17f8e9b7e932d5d6a1c8c6a0c8c5b8d3991610ed491889186918c908c9061369b565b60405180910390a2505050505050565b6002546001600160a01b03163314610f115760405163245aecd360e01b8152336004820152602401610966565b60048054821515600160a01b0260ff60a01b199091161790556040517f0e2fb031ee032dc02d8011dc50b816eb450cf856abd8261680dac74f72165bd290610f5e90831515815260200190565b60405180910390a150565b6040805160e0810182525f80825260208201819052918101829052606081018290526080810182905260a0810182905260c08101919091525f82815260116020908152604091829020825160e08101845281546001600160a01b038116825263ffffffff600160a01b8204169382019390935260ff600160c01b84048116948201949094529290916060840191600160c81b909104166003811115611010576110106130e6565b6003811115611021576110216130e6565b815260018201546001600160401b031660208201526002820154604082015260039091015460609091015292915050565b61105a612803565b5f81815260116020526040902080546001600160a01b031661109257604051633099bf0b60e01b815260048101839052602401610966565b60018154600160c81b900460ff1660038111156110b1576110b16130e6565b146110d2576040516312be5ae960e21b815260048101839052602401610966565b60028101546040516304c69f8960e21b81525f916001600160a01b037f0000000000000000000000000000000000000000000000000000000000000000169163131a7e24916111279160040190815260200190565b602060405180830381865afa158015611142573d5f5f3e3d5ffd5b505050506040513d601f19601f8201168201806040525081019061116691906136cb565b9050600181600381111561117c5761117c6130e6565b036112b0576002820154604051633ed38daf60e01b815260048101919091527f00000000000000000000000000000000000000000000000000000000000000006001600160a01b031690633ed38daf90602401602060405180830381865afa1580156111ea573d5f5f3e3d5ffd5b505050506040513d601f19601f8201168201806040525081019061120e91906136e9565b431161123057604051637ed0862160e11b815260048101849052602401610966565b60028201546040516355fc892760e01b815260048101919091527f00000000000000000000000000000000000000000000000000000000000000006001600160a01b0316906355fc8927906024015f604051808303815f87803b158015611295575f5ffd5b505af11580156112a7573d5f5f3e3d5ffd5b505050506112e5565b60038160038111156112c4576112c46130e6565b146112e557604051637ed0862160e11b815260048101849052602401610966565b815460ff60c81b1916600360c81b1780835560098054600160c01b90920460ff16915f906113149084906134c7565b90915550506003820154600a80545f9061132f9084906134c7565b90915550506002820154604051637072aa6160e11b81525f916001600160a01b037f0000000000000000000000000000000000000000000000000000000000000000169163e0e554c2916113899160040190815260200190565b602060405180830381865afa1580156113a4573d5f5f3e3d5ffd5b505050506040513d601f19601f820116820180604052508101906113c891906136e9565b83600301546113d79190613554565b83546001600160a01b03165f90815260146020526040812080549293508392909190611404908490613554565b9250508190555080600c5f82825461141c9190613554565b909155505082546040518281526001600160a01b039091169085907f858e5e221108f3c962078a5e17cb27497b8cde4e1f79a42181e1c7c75c9a584e906020015b60405180910390a350505061147e60015f51602061379b5f395f51905f5255565b50565b6002546001600160a01b031633146114ae5760405163245aecd360e01b8152336004820152602401610966565b6114b6612803565b6001600160a01b0382166114dd5760405163d92e233d60e01b815260040160405180910390fd5b5f6114e784612624565b9050808211156115235760405163e40e8cfd60e01b81526001600160a01b03851660048201526024810183905260448101829052606401610966565b61152e84848461288e565b826001600160a01b0316846001600160a01b03167f6337ed398c0e8467698c581374fdce4db14922df487b5a39483079f5f59b60a48460405161157391815260200190565b60405180910390a35061159260015f51602061379b5f395f51905f5255565b505050565b5f6115a1826128c1565b92915050565b63ffffffff81165f908152600e60209081526040808320805482518185028101850190935280835260609492939192909184015b82821015611646575f848152602090819020604080516080810182526003860290920180546001600160a01b0381168452600160a01b90046001600160601b03168385015260018082015460ff169284019290925260020154606083015290835290920191016115db565b505050509050919050565b611659612803565b335f9081526015602090815260408083206001600160a01b03851684529091528120549081900361169d57604051630686827b60e51b815260040160405180910390fd5b335f9081526015602090815260408083206001600160a01b038616845282528083208390556016909152812080548392906116d99084906134c7565b909155506116ea905082338361288e565b6040518181526001600160a01b0383169033907f963661f8d3573d0cf278045f1bab03849ad3782a891d94ee5352c9729c15d17e9060200160405180910390a35061147e60015f51602061379b5f395f51905f5255565b6003546001600160a01b0316331461176e5760405163a09b9a4360e01b8152336004820152602401610966565b60025460405133916001600160a01b0316907f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e0905f90a3600280546001600160a01b03199081163317909155600380549091169055565b6117cd612803565b6040516370a0823160e01b81523060048201525f906001600160a01b038416906370a0823190602401602060405180830381865afa158015611811573d5f5f3e3d5ffd5b505050506040513d601f19601f8201168201806040525081019061183591906136e9565b604051336024820152306044820152606481018490529091505f9081906001600160a01b0386169060840160408051601f198184030181529181526020820180516001600160e01b03166323b872dd60e01b179052516118959190613700565b5f604051808303815f865af19150503d805f81146118ce576040519150601f19603f3d011682016040523d82523d5f602084013e6118d3565b606091505b509150915081158061190157508051158015906119015750808060200190518101906118ff9190613716565b155b1561192a576040516339f1c8d960e01b81526001600160a01b0386166004820152602401610966565b6040516370a0823160e01b815230600482015233906001600160a01b038716907f3b5083eec1a1116c56de5d6841cff8efc6a0aec9850e836ec509d6ce024ea56190869083906370a0823190602401602060405180830381865afa158015611994573d5f5f3e3d5ffd5b505050506040513d601f19601f820116820180604052508101906119b891906136e9565b6119c291906134c7565b60405190815260200160405180910390a35050506119ec60015f51602061379b5f395f51905f5255565b5050565b6001600160a01b0381165f90815260126020908152604091829020805483518184028101840190945280845260609392830182828015611a4d57602002820191905f5260205f20905b815481526020019060010190808311611a39575b50505050509050919050565b5f6060805f5f5f6060611a6a612953565b611a7261297e565b604080515f80825260208201909252600f60f81b9b939a50919850469750309650945092509050565b6002546001600160a01b03163314611ac85760405163245aecd360e01b8152336004820152602401610966565b611ad0612803565b6001600160a01b038216611af75760405163d92e233d60e01b815260040160405180910390fd5b600b54811115611b2857600b5460405163eb47aceb60e01b8152610966918391600401918252602082015260400190565b80600b5f828254611b3991906134c7565b90915550611b499050828261281e565b816001600160a01b03167f86a5cc8fe9af9ae68fb50f62885307a7755a30cbd290131644377f0bd94a718182604051611b8491815260200190565b60405180910390a26119ec60015f51602061379b5f395f51905f5255565b611baa612803565b5f81815260116020526040902080546001600160a01b0316611be257604051633099bf0b60e01b815260048101839052602401610966565b60018154600160c81b900460ff166003811115611c0157611c016130e6565b14611c22576040516312be5ae960e21b815260048101839052602401610966565b6002808201546040516304c69f8960e21b815260048101919091527f00000000000000000000000000000000000000000000000000000000000000006001600160a01b03169063131a7e2490602401602060405180830381865afa158015611c8c573d5f5f3e3d5ffd5b505050506040513d601f19601f82011682018060405250810190611cb091906136cb565b6003811115611cc157611cc16130e6565b14611ce2576040516330fe848b60e11b815260048101839052602401610966565b60028101546040516311c7a4d360e21b81525f916001600160a01b037f0000000000000000000000000000000000000000000000000000000000000000169163471e934c91611d379160040190815260200190565b602060405180830381865afa158015611d52573d5f5f3e3d5ffd5b505050506040513d601f19601f82011682018060405250810190611d7691906136e9565b825460ff60c81b1916600160c91b1780845560098054929350600160c01b90910460ff16915f90611da89084906134c7565b90915550506003820154600a80545f90611dc39084906134c7565b90915550506003820154600b80545f90611dde908490613554565b90915550508154600d8054600160c01b90920460ff16915f90611e02908490613554565b90915550508154600160a01b900463ffffffff165f908152600e60205260408120905b835460ff600160c01b90910481169082161015611fa15783545f90611e5890600160a01b900463ffffffff1685846123f2565b90505f838281548110611e6d57611e6d6134f6565b5f91825260208220600390910201805488546002830154929450611ea1926001600160a01b039283169291909116906129a9565b905080611f1f57600282015487546001600160a01b039081165f908152601560209081526040808320875490941683529290529081208054909190611ee7908490613554565b9091555050600282015482546001600160a01b03165f9081526016602052604081208054909190611f19908490613554565b90915550505b81548754600284015460018501546040805160ff808b168252602082018a90529181019390935216606082015283151560808201526001600160a01b0392831692909116908a907fca10d3c9163ad47273b3ffc15b09e8cc0326b711f9b2d7b1963fa99eedf8d7bf9060a00160405180910390a4505050806001019050611e25565b5082546040518381526001600160a01b039091169085907f6e76212430521ee565994a2375041c9dc0df60a2dd379a8ec3bf1a356ad68bc59060200161145d565b5f611feb612803565b600454600160a01b900460ff161561201657604051631309a56360e01b815260040160405180910390fd5b600454600160a81b900463ffffffff165f8190036120475760405163f9d610e360e01b815260040160405180910390fd5b60ff8816158061205a5750600560ff8916115b1561207d57604051630e1384b360e01b815260ff89166004820152602401610966565b8063ffffffff168763ffffffff16146120b957604051638a1bf35760e01b815263ffffffff808916600483015282166024820152604401610966565b5f8860ff166005546120cb9190613731565b90508034146120f657604051630374cb4760e21b815260048101829052346024820152604401610966565b61210287878787612a79565b5f8960ff166009546121149190613554565b90506121208382612b97565b335f9081526013602090815260408083208b84529091528120805460ff191660011790556009829055600a805434929061215b908490613554565b9091555050600880545f9061216f90613748565b91905081905593505f7f00000000000000000000000000000000000000000000000000000000000000006001600160a01b031663f8413b076040518163ffffffff1660e01b81526004016020604051808303815f875af11580156121d5573d5f5f3e3d5ffd5b505050506040513d601f19601f820116820180604052508101906121f991906136e9565b6040805160e08101825233815263ffffffff8716602082015260ff8e169181019190915290915060608101600181526001600160401b0343166020808301919091526040808301859052346060938401525f8981526011835281902084518154938601519286015160ff16600160c01b0260ff60c01b1963ffffffff909416600160a01b026001600160c01b03199095166001600160a01b039092169190911793909317918216831781559284015191839160ff60c81b1990911661ffff60c01b1990911617600160c81b8360038111156122d6576122d66130e6565b02179055506080820151816001015f6101000a8154816001600160401b0302191690836001600160401b0316021790555060a0820151816002015560c0820151816003015590505060125f336001600160a01b03166001600160a01b031681526020019081526020015f2085908060018154018082558091505060019003905f5260205f20015f9091909190915055336001600160a01b0316857f6e951f598eeee9b9885070651e213922f41639db2fb8ee81e1c49d8f5ead891c868e34866040516123c6949392919063ffffffff94909416845260ff9290921660208401526040830152606082015260800190565b60405180910390a3505050506123e860015f51602061379b5f395f51905f5255565b9695505050505050565b63ffffffff83165f908152600e6020526040812081805b825481101561245857828181548110612424576124246134f6565b5f91825260209091206003909102015461244e90600160a01b90046001600160601b031683613554565b9150600101612409565b505f81868660405160200161247a92919091825260ff16602082015260400190565b604051602081830303815290604052805190602001205f1c61249c9190613774565b90505f5f5b8454811015612504578481815481106124bc576124bc6134f6565b5f9182526020909120600390910201546124e690600160a01b90046001600160601b031683613554565b9150818310156124fc57945061251a9350505050565b6001016124a1565b508354612513906001906134c7565b9450505050505b9392505050565b600454600160a81b900463ffffffff165f818152600f6020526040812080549192918303612551575f9250505090565b5f1992505f5b81548110156126005763ffffffff83165f9081526010602052604081208354829085908590811061258a5761258a6134f6565b5f9182526020808320909101546001600160a01b0316835282019290925260400190205483546125df908590859081106125c6576125c66134f6565b5f918252602090912001546001600160a01b03166128c1565b6125e99190613787565b9050848110156125f7578094505b50600101612557565b506009548311612610575f61261d565b60095461261d90846134c7565b9250505090565b5f5f61262f836128c1565b600954600454600160a81b900463ffffffff165f9081526010602090815260408083206001600160a01b0389168452909152812054929350916126729190613731565b9050808211612681575f61268b565b61268b81836134c7565b949350505050565b604080517f955835d5c01c133ccbff9a88a1ed7a00ef2b303032cf1de29a36b9a9ba386d6d60208201526001600160a01b03851691810191909152606081018390526001600160401b03821660808201525f9061268b9060a00160405160208183030381529060405280519060200120612c68565b63ffffffff81165f908152600f6020908152604091829020805483518184028101840190945280845260609392830182828015611a4d57602002820191905f5260205f20905b81546001600160a01b0316815260019091019060200180831161274e5750505050509050919050565b6002546001600160a01b031633146127a45760405163245aecd360e01b8152336004820152602401610966565b600380546001600160a01b0319166001600160a01b03838116918217909255600254604051919216907f38d16b8cac22d99fc7c124b9cd0de2d3fa1faef420bfe791d8c362d765e22700905f90a350565b5f6127fe612c94565b905090565b61280b612dbd565b60025f51602061379b5f395f51905f5255565b5f826001600160a01b0316826040515f6040518083038185875af1925050503d805f8114612867576040519150601f19603f3d011682016040523d82523d5f602084013e61286c565b606091505b505090508061159257604051630db2c7f160e31b815260040160405180910390fd5b6128998383836129a9565b611592576040516339f1c8d960e01b81526001600160a01b0384166004820152602401610966565b6040516370a0823160e01b81523060048201525f9081906001600160a01b038416906370a0823190602401602060405180830381865afa158015612907573d5f5f3e3d5ffd5b505050506040513d601f19601f8201168201806040525081019061292b91906136e9565b6001600160a01b0384165f90815260166020526040902054909150808211612681575f61268b565b60606127fe7f0000000000000000000000000000000000000000000000000000000000000000612dec565b60606127fe7f0000000000000000000000000000000000000000000000000000000000000000612dec565b6040516001600160a01b038381166024830152604482018390525f91829182919087169060640160408051601f198184030181529181526020820180516001600160e01b031663a9059cbb60e01b17905251612a059190613700565b5f604051808303815f865af19150503d805f8114612a3e576040519150601f19603f3d011682016040523d82523d5f602084013e612a43565b606091505b50915091508180156123e85750805115806123e85750805160201480156123e85750808060200190518101906123e89190613716565b826001600160401b0316421115612aae57604051631f44372f60e11b81526001600160401b0384166004820152602401610966565b335f90815260136020908152604080832087845290915290205460ff1615612af257604051633a42b7b560e21b815233600482015260248101859052604401610966565b5f5f612b3d612b02338888612693565b85858080601f0160208091040260200160405190810160405280939291908181526020018383808284375f92019190915250612e2992505050565b5090925090505f816003811115612b5657612b566130e6565b141580612b7157506004546001600160a01b03838116911614155b15612b8f57604051638baa579f60e01b815260040160405180910390fd5b505050505050565b63ffffffff82165f908152600f60205260408120905b8154811015612c62575f828281548110612bc957612bc96134f6565b5f91825260208083209091015463ffffffff881683526010825260408084206001600160a01b039092168085529190925290822054909250612c0c908690613731565b90505f612c18836128c1565b905081811015612c5457604051637a09931360e11b81526001600160a01b03841660048201526024810183905260448101829052606401610966565b505050806001019050612bad565b50505050565b5f6115a1612c74612c94565b8360405161190160f01b8152600281019290925260228201526042902090565b5f306001600160a01b037f000000000000000000000000000000000000000000000000000000000000000016148015612cec57507f000000000000000000000000000000000000000000000000000000000000000046145b15612d1657507f000000000000000000000000000000000000000000000000000000000000000090565b6127fe604080517f8b73c3c69bb8fe3d512ecc4cf759cc79239f7b179b0ffacaa9a75d522b39400f60208201527f0000000000000000000000000000000000000000000000000000000000000000918101919091527f000000000000000000000000000000000000000000000000000000000000000060608201524660808201523060a08201525f9060c00160405160208183030381529060405280519060200120905090565b5f51602061379b5f395f51905f5254600203610b4757604051633ee5aeb560e01b815260040160405180910390fd5b60605f612df883612e72565b6040805160208082528183019092529192505f91906020820181803683375050509182525060208101929092525090565b5f5f5f8351604103612e60576020840151604085015160608601515f1a612e5288828585612e99565b955095509550505050612e6b565b505081515f91506002905b9250925092565b5f60ff8216601f8111156115a157604051632cd44ac360e21b815260040160405180910390fd5b5f80807f7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0841115612ed257505f91506003905082612f57565b604080515f808252602082018084528a905260ff891692820192909252606081018790526080810186905260019060a0016020604051602081039080840390855afa158015612f23573d5f5f3e3d5ffd5b5050604051601f1901519150506001600160a01b038116612f4e57505f925060019150829050612f57565b92505f91508190505b9450945094915050565b6001600160a01b038116811461147e575f5ffd5b5f60208284031215612f85575f5ffd5b813561251a81612f61565b602080825282518282018190525f918401906040840190835b81811015612fff57835180516001600160a01b031684526020808201516001600160601b03168186015260408083015160ff16908601526060918201519185019190915290930192608090920191600101612fa9565b509095945050505050565b5f5f5f6040848603121561301c575f5ffd5b83356001600160401b03811115613031575f5ffd5b8401601f81018613613041575f5ffd5b80356001600160401b03811115613056575f5ffd5b8660208260071b840101111561306a575f5ffd5b6020918201979096509401359392505050565b5f5f6040838503121561308e575f5ffd5b823561309981612f61565b946020939093013593505050565b801515811461147e575f5ffd5b5f602082840312156130c4575f5ffd5b813561251a816130a7565b5f602082840312156130df575f5ffd5b5035919050565b634e487b7160e01b5f52602160045260245ffd5b81516001600160a01b0316815260208083015163ffffffff169082015260408083015160ff1690820152606082015160e08201906004811061314a57634e487b7160e01b5f52602160045260245ffd5b80606084015250608083015161316b60808401826001600160401b03169052565b5060a083015160a083015260c083015160c083015292915050565b5f5f60408385031215613197575f5ffd5b82356131a281612f61565b915060208301356131b281612f61565b809150509250929050565b5f5f5f606084860312156131cf575f5ffd5b83356131da81612f61565b925060208401356131ea81612f61565b929592945050506040919091013590565b803563ffffffff8116811461320e575f5ffd5b919050565b5f60208284031215613223575f5ffd5b61251a826131fb565b5f8151808452602084019350602083015f5b8281101561325c57815186526020958601959091019060010161323e565b5093949350505050565b602081525f61251a602083018461322c565b5f81518084528060208401602086015e5f602082860101526020601f19601f83011685010191505092915050565b60ff60f81b8816815260e060208201525f6132c460e0830189613278565b82810360408401526132d68189613278565b606084018890526001600160a01b038716608085015260a0840186905283810360c08501529050613307818561322c565b9a9950505050505050505050565b60ff8116811461147e575f5ffd5b80356001600160401b038116811461320e575f5ffd5b5f5f5f5f5f5f60a0878903121561334e575f5ffd5b863561335981613315565b9550613367602088016131fb565b94506040870135935061337c60608801613323565b925060808701356001600160401b03811115613396575f5ffd5b8701601f810189136133a6575f5ffd5b80356001600160401b038111156133bb575f5ffd5b8960208284010111156133cc575f5ffd5b60208201935080925050509295509295509295565b5f5f5f606084860312156133f3575f5ffd5b6133fc846131fb565b925060208401359150604084013561341381613315565b809150509250925092565b5f5f5f60608486031215613430575f5ffd5b833561343b81612f61565b92506020840135915061345060408501613323565b90509250925092565b5f5f6040838503121561346a575f5ffd5b6131a2836131fb565b602080825282518282018190525f918401906040840190835b81811015612fff5783516001600160a01b031683526020938401939092019160010161348c565b634e487b7160e01b5f52601160045260245ffd5b818103818111156115a1576115a16134b3565b63ffffffff81811683821601908111156115a1576115a16134b3565b634e487b7160e01b5f52603260045260245ffd5b6001600160601b038116811461147e575f5ffd5b5f6020828403121561352e575f5ffd5b813561251a8161350a565b5f60208284031215613549575f5ffd5b813561251a81613315565b808201808211156115a1576115a16134b3565b813561357281612f61565b60208301356135808161350a565b6001600160a01b039190911660a09190911b6001600160a01b0319161781556001810160408301356135b181613315565b815460ff191660ff919091161790556060919091013560029190910155565b8183526020830192505f815f5b8481101561325c5781356135f081612f61565b6001600160a01b0316865260208201356136098161350a565b6001600160601b03166020870152604082013561362581613315565b60ff16604087015260608281013590870152608095860195909101906001016135dd565b8781526001600160a01b0387811660208301528616604082015263ffffffff851660608201526080810184905260c060a082018190525f9061368e90830184866135d0565b9998505050505050505050565b858152846020820152836040820152608060608201525f6136c06080830184866135d0565b979650505050505050565b5f602082840312156136db575f5ffd5b81516004811061251a575f5ffd5b5f602082840312156136f9575f5ffd5b5051919050565b5f82518060208501845e5f920191825250919050565b5f60208284031215613726575f5ffd5b815161251a816130a7565b80820281158282048414176115a1576115a16134b3565b5f60018201613759576137596134b3565b5060010190565b634e487b7160e01b5f52601260045260245ffd5b5f8261378257613782613760565b500690565b5f8261379557613795613760565b50049056fe9b779b17422d0df92223018b32b4d1fa46e071723d6817e2486d003becc55f00" as const;

export const inkSpinRandomAbi = [
  {
    "type": "constructor",
    "inputs": [
      {
        "name": "admin_",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "committer_",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "revealWindow_",
        "type": "uint64",
        "internalType": "uint64"
      },
      {
        "name": "missPenalty_",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "HISTORY",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "HISTORY_WINDOW",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "MAX_REVEAL_WINDOW",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "PROVIDER_KIND",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "string",
        "internalType": "string"
      }
    ],
    "stateMutability": "pure"
  },
  {
    "type": "function",
    "name": "admin",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "appendCommitments",
    "inputs": [
      {
        "name": "hashes",
        "type": "bytes32[]",
        "internalType": "bytes32[]"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "bindConsumer",
    "inputs": [
      {
        "name": "pool",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "bond",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "commitmentAt",
    "inputs": [
      {
        "name": "index",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "commitmentCount",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "commitmentsLeft",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "committer",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "computeWord",
    "inputs": [
      {
        "name": "seed",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "anchorHash",
        "type": "bytes32",
        "internalType": "bytes32"
      },
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "consumer_",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "chainId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "provider",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "pure"
  },
  {
    "type": "function",
    "name": "consumer",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "deadlineOf",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "depositBond",
    "inputs": [],
    "outputs": [],
    "stateMutability": "payable"
  },
  {
    "type": "function",
    "name": "getRequest",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct InkSpinRandom.Request",
        "components": [
          {
            "name": "consumer",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "requestBlock",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "index",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "state",
            "type": "uint8",
            "internalType": "enum InkSpinRandom.State"
          },
          {
            "name": "anchorHash",
            "type": "bytes32",
            "internalType": "bytes32"
          },
          {
            "name": "word",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "missPenalty",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "missedReveals",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "nextIndex",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "nextRequestId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "penaltyCreditedFor",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "pendingCount",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "pinWindow",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "reportMissed",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "requestRandomness",
    "inputs": [],
    "outputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "reveal",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "seed",
        "type": "bytes32",
        "internalType": "bytes32"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "revealWindow",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "setCommitter",
    "inputs": [
      {
        "name": "committer_",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "stateOf",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint8",
        "internalType": "enum InkSpinRandom.State"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "withdrawBond",
    "inputs": [
      {
        "name": "to",
        "type": "address",
        "internalType": "address payable"
      },
      {
        "name": "amount",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "wordOf",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "event",
    "name": "BondDeposited",
    "inputs": [
      {
        "name": "from",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "bondAfter",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "BondWithdrawn",
    "inputs": [
      {
        "name": "to",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "bondAfter",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "CommitmentsAppended",
    "inputs": [
      {
        "name": "fromIndex",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "count",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "CommitterSet",
    "inputs": [
      {
        "name": "committer",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "ConsumerBound",
    "inputs": [
      {
        "name": "consumer",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Missed",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "index",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "penalty",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Requested",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "consumer",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "requestBlock",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      },
      {
        "name": "index",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Revealed",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "index",
        "type": "uint32",
        "indexed": false,
        "internalType": "uint32"
      },
      {
        "name": "seed",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "anchorHash",
        "type": "bytes32",
        "indexed": false,
        "internalType": "bytes32"
      },
      {
        "name": "word",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "error",
    "name": "AnchorNotMined",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "AnchorUnavailable",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "BadWindow",
    "inputs": [
      {
        "name": "window",
        "type": "uint64",
        "internalType": "uint64"
      }
    ]
  },
  {
    "type": "error",
    "name": "BondInUse",
    "inputs": [
      {
        "name": "pending",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "ConsumerAlreadyBound",
    "inputs": [
      {
        "name": "consumer",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "EmptyCommitment",
    "inputs": [
      {
        "name": "index",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "EthTransferFailed",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ExceedsBond",
    "inputs": [
      {
        "name": "amount",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "bond",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "InvalidSeed",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "NoCommitmentsLeft",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NotAContract",
    "inputs": [
      {
        "name": "account",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "NotAdmin",
    "inputs": [
      {
        "name": "caller",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "NotCommitter",
    "inputs": [
      {
        "name": "caller",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "NotConsumer",
    "inputs": [
      {
        "name": "caller",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "NotPending",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "state",
        "type": "uint8",
        "internalType": "enum InkSpinRandom.State"
      }
    ]
  },
  {
    "type": "error",
    "name": "ReentrancyGuardReentrantCall",
    "inputs": []
  },
  {
    "type": "error",
    "name": "RevealWindowClosed",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "deadline",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "RevealWindowOpen",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "deadline",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "UnknownRequest",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "ZeroAddress",
    "inputs": []
  }
] as const;

export const inkSpinRandomBytecode = "0x60e06040526001600555348015610014575f5ffd5b50604051611a76380380611a7683398101604081905261003391610161565b60017f9b779b17422d0df92223018b32b4d1fa46e071723d6817e2486d003becc55f00556001600160a01b038416158061007457506001600160a01b038316155b156100925760405163d92e233d60e01b815260040160405180910390fd5b600a826001600160401b031610806100b45750611f406001600160401b038316115b156100e15760405163e27dfd1f60e01b81526001600160401b038316600482015260240160405180910390fd5b6001600160a01b038481166080525f80546001600160a01b03191691851691821781556001600160401b03841660a05260c08390526040517f2daae9c677689cfe684239e4142cd2b13efb93a068703fcfbe03e8a409c336569190a2505050506101b7565b80516001600160a01b038116811461015c575f5ffd5b919050565b5f5f5f5f60808587031215610174575f5ffd5b61017d85610146565b935061018b60208601610146565b60408601519093506001600160401b03811681146101a7575f5ffd5b6060959095015193969295505050565b60805160a05160c0516118646102125f395f81816103b201528181610b8b0152610bb101525f81816103e5015261134e01525f81816105c30152818161063901528181610e2b01528181610f80015261103901526118645ff3fe6080604052600436106101db575f3560e01c80639b1733b3116100fd578063e0e554c211610092578063f8413b0711610062578063f8413b071461059e578063f851a440146105b2578063fc7e9c6f146105e5578063fdedf4c9146105fa575f5ffd5b8063e0e554c21461052a578063e73e4fcc14610555578063ea70b4af14610574578063ee071fde14610589575f5ffd5b8063c58343ef116100cd578063c58343ef146104ac578063c6688cf3146104d8578063ca288f18146104ec578063dd51ce221461050b575f5ffd5b80639b1733b314610435578063adf54cce14610454578063b4fd729614610479578063c44956d114610498575f5ffd5b80635892f9be11610173578063741b3c3911610143578063741b3c39146103995780637f625cf7146103a1578063863d22c7146103d45780638973bc7e14610420575f5ffd5b80635892f9be146103245780635bc8e8f91461033957806364c9ec6f1461036f5780636a84a98514610384575f5ffd5b80634036778f116101ae5780634036778f146102b3578063471e934c146102d257806352ca66ce146102f157806355fc892714610305575f5ffd5b8063131a7e24146101df5780631b2c52621461022657806325eba37f146102655780633ed38daf14610286575b5f5ffd5b3480156101ea575f5ffd5b506102106101f9366004611552565b5f9081526008602052604090206001015460ff1690565b60405161021d919061159d565b60405180910390f35b348015610231575f5ffd5b50604080518082018252601181527034b735b9b834b716b930b73237b696bb1960791b6020820152905161021d91906115ab565b348015610270575f5ffd5b5061028461027f3660046115e0565b610619565b005b348015610291575f5ffd5b506102a56102a0366004611552565b61074f565b60405190815260200161021d565b3480156102be575f5ffd5b506102846102cd366004611651565b610797565b3480156102dd575f5ffd5b506102a56102ec366004611552565b610a0d565b3480156102fc575f5ffd5b506102a5610a6a565b348015610310575f5ffd5b5061028461031f366004611552565b610a94565b34801561032f575f5ffd5b506102a5611fff81565b348015610344575f5ffd5b505f54610357906001600160a01b031681565b6040516001600160a01b03909116815260200161021d565b34801561037a575f5ffd5b506102a560025481565b34801561038f575f5ffd5b506102a560055481565b610284610c82565b3480156103ac575f5ffd5b506102a57f000000000000000000000000000000000000000000000000000000000000000081565b3480156103df575f5ffd5b506104077f000000000000000000000000000000000000000000000000000000000000000081565b60405167ffffffffffffffff909116815260200161021d565b34801561042b575f5ffd5b50610407611f4081565b348015610440575f5ffd5b506102a561044f366004611685565b610cde565b34801561045f575f5ffd5b5061035771f90827f1c53a10cb7a02335b17532000293581565b348015610484575f5ffd5b50600154610357906001600160a01b031681565b3480156104a3575f5ffd5b506007546102a5565b3480156104b7575f5ffd5b506104cb6104c6366004611552565b610d35565b60405161021d91906116df565b3480156104e3575f5ffd5b506102a5610e0f565b3480156104f7575f5ffd5b50610284610506366004611742565b610e20565b348015610516575f5ffd5b5061028461052536600461176c565b610f75565b348015610535575f5ffd5b506102a5610544366004611552565b60096020525f908152604090205481565b348015610560575f5ffd5b5061028461056f36600461176c565b61102e565b34801561057f575f5ffd5b506102a560045481565b348015610594575f5ffd5b506102a560035481565b3480156105a9575f5ffd5b506102a5611157565b3480156105bd575f5ffd5b506103577f000000000000000000000000000000000000000000000000000000000000000081565b3480156105f0575f5ffd5b506102a560065481565b348015610605575f5ffd5b506102a5610614366004611552565b61131b565b5f546001600160a01b0316331480159061065c5750336001600160a01b037f00000000000000000000000000000000000000000000000000000000000000001614155b156106815760405163bf81524160e01b81523360048201526024015b60405180910390fd5b6007545f5b82811015610710575f8484838181106106a1576106a1611787565b90506020020135036106d3576106b781836117af565b60405163217d034b60e21b815260040161067891815260200190565b60078484838181106106e7576106e7611787565b8354600180820186555f9586526020958690209290950293909301359201919091555001610686565b5060408051828152602081018490527f4cfade2fe4d870d799eec5080b44be5cb6b02959df51896a64da4bf2f6bfc1e2910160405180910390a1505050565b5f81815260086020526040812080546001600160a01b031661078757604051631f79bbe760e01b815260048101849052602401610678565b6107908161133f565b9392505050565b61079f611394565b5f82815260086020526040902080546001600160a01b03166107d757604051631f79bbe760e01b815260048101849052602401610678565b60018082015460ff1660038111156107f1576107f1611569565b1461081c5760018101546040516345945c7d60e11b815261067891859160ff909116906004016117c2565b5f6108268261133f565b90508043111561085357604051634f071d5160e11b81526004810185905260248101829052604401610678565b8154600780549091600160e01b900463ffffffff1690811061087757610877611787565b905f5260205f2001548360405160200161089391815260200190565b60405160208183030381529060405280519060200120146108ca5760405163fc1af62d60e01b815260048101859052602401610678565b81545f906108ea90600160a01b900467ffffffffffffffff1660016117af565b905080431161090f5760405163153f696760e31b815260048101869052602401610678565b8040806109225761091f826113af565b90505b80610943576040516324e2cec960e21b815260048101879052602401610678565b83545f9061096190879084908a906001600160a01b03164630610cde565b60018601805460ff1916600290811790915586018390556003860181905560048054919250905f90610992906117d6565b90915550845460408051600160e01b90920463ffffffff1682526020820188905281018390526060810182905287907f347a8b1cd4faf0fb0c073685be2f4a20ec5704930e9d26616a117a706577bb5d9060800160405180910390a25050505050610a0960015f5160206118445f395f51905f5255565b5050565b5f8181526008602052604081206002600182015460ff166003811115610a3557610a35611569565b14610a605760018101546040516345945c7d60e11b815261067891859160ff909116906004016117c2565b6003015492915050565b5f71f90827f1c53a10cb7a02335b1753200029353b15610a8b5750611fff90565b6101005b905090565b610a9c611394565b5f81815260086020526040902080546001600160a01b0316610ad457604051631f79bbe760e01b815260048101839052602401610678565b60018082015460ff166003811115610aee57610aee611569565b14610b195760018101546040516345945c7d60e11b815261067891849160ff909116906004016117c2565b5f610b238261133f565b9050804311610b4f57604051637925ba7960e01b81526004810184905260248101829052604401610678565b60018201805460ff19166003179055600480545f90610b6d906117d6565b90915550600380545f90610b80906117eb565b909155506002545f907f000000000000000000000000000000000000000000000000000000000000000011610bd5577f0000000000000000000000000000000000000000000000000000000000000000610bd9565b6002545b90508015610c1c578060025f828254610bf29190611803565b90915550505f8481526009602052604090208190558254610c1c906001600160a01b0316826114ac565b825460408051600160e01b90920463ffffffff1682526020820183905285917f2445517143b5f4e9c0b33bbadf94d3dc0ce472dca18963e56442ab1144190cc4910160405180910390a2505050610c7f60015f5160206118445f395f51905f5255565b50565b3460025f828254610c9391906117af565b909155505060025460405133917f53709ba3cdfc6888ee4e1f05692566dfc3446e917fd4402db50e328307e6b39391610cd491348252602082015260400190565b60405180910390a2565b604080516020808201989098528082019690965260608601949094526001600160a01b03928316608086015260a08501919091521660c0808401919091528151808403909101815260e09092019052805191012090565b610d6b6040805160c0810182525f8082526020820181905291810182905290606082019081526020015f81526020015f81525090565b5f82815260086020908152604091829020825160c08101845281546001600160a01b0381168252600160a01b810467ffffffffffffffff1693820193909352600160e01b90920463ffffffff16928201929092526001820154909190606083019060ff166003811115610de057610de0611569565b6003811115610df157610df1611569565b81526002820154602082015260039091015460409091015292915050565b6006546007545f91610a8f91611803565b336001600160a01b037f00000000000000000000000000000000000000000000000000000000000000001614610e6b57604051630bd4212160e11b8152336004820152602401610678565b610e73611394565b6001600160a01b038216610e9a5760405163d92e233d60e01b815260040160405180910390fd5b60045415610ebf5760048054604051630d38161b60e21b815291820152602401610678565b600254811115610ef057600254604051630aa0426b60e41b8152610678918391600401918252602082015260400190565b8060025f828254610f019190611803565b90915550610f11905082826114ac565b816001600160a01b03167ff0566a10f495c405474bbbfa43e7d77dffab0bdbf3240d1880b2b0624968540982600254604051610f57929190918252602082015260400190565b60405180910390a2610a0960015f5160206118445f395f51905f5255565b336001600160a01b037f00000000000000000000000000000000000000000000000000000000000000001614610fc057604051630bd4212160e11b8152336004820152602401610678565b6001600160a01b038116610fe75760405163d92e233d60e01b815260040160405180910390fd5b5f80546001600160a01b0319166001600160a01b038316908117825560405190917f2daae9c677689cfe684239e4142cd2b13efb93a068703fcfbe03e8a409c3365691a250565b336001600160a01b037f0000000000000000000000000000000000000000000000000000000000000000161461107957604051630bd4212160e11b8152336004820152602401610678565b6001546001600160a01b0316156110b25760015460405163e1eeddad60e01b81526001600160a01b039091166004820152602401610678565b6001600160a01b0381166110d95760405163d92e233d60e01b815260040160405180910390fd5b806001600160a01b03163b5f0361110e576040516322a2d07b60e21b81526001600160a01b0382166004820152602401610678565b600180546001600160a01b0319166001600160a01b0383169081179091556040517f4797ce912808e2e98dd607b96d5511f64249c8e8f34f082033a0b8cc163fc46c905f90a250565b6001545f906001600160a01b03163314611186576040516316f28f7960e21b8152336004820152602401610678565b60065460075481106111ab57604051631406d29f60e31b815260040160405180910390fd5b6111b68160016117af565b60065560058054905f6111c8836117eb565b909155506040805160c08101825233815267ffffffffffffffff4316602082015263ffffffff84169181019190915290925060608101600181525f60208083018290526040928301829052858252600881529082902083518154928501519385015163ffffffff16600160e01b026001600160e01b0367ffffffffffffffff909516600160a01b026001600160e01b03199094166001600160a01b03909216919091179290921792909216178155606082015160018083018054909160ff199091169083600381111561129d5761129d611569565b02179055506080820151816002015560a0820151816003015590505060045f81546112c7906117eb565b909155506040805167ffffffffffffffff4316815263ffffffff83166020820152339184917fe790ab8ed9ad16e3ac981379fdf77b0e0e6cc835836e59d432ad0c66a85f84c9910160405180910390a35090565b5f6007828154811061132f5761132f611787565b905f5260205f2001549050919050565b80545f9067ffffffffffffffff7f000000000000000000000000000000000000000000000000000000000000000081169161138491600160a01b9091041660016117af565b61138e91906117af565b92915050565b61139c611521565b60025f5160206118445f395f51905f5255565b5f71f90827f1c53a10cb7a02335b1753200029353b15806113da5750611fff6113d88343611803565b115b156113e657505f919050565b5f5f71f90827f1c53a10cb7a02335b1753200029356001600160a01b03168460405160200161141791815260200190565b60408051601f198184030181529082905261143191611816565b5f60405180830381855afa9150503d805f8114611469576040519150601f19603f3d011682016040523d82523d5f602084013e61146e565b606091505b509150915081158061148257508051602014155b1561149057505f9392505050565b808060200190518101906114a4919061182c565b949350505050565b5f826001600160a01b0316826040515f6040518083038185875af1925050503d805f81146114f5576040519150601f19603f3d011682016040523d82523d5f602084013e6114fa565b606091505b505090508061151c57604051630db2c7f160e31b815260040160405180910390fd5b505050565b5f5160206118445f395f51905f525460020361155057604051633ee5aeb560e01b815260040160405180910390fd5b565b5f60208284031215611562575f5ffd5b5035919050565b634e487b7160e01b5f52602160045260245ffd5b6004811061159957634e487b7160e01b5f52602160045260245ffd5b9052565b6020810161138e828461157d565b602081525f82518060208401528060208501604085015e5f604082850101526040601f19601f83011684010191505092915050565b5f5f602083850312156115f1575f5ffd5b823567ffffffffffffffff811115611607575f5ffd5b8301601f81018513611617575f5ffd5b803567ffffffffffffffff81111561162d575f5ffd5b8560208260051b8401011115611641575f5ffd5b6020919091019590945092505050565b5f5f60408385031215611662575f5ffd5b50508035926020909101359150565b6001600160a01b0381168114610c7f575f5ffd5b5f5f5f5f5f5f60c0878903121561169a575f5ffd5b86359550602087013594506040870135935060608701356116ba81611671565b92506080870135915060a08701356116d181611671565b809150509295509295509295565b81516001600160a01b0316815260208083015167ffffffffffffffff169082015260408083015163ffffffff169082015260608083015160c08301916117279084018261157d565b506080830151608083015260a083015160a083015292915050565b5f5f60408385031215611753575f5ffd5b823561175e81611671565b946020939093013593505050565b5f6020828403121561177c575f5ffd5b813561079081611671565b634e487b7160e01b5f52603260045260245ffd5b634e487b7160e01b5f52601160045260245ffd5b8082018082111561138e5761138e61179b565b82815260408101610790602083018461157d565b5f816117e4576117e461179b565b505f190190565b5f600182016117fc576117fc61179b565b5060010190565b8181038181111561138e5761138e61179b565b5f82518060208501845e5f920191825250919050565b5f6020828403121561183c575f5ffd5b505191905056fe9b779b17422d0df92223018b32b4d1fa46e071723d6817e2486d003becc55f00" as const;

export const mockRandomnessProviderAbi = [
  {
    "type": "constructor",
    "inputs": [
      {
        "name": "fulfiller_",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "fee_",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "IS_MOCK",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "pure"
  },
  {
    "type": "function",
    "name": "consumerOf",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "fee",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "fulfill",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "word",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "fulfilled",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "fulfiller",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "nextRequestId",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "requestRandomness",
    "inputs": [],
    "outputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "payable"
  },
  {
    "type": "function",
    "name": "setFee",
    "inputs": [
      {
        "name": "fee_",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "event",
    "name": "FeeSet",
    "inputs": [
      {
        "name": "fee",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "RandomnessFulfilled",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "consumer",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "word",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "RandomnessRequested",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "indexed": true,
        "internalType": "uint256"
      },
      {
        "name": "consumer",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "feePaid",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "error",
    "name": "AlreadyFulfilled",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "NotFulfiller",
    "inputs": [
      {
        "name": "caller",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "UnknownRequestId",
    "inputs": [
      {
        "name": "requestId",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "WrongFee",
    "inputs": [
      {
        "name": "expected",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "sent",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  }
] as const;

export const mockRandomnessProviderBytecode = "0x60a060405260018055348015610013575f5ffd5b5060405161057c38038061057c83398101604081905261003291610047565b6001600160a01b039091166080525f5561007e565b5f5f60408385031215610058575f5ffd5b82516001600160a01b038116811461006e575f5ffd5b6020939093015192949293505050565b6080516104d86100a45f395f81816101b2015281816101e7015261027101526104d85ff3fe608060405260043610610084575f3560e01c8063dcf4cdf111610057578063dcf4cdf114610122578063ddca3f4314610141578063e589233114610155578063f4b86023146101a1578063f8413b07146101d4575f5ffd5b80631bc404d61461008857806347e83912146100cb57806369fe0e2d146100de5780636a84a985146100ff575b5f5ffd5b348015610093575f5ffd5b506100b66100a236600461047d565b60036020525f908152604090205460ff1681565b60405190151581526020015b60405180910390f35b3480156100d6575f5ffd5b5060016100b6565b3480156100e9575f5ffd5b506100fd6100f836600461047d565b6101dc565b005b34801561010a575f5ffd5b5061011460015481565b6040519081526020016100c2565b34801561012d575f5ffd5b506100fd61013c366004610494565b610266565b34801561014c575f5ffd5b506101145f5481565b348015610160575f5ffd5b5061018961016f36600461047d565b60026020525f90815260409020546001600160a01b031681565b6040516001600160a01b0390911681526020016100c2565b3480156101ac575f5ffd5b506101897f000000000000000000000000000000000000000000000000000000000000000081565b6101146103d8565b336001600160a01b037f0000000000000000000000000000000000000000000000000000000000000000161461022c576040516385f56f9760e01b81523360048201526024015b60405180910390fd5b5f8190556040518181527f20461e09b8e557b77e107939f9ce6544698123aad0fc964ac5cc59b7df2e608f9060200160405180910390a150565b336001600160a01b037f000000000000000000000000000000000000000000000000000000000000000016146102b1576040516385f56f9760e01b8152336004820152602401610223565b5f828152600260205260409020546001600160a01b0316806102e957604051632cb9a4fd60e11b815260048101849052602401610223565b5f8381526003602052604090205460ff161561031b57604051636eb563d360e11b815260048101849052602401610223565b5f8381526003602052604090819020805460ff191660011790555163034ad12960e11b815260048101849052602481018390526001600160a01b03821690630695a252906044015f604051808303815f87803b158015610379575f5ffd5b505af115801561038b573d5f5f3e3d5ffd5b50505050806001600160a01b0316837f85e723e5902f80f65d69b23f0cd97eaa2883f36d6c61d31db9c245e8f2e2af52846040516103cb91815260200190565b60405180910390a3505050565b5f5f543414610406575f546040516323b18f5f60e01b81526004810191909152346024820152604401610223565b60018054905f610415836104b4565b909155505f818152600260205260409081902080546001600160a01b0319163390811790915590519192509082907f9cbe10499828304338b5191b737406d750036395ab0a1015c8c14b2f6e1046d5906104729034815260200190565b60405180910390a390565b5f6020828403121561048d575f5ffd5b5035919050565b5f5f604083850312156104a5575f5ffd5b50508035926020909101359150565b5f600182016104d157634e487b7160e01b5f52601160045260245ffd5b506001019056" as const;

export const mockErc20Abi = [
  {
    "type": "constructor",
    "inputs": [
      {
        "name": "name_",
        "type": "string",
        "internalType": "string"
      },
      {
        "name": "symbol_",
        "type": "string",
        "internalType": "string"
      },
      {
        "name": "decimals_",
        "type": "uint8",
        "internalType": "uint8"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "allowance",
    "inputs": [
      {
        "name": "owner",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "spender",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "approve",
    "inputs": [
      {
        "name": "spender",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "value",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "balanceOf",
    "inputs": [
      {
        "name": "account",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "decimals",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint8",
        "internalType": "uint8"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "mint",
    "inputs": [
      {
        "name": "to",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "name",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "string",
        "internalType": "string"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "symbol",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "string",
        "internalType": "string"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "totalSupply",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "transfer",
    "inputs": [
      {
        "name": "to",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "value",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "transferFrom",
    "inputs": [
      {
        "name": "from",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "to",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "value",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "event",
    "name": "Approval",
    "inputs": [
      {
        "name": "owner",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "spender",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "value",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Transfer",
    "inputs": [
      {
        "name": "from",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "to",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "value",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "error",
    "name": "ERC20InsufficientAllowance",
    "inputs": [
      {
        "name": "spender",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "allowance",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "needed",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "ERC20InsufficientBalance",
    "inputs": [
      {
        "name": "sender",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "balance",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "needed",
        "type": "uint256",
        "internalType": "uint256"
      }
    ]
  },
  {
    "type": "error",
    "name": "ERC20InvalidApprover",
    "inputs": [
      {
        "name": "approver",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "ERC20InvalidReceiver",
    "inputs": [
      {
        "name": "receiver",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "ERC20InvalidSender",
    "inputs": [
      {
        "name": "sender",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "ERC20InvalidSpender",
    "inputs": [
      {
        "name": "spender",
        "type": "address",
        "internalType": "address"
      }
    ]
  }
] as const;

export const mockErc20Bytecode = "0x60a060405234801561000f575f5ffd5b50604051610a0b380380610a0b83398101604081905261002e916100f7565b8282600361003c8382610203565b5060046100498282610203565b50505060ff16608052506102c19050565b634e487b7160e01b5f52604160045260245ffd5b5f82601f83011261007d575f5ffd5b81516001600160401b038111156100965761009661005a565b604051601f8201601f19908116603f011681016001600160401b03811182821017156100c4576100c461005a565b6040528181528382016020018510156100db575f5ffd5b8160208501602083015e5f918101602001919091529392505050565b5f5f5f60608486031215610109575f5ffd5b83516001600160401b0381111561011e575f5ffd5b61012a8682870161006e565b602086015190945090506001600160401b03811115610147575f5ffd5b6101538682870161006e565b925050604084015160ff81168114610169575f5ffd5b809150509250925092565b600181811c9082168061018857607f821691505b6020821081036101a657634e487b7160e01b5f52602260045260245ffd5b50919050565b601f8211156101fe57828211156101fe57805f5260205f20601f840160051c60208510156101d757505f5b90810190601f840160051c035f5b818110156101fa575f838201556001016101e5565b5050505b505050565b81516001600160401b0381111561021c5761021c61005a565b6102308161022a8454610174565b846101ac565b6020601f821160018114610262575f831561024b5750848201515b5f19600385901b1c1916600184901b1784556102ba565b5f84815260208120601f198516915b828110156102915787850151825560209485019460019092019101610271565b50848210156102ae57868401515f19600387901b60f8161c191681555b505060018360011b0184555b5050505050565b6080516107326102d95f395f61010c01526107325ff3fe608060405234801561000f575f5ffd5b506004361061009b575f3560e01c806340c10f191161006357806340c10f191461013657806370a082311461014b57806395d89b4114610173578063a9059cbb1461017b578063dd62ed3e1461018e575f5ffd5b806306fdde031461009f578063095ea7b3146100bd57806318160ddd146100e057806323b872dd146100f2578063313ce56714610105575b5f5ffd5b6100a76101c6565b6040516100b491906105d8565b60405180910390f35b6100d06100cb366004610628565b610256565b60405190151581526020016100b4565b6002545b6040519081526020016100b4565b6100d0610100366004610650565b61026f565b60405160ff7f00000000000000000000000000000000000000000000000000000000000000001681526020016100b4565b610149610144366004610628565b610292565b005b6100e461015936600461068a565b6001600160a01b03165f9081526020819052604090205490565b6100a76102a0565b6100d0610189366004610628565b6102af565b6100e461019c3660046106aa565b6001600160a01b039182165f90815260016020908152604080832093909416825291909152205490565b6060600380546101d5906106db565b80601f0160208091040260200160405190810160405280929190818152602001828054610201906106db565b801561024c5780601f106102235761010080835404028352916020019161024c565b820191905f5260205f20905b81548152906001019060200180831161022f57829003601f168201915b5050505050905090565b5f336102638185856102bc565b60019150505b92915050565b5f3361027c8582856102ce565b61028785858561034f565b506001949350505050565b61029c82826103ac565b5050565b6060600480546101d5906106db565b5f3361026381858561034f565b6102c983838360016103e0565b505050565b6001600160a01b038381165f908152600160209081526040808320938616835292905220545f19811015610349578181101561033b57604051637dc7a0d960e11b81526001600160a01b038416600482015260248101829052604481018390526064015b60405180910390fd5b61034984848484035f6103e0565b50505050565b6001600160a01b03831661037857604051634b637e8f60e11b81525f6004820152602401610332565b6001600160a01b0382166103a15760405163ec442f0560e01b81525f6004820152602401610332565b6102c98383836104b2565b6001600160a01b0382166103d55760405163ec442f0560e01b81525f6004820152602401610332565b61029c5f83836104b2565b6001600160a01b0384166104095760405163e602df0560e01b81525f6004820152602401610332565b6001600160a01b03831661043257604051634a1406b160e11b81525f6004820152602401610332565b6001600160a01b038085165f908152600160209081526040808320938716835292905220829055801561034957826001600160a01b0316846001600160a01b03167f8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925846040516104a491815260200190565b60405180910390a350505050565b6001600160a01b0383166104dc578060025f8282546104d19190610713565b9091555061054c9050565b6001600160a01b0383165f908152602081905260409020548181101561052e5760405163391434e360e21b81526001600160a01b03851660048201526024810182905260448101839052606401610332565b6001600160a01b0384165f9081526020819052604090209082900390555b6001600160a01b03821661056857600280548290039055610586565b6001600160a01b0382165f9081526020819052604090208054820190555b816001600160a01b0316836001600160a01b03167fddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef836040516105cb91815260200190565b60405180910390a3505050565b602081525f82518060208401528060208501604085015e5f604082850101526040601f19601f83011684010191505092915050565b80356001600160a01b0381168114610623575f5ffd5b919050565b5f5f60408385031215610639575f5ffd5b6106428361060d565b946020939093013593505050565b5f5f5f60608486031215610662575f5ffd5b61066b8461060d565b92506106796020850161060d565b929592945050506040919091013590565b5f6020828403121561069a575f5ffd5b6106a38261060d565b9392505050565b5f5f604083850312156106bb575f5ffd5b6106c48361060d565b91506106d26020840161060d565b90509250929050565b600181811c908216806106ef57607f821691505b60208210810361070d57634e487b7160e01b5f52602260045260245ffd5b50919050565b8082018082111561026957634e487b7160e01b5f52601160045260245ffd" as const;

