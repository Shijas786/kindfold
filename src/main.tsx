import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowUpLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  FileCheck2,
  HandHeart,
  Hospital,
  LockKeyhole,
  ShieldCheck,
  PencilLine,
  RotateCcw,
  QrCode,
  WalletMinimal,
  XCircle,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import "@fontsource-variable/dm-sans";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./style.css";
import art from "./dove.webp";
import heart from "../heart.svg";
import {
  caseId,
  roles,
  total,
  money,
  short,
  split,
  digest,
  initial,
  Once,
  type Terms,
  type SignedBill,
} from "./fund";
import { openDesk, type Desk, type Receipt, type Result } from "./anoma";
import {
  discover,
  connect,
  signApproval,
  type Wallet,
  type Provider,
} from "./wallet";
import { Modal, CopyValue } from "./common";
import { Handoff, Verify } from "./live";

type Sheet =
  | "wallet"
  | "edit"
  | "review"
  | "receipt"
  | "privacy"
  | "verify"
  | "handoff"
  | "public";
const sdk = openDesk();
const home = location.origin + location.pathname;
const fragment = location.hash.slice(1);
window.addEventListener("hashchange", () => location.reload());
function Brand() {
  return (
    <a href={home} className="brand">
      <img alt="" src={heart} />
      Kindfold
    </a>
  );
}
function ReceiptCard({
  receipt,
  share = false,
}: {
  receipt: Receipt;
  share?: boolean;
}) {
  const { line } = receipt;
  const url = home + "#receipt=" + btoa(JSON.stringify(receipt));
  return (
    <div className="receipt">
      <span className="kicker">
        Split statement · {line.caseId} / v{line.revision}
      </span>
      <h2>
        {roles[line.index]} {line.index ? "refund" : "payment"}
      </h2>
      <div className="display">
        {money(line.cents)} <small>USDT</small>
      </div>
      <b className="inline">
        <CheckCircle2 />
        Draft signature verified
      </b>
      <div className="panel">
        <span className="between">
          Action root <code>{short(line.root)}</code>
        </span>
        <span className="between">
          Your output <code>{short(line.commitment)}</code>
        </span>
      </div>
      {share && (
        <div className="share">
          <QRCodeSVG size={144} value={url} level="L" />
          <div>
            <b>Share this receipt</b>
            <p>
              Anyone with the link can see this amount. No other payout is
              included.
            </p>
            <CopyValue label="Copy link" value={url} />
          </div>
        </div>
      )}
      <p className="note">
        A local AnomaPay resource, not proof of payment. The demo uses public
        test identities. No funds moved.
      </p>
    </div>
  );
}
function Reader({ desk }: { desk: Desk }) {
  try {
    const receipt = JSON.parse(atob(fragment.substring(8))) as Receipt;
    desk.verifyReceipt(receipt);
    return <ReceiptCard receipt={receipt} />;
  } catch {
    return (
      <>
        <h2>Invalid receipt</h2>
        <p>This link is incomplete or the signature does not match.</p>
      </>
    );
  }
}

