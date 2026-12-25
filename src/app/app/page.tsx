import type { Metadata } from "next";
import { SpinApp } from "@/components/pool/SpinApp";

export const metadata: Metadata = {
  title: "Spin",
  description: "Spin the Ink Prize Pool: 1, 3 or 5 spins in one ETH transaction, published odds, prizes straight to your wallet.",
};

export default function AppPage() {
  return <SpinApp />;
}
