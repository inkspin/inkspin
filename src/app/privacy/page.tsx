import type { Metadata } from "next";
import { Draft, PageShell } from "@/components/PageShell";

export const metadata: Metadata = { title: "Privacy (draft)" };

export default function Page() {
  return (
    <PageShell eyebrow="Draft pending legal review" title="Privacy">
      <Draft />
      <div className="prose-ink max-w-3xl">
        <h2>What this build collects</h2>
        <ul>
          <li><strong>No analytics or telemetry.</strong> This build sends no tracking events and loads no third-party scripts or fonts.</li>
          <li><strong>No account.</strong> There is no sign-up, email or password.</li>
        </ul>
        <h2>Stored in your browser</h2>
        <ul>
          <li>Play-money inventory and your play-money draws (IndexedDB database <code>inkspin-play</code>).</li>
          <li>Preferences: sound on or off, day or night theme, selected mode (localStorage).</li>
          <li>In chain modes: which of your settled capsules you have opened, keyed by chain, contract and wallet address.</li>
        </ul>
        <p>You can remove all of it by starting over and clearing this site’s data in your browser.</p>
        <h2>Chain modes</h2>
        <p>If you connect a wallet, your public address is used in your browser to read your draws from the blockchain and to prepare transactions. Blockchain transactions are public and permanent. Requests to an RPC endpoint reveal your IP address and the addresses you query to that RPC provider.</p>
        <h2>Sharing and exports</h2>
        <p>Images are generated on your device. They are shared only when you choose to, and they do not include wallet identifiers.</p>
        <h2>Hosting</h2>
        <p>The company hosting the site can see standard request logs such as IP address and user agent. [Host, retention period, controller identity, legal bases and your rights to be completed by counsel before launch.]</p>
      </div>
    </PageShell>
  );
}