function Change({ terms, save }: { terms: Terms; save: (t: Terms) => void }) {
  const [draft, set] = useState(terms);
  const amounts = split(draft);
  return (
    <>
      <span className="kicker">Demo clinic · New revision</span>
      <h2>Change the bill</h2>
      <p>
        Try another final cost or contribution ratio. Each supporter gets the
        same proportion of the savings as they put in.
      </p>
      <label className="field">
        <span className="between">
          Final clinic bill <b>{money(draft.bill)}</b>
        </span>
        <input
          aria-label="Final clinic bill in dollars"
          type="range"
          min="1"
          max="100"
          value={draft.bill / 100}
          onChange={(e) => set({ ...draft, bill: +e.target.value * 100 })}
        />
      </label>
      <label className="field">
        <span className="between">
          Contributions · A / B{" "}
          <b>
            {money(draft.first)} / {money(total - draft.first)}
          </b>
        </span>
        <input
          aria-label="Supporter A contribution in dollars"
          type="range"
          min="1"
          max="99"
          value={draft.first / 100}
          onChange={(e) => set({ ...draft, first: +e.target.value * 100 })}
        />
      </label>
      <div className="panel">
        {roles.map((r, i) => (
          <span className="between" key={r}>
            {r}
            <b>{money(amounts[i])}</b>
          </span>
        ))}
      </div>
      <button
        className="primary"
        onClick={() => save({ ...draft, revision: terms.revision + 1 })}
      >
        Sign revision {terms.revision + 1} as demo clinic <FileCheck2 />
      </button>
    </>
  );
}
const phoneEnabled = !!import.meta.env.VITE_REOWN_PROJECT_ID;
function WalletPicker({
  wallet,
  set,
}: {
  wallet?: Wallet;
  set: (w?: Wallet) => void;
}) {
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const [phone, select] = useState<"WalletConnect" | "Binance Web3 Wallet">();
  const [uri, display] = useState("");
  const active = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => active.current?.abort(), []);
  const providers = discover();
  const binance = providers.find((p) => p.binance);
  function cancel() {
    active.current?.abort();
    select(undefined);
    display("");
    fail("");
    wait(false);
  }
  async function choose(provider?: Provider, mode?: typeof phone) {
    cancel();
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    wait(true);
    select(mode);
    const timeout = window.setTimeout(() => {
      controller.abort();
      display("");
      wait(false);
      fail(
        "Could not reach WalletConnect. Check your connection or try an extension.",
      );
    }, 30000);
    signal.addEventListener("abort", () => clearTimeout(timeout), {
      once: true,
    });
    try {
      if (provider) {
        clearTimeout(timeout);
        const connected = await connect(provider);
        if (!signal.aborted) set(connected);
      } else {
        const { pair } = await import("./phone");
        if (signal.aborted) return;
        const connected = await pair((value) => {
          clearTimeout(timeout);
          display(value);
        }, signal);
        if (
          !signal.aborted &&
          mode === "Binance Web3 Wallet" &&
          !/binance/i.test(connected.name)
        ) {
          display("");
          fail(
            "A different phone wallet is paired. Choose WalletConnect and disconnect it before switching to Binance.",
          );
          return;
        }
        if (!signal.aborted) set(connected);
      }
    } catch {
      if (!signal.aborted) {
        display("");
        fail(
          "Connection declined or unavailable. Check BNB Smart Chain support or continue without a wallet.",
        );
      }
    } finally {
      clearTimeout(timeout);
      if (!signal.aborted) wait(false);
    }
  }
  const isBinance = phone === "Binance Web3 Wallet";
  const url =
    "https://link.metamask.io/dapp/" + location.host + location.pathname;
  return (
    <>
      <span className="kicker">Optional · BNB Smart Chain (56)</span>
      <h2>{wallet ? "Connected wallet" : phone || "Connect wallet"}</h2>
      {wallet ? (
        <>
          <p className="address">
            {wallet.name} · {wallet.account}
          </p>
          <button
            className="primary"
            disabled={busy}
            onClick={async () => {
              wait(true);
              try {
                await wallet.disconnect?.();
                set();
              } catch {
                fail("Could not disconnect. End the session in your wallet.");
              } finally {
                wait(false);
              }
            }}
          >
            Disconnect from desk
          </button>
        </>
      ) : phone ? (
        <>
          <p>
            {isBinance
              ? "Scan with Binance Wallet or open it on this phone. Only approve a connection you started."
              : "Scan with your phone wallet to connect to this desk. Only approve a connection you started."}
          </p>
          {uri ? (
            <>
              <div className="pair-code">
                <QRCodeSVG
                  value={uri}
                  size={240}
                  marginSize={4}
                  title="WalletConnect pairing code"
                />
                <small role="status">
                  Waiting for your wallet · Keep this QR private
                </small>
              </div>
              <a
                className="primary"
                href={
                  isBinance
                    ? "bnc://app.binance.com/cedefi/wc?uri=" +
                      encodeURIComponent(uri)
                    : uri
                }
              >
                Open {isBinance ? "Binance Wallet" : "wallet app"}{" "}
                <ArrowUpRight />
              </a>
            </>
          ) : (
            busy && <p role="status">Preparing secure QR…</p>
          )}
          <button className="inline centered" onClick={cancel}>
            Back to wallets
          </button>
        </>
      ) : (
        <>
          <p>
            Sign a split summary only. No transactions, gas or token approvals.
          </p>
          {phoneEnabled && (
            <button
              className="wallet-choice"
              disabled={busy}
              onClick={() => choose(undefined, "WalletConnect")}
            >
              <span className="wallet-mark wc">
                <QrCode />
              </span>
              <span>
                WalletConnect<small>Scan a QR with your phone</small>
              </span>
              <ChevronRight />
            </button>
          )}
          {(binance || phoneEnabled) && (
            <button
              className="wallet-choice"
              disabled={busy}
              onClick={() =>
                choose(binance, binance ? undefined : "Binance Web3 Wallet")
              }
            >
              <span className="wallet-mark bn">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 1 5.5 7.5 8 10l4-4 4 4 2.5-2.5zM1 12l2.5-2.5L6 12l-2.5 2.5zM9.5 12l2.5-2.5 2.5 2.5-2.5 2.5zM18 12l2.5-2.5L23 12l-2.5 2.5zM12 23l-6.5-6.5L8 14l4 4 4-4 2.5 2.5z" />
                </svg>
              </span>
              <span>
                Binance Web3 Wallet
                <small>
                  {binance
                    ? "Detected in this browser"
                    : "Connect through WalletConnect"}
                </small>
              </span>
              <ChevronRight />
            </button>
          )}
          {providers
            .filter((p) => !p.binance)
            .map((p, i) => (
              <button
                className="wallet-choice"
                key={i}
                disabled={busy}
                onClick={() => choose(p)}
              >
                <span className="wallet-mark">
                  <WalletMinimal />
                </span>
                <span>
                  {p.name}
                  <small>Browser extension</small>
                </span>
                <ChevronRight />
              </button>
            ))}
          <a
            className="inline centered"
            href={url}
            rel="noreferrer"
            target="_blank"
          >
            Open a new desk in MetaMask <ArrowUpRight />
          </a>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!wallet && (
        <button className="inline centered" onClick={() => set()}>
          Continue without a wallet
        </button>
      )}
    </>
  );
}
function Privacy() {
  return (
    <>
      <span className="kicker">Behind the fold</span>
      <h2>Who sees what?</h2>
      <p>
        <b>The fund administrator</b> controls the funds and knows the split.
        Kindfold checks a signed bill, not medical necessity. The administrator
        can still act outside the app.
      </p>
      <p>
        <b>Each recipient</b> gets one receipt, without a donor list. Anyone
        with the link can read that receipt. Demo signatures use public
        fixtures.
      </p>
      <p>
        <b>The public</b> sees commitments, not private transfer amounts.
        Deposits and withdrawals can expose addresses. The AnomaPay prover sees
        witness data.
      </p>
      <p>
        <b>This desk</b> runs the AnomaPay SDK locally with two synthetic
        inputs. It never broadcasts. Actual payments are signed separately in
        AnomaPay Business.
      </p>
      <a
        className="inline"
        href="https://docs.anoma.net/anoma-pay-privacy-guarantees"
        rel="noreferrer"
        target="_blank"
      >
        AnomaPay privacy model <ArrowUpRight />
      </a>
    </>
  );
}
function App() {
  const [desk, ready] = useState<Desk>();
  const [broken, breakSdk] = useState(false);
  const [sheet, open] = useState<Sheet>();
  const [terms, setTerms] = useState(initial);
  const [previous, store] = useState<SignedBill>();
  const [wallet, setWallet] = useState<Wallet>();
  const [busy, wait] = useState(false);
  const [notice, say] = useState("");
  const [refusal, reject] = useState("");
  const [result, complete] = useState<Result>();
  const [receipt, show] = useState<Receipt>();
  const guard = useRef(new Once<Result>());
  const amounts = split(terms);
  const contributions = [terms.first, total - terms.first];
  const current = useMemo(() => desk?.issue(terms), [desk, terms]);
  useEffect(() => {
    sdk.then(ready).catch(() => breakSdk(true));
  }, []);
  useEffect(() => {
    if (!wallet) return;
    const reset = (accounts: readonly string[]) => {
      if (accounts[0]?.toLowerCase() === wallet.account.toLowerCase()) return;
      setWallet(undefined);
      void wallet.disconnect?.().catch(() => {});
    };
    const disconnected = () => setWallet(undefined);
    wallet.provider.on("accountsChanged", reset);
    wallet.provider.on("disconnect", disconnected);
    return () => {
      wallet.provider.removeListener("accountsChanged", reset);
      wallet.provider.removeListener("disconnect", disconnected);
    };
  }, [wallet]);
  function present(next?: Sheet) {
    if (!busy) {
      say("");
      reject("");
      open(next);
    }
  }
  function change(next: Terms) {
    store(current);
    setTerms(next);
    present();
  }
  function stale() {
    if (!desk) return;
    const old =
      previous ?? desk.issue({ ...initial, bill: total, revision: 1 });
    try {
      desk.check(old, terms, digest(old.bill));
    } catch (e) {
      reject((e as Error).message);
    }
  }
  async function approve() {
    if (!desk || !current || busy) return;
    wait(true);
    say("");
    try {
      const consent = wallet
        ? await signApproval(wallet, current.bill)
        : digest(current.bill);
      const settled = guard.current.run(() =>
        desk.settle(current, terms, consent),
      );
      complete(settled);
      open("handoff");
    } catch {
      say(
        wallet
          ? "Wallet approval or verification failed. Nothing moved."
          : "Could not authorize the action. Nothing moved.",
      );
    } finally {
      wait(false);
    }
  }
  function view(item: Receipt) {
    try {
      desk!.verifyReceipt(item);
      show(item);
      present("receipt");
    } catch {
      say("Receipt signature failed.");
    }
  }
  function retry() {
    if (
      result &&
      guard.current.run(() => {
        throw Error();
      }) === result
    ) {
      say(
        "This draft is already prepared. No new outputs created. Check any payments separately in AnomaPay.",
      );
    }
  }
  if (fragment.startsWith("receipt="))
    return (
      <main className="reader">
        <Brand />
        <div className="paper">
          {broken ? (
            "SDK unavailable."
          ) : desk ? (
            <Reader desk={desk} />
          ) : (
            "Checking signature…"
          )}
        </div>
        <a className="inline" href={home}>
          <ArrowUpLeft />
          Open a new desk
        </a>
      </main>
    );
  return (
    <>
      <header>
        <div className="wrap between">
          <Brand />
          <nav>
            <button
              className="active"
              onClick={() =>
                document
                  .getElementById("fund")
                  ?.scrollIntoView({ block: "center" })
              }
            >
              Fund desk
            </button>
            <button
              onClick={() => present(result ? "handoff" : "review")}
              disabled={!current}
            >
              Live payout
            </button>
            <button onClick={() => present("verify")}>Verify on BSC</button>
          </nav>
          <div className="actions">
            <button className="wallet" onClick={() => present("wallet")}>
              <WalletMinimal />
              {wallet ? short(wallet.account) : "Connect wallet"}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap grid">
        <section className="story">
          <span className="kicker">
            <span className="dot" />
            Private medical aid
          </span>
          <h1>
            Fund the care.
            <br />
            <em>Return the rest.</em>
          </h1>
          <p>
            When the bill drops, pay the clinic and refund each supporter in one
            private split.
          </p>
          <div className="art">
            <img
              src={art}
              alt="A folded paper dove carries a heart-sealed envelope over a hillside clinic."
            />
          </div>
        </section>
        <section id="fund" className={"paper " + (result ? "done" : "")}>
          <span className="kicker">Case {caseId}</span>
          <h2>Maple Care Fund</h2>
          <div className="figures">
            <div>
              Raised<strong>$100</strong>
            </div>
            <ArrowRight className="flow" />
            <div>
              Final bill
              <strong>
                {money(terms.bill)}
                {!result && (
                  <button
                    className="edit"
                    aria-label="Edit final bill"
                    onClick={() => present("edit")}
                  >
                    <PencilLine />
                  </button>
                )}
              </strong>
            </div>
            <div>
              To return<strong>{money(total - terms.bill)}</strong>
            </div>
          </div>
          <div className="bar" aria-label="Share of funds">
            {amounts.map((a, i) => (
              <span key={i} style={{ width: a / 100 + "%" }} />
            ))}
          </div>
          {result && (
            <div className="proof" role="status">
              <ShieldCheck />
              <span>
                <b>AnomaPay draft verified</b>
                <small>
                  {result.inputs} inputs · {result.receipts.length} matched
                  outputs · Not broadcast
                </small>
              </span>
            </div>
          )}
          <div className="between sub">
            <span>{result ? "Individual statements" : "Payout split"}</span>
            {result ? (
              <span>Open to share</span>
            ) : (
              <button className="inline" onClick={() => present("edit")}>
                Edit split <PencilLine />
              </button>
            )}
          </div>
          <div className="outputs">
            {roles.map((role, i) => {
              const item = result?.receipts.find((r) => r.line.index === i);
              return (
                <button
                  className="row"
                  key={role}
                  onClick={() => (item ? view(item) : present("edit"))}
                  disabled={!!result && !item}
                >
                  <span className="tile">
                    {!i ? <Hospital /> : <HandHeart />}
                  </span>
                  <span>
                    {role}
                    <small>
                      {!i
                        ? "Revised bill"
                        : "Refund on " + money(contributions[i - 1])}
                    </small>
                  </span>
                  <b>{money(amounts[i])}</b>
                  {item && <ChevronRight />}
                </button>
              );
            })}
          </div>
          {result ? (
            <>
              <div className="between panel">
                <span>
                  Action <code>{short(result.root)}</code>
                </span>
                <button className="inline" onClick={() => present("public")}>
                  Public view <ArrowRight />
                </button>
              </div>
              <button className="primary" onClick={() => present("handoff")}>
                Prepare live batch <ArrowRight />
              </button>
              <div className="between">
                <button className="inline" onClick={retry}>
                  <RotateCcw />
                  Reopen draft status
                </button>
                <a className="inline" href={home}>
                  New split <ArrowRight />
                </a>
              </div>
            </>
          ) : (
            <>
              <button
                className="primary"
                disabled={!current}
                onClick={() => {
                  present("review");
                }}
              >
                {broken
                  ? "SDK unavailable · Reload"
                  : current
                    ? "Review split"
                    : "Starting AnomaPay…"}
                <ArrowRight />
              </button>
              <p className="note center">
                Real USDT moves only in AnomaPay Business
              </p>
            </>
          )}
          {notice && !sheet && (
            <p role="status" className="note">
              {notice}
            </p>
          )}
        </section>
      </main>
      <footer className="wrap between">
        <span className="inline">
          <LockKeyhole />
          Built with{" "}
          <a
            href="https://docs.anoma.net/transfers"
            target="_blank"
            rel="noreferrer"
          >
            AnomaPay SDK
          </a>
        </span>
        <button className="inline" onClick={() => present("privacy")}>
          How privacy works <ArrowUpRight />
        </button>
      </footer>
      {sheet && (
        <Modal key={sheet} label={sheet} close={() => present()}>
          {sheet === "edit" && <Change terms={terms} save={change} />}
          {sheet === "privacy" && <Privacy />}
          {sheet === "public" && result && (
            <>
              <span className="kicker">Local preview · Not broadcast</span>
              <h2>Inside the draft</h2>
              <p>
                Compare these opaque commitments with the individual receipts.
                The action root links the outputs without listing a name or
                amount.
              </p>
              <div className="panel">
                <span className="between">
                  <b>Action root</b>
                  <CopyValue value={result.root} />
                </span>
                <code>{result.root}</code>
                <hr />
                <b>Output commitments</b>
                {result.receipts.map(({ line }) => (
                  <span className="between" key={line.commitment}>
                    <code>{short(line.commitment)}</code>
                    <CopyValue value={line.commitment} />
                  </span>
                ))}
              </div>
              <p className="note">
                Simplified action fields. The real chain also reveals timing,
                nullifiers, contract activity and, for deposits and withdrawals,
                public addresses.
              </p>
              <button className="primary" onClick={() => present("verify")}>
                Inspect a real BSC transaction <ArrowRight />
              </button>
            </>
          )}
          {sheet === "wallet" && (
            <WalletPicker
              wallet={wallet}
              set={(w) => {
                setWallet(w);
                present();
              }}
            />
          )}
          {sheet === "verify" && <Verify amounts={amounts} />}
          {sheet === "handoff" && (
            <Handoff
              amounts={amounts}
              demo={desk?.fixtures ?? []}
              verify={() => present("verify")}
            />
          )}
          {sheet === "receipt" && receipt && (
            <ReceiptCard receipt={receipt} share />
          )}
          {sheet === "review" && current && (
            <>
              <span className="kicker">
                {caseId} · Revision {terms.revision}
              </span>
              <h2>Review the split</h2>
              <div className="inline positive">
                <ShieldCheck />
                Demo clinic signed this revision
              </div>
              <div className="panel">
                {roles.map((r, i) => (
                  <span className="between" key={r}>
                    {r}
                    <b>{money(amounts[i])}</b>
                  </span>
                ))}
                <hr />
                <span className="between">
                  Total <b>100 USDT</b>
                </span>
              </div>
              <p>
                Check the $100 split locally. For a live transfer, the next step
                scales it to 1 USDT plus fees on BNB Smart Chain. Only AnomaPay
                Business can send it.
              </p>
              <button disabled={busy} className="inline" onClick={stale}>
                <RotateCcw />
                Try previous bill ·{" "}
                {previous ? money(previous.bill.outputs[0].cents) : "$100"}
              </button>
              {refusal && (
                <p className="error inline" role="status">
                  <XCircle />
                  {refusal}
                </p>
              )}
              {notice && (
                <p className="error" role="alert">
                  {notice}
                </p>
              )}
              <button className="primary" disabled={busy} onClick={approve}>
                {busy
                  ? "Checking approval…"
                  : wallet
                    ? "Sign split summary"
                    : "Prepare split"}
                <Check />
              </button>
              <p className="note center">
                {wallet
                  ? "BNB Chain message · " + short(wallet.account) + " · No gas"
                  : "No wallet needed · No payment yet"}
              </p>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
