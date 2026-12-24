import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";

export const metadata: Metadata = { title: "Privacy" };

export default function Page() {
  return (
    <PageShell eyebrow="Last updated 25 December 2026" title="Privacy">
      <div className="prose-ink max-w-3xl">
        <h2>What we collect</h2>
        <ul>
          <li>
            <strong>No accounts and no analytics.</strong> There is no sign-up, and the site loads no tracking or third-party scripts.
          </li>
          <li>
            <strong>Your public wallet address,</strong> when you connect, to read your spins from the blockchain and to sign your spin permission.
          </li>
          <li>
            <strong>Your country,</strong> worked out from your connection when you spin, only to check that spins are offered where you are. It is not stored.
          </li>
        </ul>

        <h2>Stored in your browser</h2>
        <ul>
          <li>Which of your capsules you have opened, so the Inkbook can show them.</li>
          <li>Preferences such as sound and the day or night theme.</li>
        </ul>
        <p>Clearing this site’s data in your browser removes them. Your spins themselves live on the blockchain.</p>

        <h2>The blockchain is public</h2>
        <p>Spins, prizes and claims are Ink transactions. They are public and permanent, and linked to your wallet address.</p>

        <h2>Service providers</h2>
        <p>The site is hosted on Vercel, which sees standard request logs such as IP address and browser type. Reading Ink goes through Ink’s public RPC endpoints, which see the addresses being queried.</p>

        <h2>Sharing</h2>
        <p>Images you export are made on your device and shared only when you choose. They never include your wallet address.</p>
      </div>
    </PageShell>
  );
}
