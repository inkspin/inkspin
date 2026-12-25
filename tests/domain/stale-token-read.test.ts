import { BaseError, ContractFunctionExecutionError, ContractFunctionRevertedError, encodeErrorResult, parseAbi } from "viem";
import { describe, expect, it } from "vitest";
import { staleTokenRead } from "@/adapters/chain/engine";
import { inkSpinMachineAbi } from "@/lib/chain/generated";

const tokenAbi = parseAbi(["error ERC20InsufficientAllowance(address spender, uint256 allowance, uint256 needed)"]);
const spender = "0x841214184DA2362908F85a7Ef2e4C45aa7844343";

function reverted(abi: readonly unknown[], data: `0x${string}`) {
  const cause = new ContractFunctionRevertedError({ abi: abi as never, data, functionName: "requestDraw" });
  return new ContractFunctionExecutionError(cause, { abi: abi as never, functionName: "requestDraw", args: [0n, 0n, 0n, "0x"], contractAddress: spender });
}

describe("staleTokenRead (retry a spin check only when the token state looks stale)", () => {
  it("retries an undecoded ERC-20 allowance error", () => {
    const data = encodeErrorResult({ abi: tokenAbi, errorName: "ERC20InsufficientAllowance", args: [spender, 0n, 5_000_000n] });
    expect(staleTokenRead(reverted([], data))).toBe(true);
  });

  it("retries a decoded ERC-20 allowance error", () => {
    const data = encodeErrorResult({ abi: tokenAbi, errorName: "ERC20InsufficientAllowance", args: [spender, 0n, 5_000_000n] });
    expect(staleTokenRead(reverted(tokenAbi, data))).toBe(true);
  });

  it("retries an old-style string revert about allowance", () => {
    expect(staleTokenRead(new BaseError("execution reverted: ERC20: transfer amount exceeds allowance"))).toBe(true);
  });

  it("does not retry a machine rule, such as the wallet limit", () => {
    const data = encodeErrorResult({ abi: inkSpinMachineAbi, errorName: "WalletLimitReached", args: [spender] });
    expect(staleTokenRead(reverted(inkSpinMachineAbi, data))).toBe(false);
  });

  it("does not retry non-viem errors", () => {
    expect(staleTokenRead(new Error("anything"))).toBe(false);
  });
});
