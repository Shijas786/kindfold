import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowUpLeft,
  CheckCircle2,
  ChevronRight,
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
import heart from "../heart.svg";
import {
  roles,
  money,
  short,
  digest,
  initial,
  type Terms,
  type Fund,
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
import { Create, Revise, Progress, Breakdown } from "./forms";
import { Handoff, MainnetRun, Verify } from "./live";
import type { RequestId } from "./requests";

type Sheet =
  "reset" | "wallet" | "receipt" | "privacy" | "verify" | "handoff" | "public";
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
            <b>Share statement</b>
            <p>
              Anyone with the link can see this amount. No other payout is
              included.
            </p>
            <CopyValue label="Copy link" value={url} />
          </div>
        </div>
      )}
      <p className="note">
        Local draft signed with public test keys. It is not proof of identity or
        payment.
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
        You enter the bill. Kindfold checks the split, not clinic identity or
        medical necessity. If you sign, your wallet sees the split amounts.
      </p>
      <p>
        <b>Each recipient</b> can receive a draft statement without a donor
        list. Anyone with the link can read its amount. Draft signatures use
        public test keys.
      </p>
      <p>
        <b>The public</b> sees commitments, not private transfer amounts.
        Deposits and withdrawals can expose addresses. The AnomaPay prover sees
        witness data.
      </p>
      <p>
        <b>This desk</b> runs the AnomaPay SDK locally with two synthetic
        inputs. It never broadcasts. When you open a Personal request, the
        AnomaPay URL contains one recipient address, token and amount. This link
        can appear in browser history. Keep it private.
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
  const [fund, setFund] = useState<Fund>();
  const [editing, edit] = useState(false);
  const [creating, create] = useState(true);
  const [previous, store] = useState<Terms>();
  const [signedBy, sign] = useState<string>();
  const [payees, setPayees] = useState(["", "", ""]);
  const [requested, setRequested] = useState<RequestId[]>([]);
  const terms = fund?.terms;
  const sample = terms?.caseId === initial.caseId;
  const [wallet, setWallet] = useState<Wallet>();
  const [busy, wait] = useState(false);
  const [notice, say] = useState("");
  const [refusal, reject] = useState("");
  const [result, complete] = useState<Result>();
  const [receipt, show] = useState<Receipt>();
  const current = useMemo(
    () => (desk && terms ? desk.issue(terms) : undefined),
    [desk, terms],
  );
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
  function start(next: Fund) {
    setFund(next);
    create(false);
    edit(next.terms.revision === 1);
    store(
      next.terms.revision === 1
        ? undefined
        : { ...next.terms, bill: next.terms.total, revision: 1 },
    );
    present();
  }
  function change(next: Terms) {
    if (!fund || result) return;
    store(fund.terms);
    setFund({ ...fund, terms: next });
    edit(false);
    present();
  }
  function stale() {
    if (!desk || !terms || !previous) return;
    const old = desk.issue(previous);
    try {
      desk.check(old, terms, digest(old.bill));
    } catch (e) {
      reject((e as Error).message);
    }
  }
  async function approve(withWallet: boolean) {
    if (!desk || !current || !terms || busy || result) return;
    const signer = withWallet ? wallet : undefined;
    if (withWallet && !signer) return;
    wait(true);
    say("");
    try {
      const consent = signer
        ? await signApproval(signer, current.bill)
        : digest(current.bill);
      const draft = desk.settle(current, terms, consent);
      draft.receipts.forEach(desk.verifyReceipt);
      sign(signer?.account);
      complete(draft);
      open("handoff");
    } catch {
      say(
        signer
          ? "Wallet signature or draft verification failed. Nothing moved."
          : "Could not check the draft. Nothing moved.",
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
            <button onClick={() => present("privacy")}>Privacy</button>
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
            When the bill drops, calculate each supporter’s refund. No wallet
            needed to start.
          </p>
        </section>
        <section id="fund" className={"paper " + (result ? "done" : "")}>
          {creating || !fund || !terms ? (
            <Create start={start} previous={fund} />
          ) : editing ? (
            <Revise
              fund={fund}
              save={change}
              back={() => {
                if (terms.revision === 1) create(true);
                else edit(false);
              }}
            />
          ) : (
            <>
              <Progress step={result ? 4 : 3} />
              <span className="kicker fund-name">
                {sample ? "Sample · " : ""}
                {fund.name} · v{terms.revision}
              </span>
              <h2>{result ? "Payout plan" : "Review refunds"}</h2>
              {!result && (
                <div className="between sub">
                  <span>{terms.caseId}</span>
                  <button
                    className="inline"
                    onClick={() => {
                      present();
                      edit(true);
                    }}
                    disabled={busy}
                  >
                    Revise bill <PencilLine />
                  </button>
                </div>
              )}
              <Breakdown terms={terms} />
              {result ? (
                <>
                  <div className="proof" role="status">
                    <ShieldCheck />
                    <span>
                      <b>AnomaPay draft verified</b>
                      <small>
                        {result.inputs} inputs · {result.receipts.length}{" "}
                        outputs · Not broadcast
                      </small>
                      {signedBy && (
                        <small>Summary signed by {short(signedBy)}</small>
                      )}
                    </span>
                  </div>
                  <button
                    className="primary"
                    onClick={() => present("handoff")}
                  >
                    {requested.length
                      ? "View payment requests"
                      : "Pay with AnomaPay"}{" "}
                    <ArrowRight />
                  </button>
                  <button
                    className="inline centered"
                    onClick={() => present("verify")}
                  >
                    Verify on BSC <ShieldCheck />
                  </button>
                  <details>
                    <summary>Draft statements and commitments</summary>
                    {result.receipts.map((r) => (
                      <button
                        key={r.line.index}
                        className="row"
                        onClick={() => view(r)}
                      >
                        {roles[r.line.index]} <b>{money(r.line.cents)}</b>
                        <ChevronRight />
                      </button>
                    ))}
                    <button
                      className="inline"
                      onClick={() => present("public")}
                    >
                      View draft commitments <ArrowRight />
                    </button>
                  </details>
                  <p className="note">
                    Check your history before paying. This desk cannot detect
                    repeat payments in AnomaPay.
                  </p>
                </>
              ) : (
                <>
                  <p className="note">
                    {sample
                      ? "The sample scales this split to 1 USDT."
                      : "The full split will be prepared in USDT."}{" "}
                    Fees are separate. Approve real payments only in AnomaPay.
                  </p>
                  <button
                    className="primary"
                    disabled={busy || !current}
                    onClick={() => approve(false)}
                  >
                    {broken
                      ? "SDK unavailable · Reload"
                      : busy
                        ? "Checking summary…"
                        : !current
                          ? "Starting AnomaPay…"
                          : "Prepare payment"}{" "}
                    <ArrowRight />
                  </button>
                  <button
                    className="inline centered"
                    disabled={busy || !current}
                    onClick={() => (wallet ? approve(true) : present("wallet"))}
                  >
                    <WalletMinimal />
                    {wallet
                      ? "Sign summary & prepare"
                      : "Optional: connect to sign"}
                  </button>
                  {wallet && (
                    <p className="note center">
                      BNB Chain · Split amounts visible to wallet · No gas
                    </p>
                  )}
                  {previous && (
                    <details>
                      <summary>Revision history</summary>
                      <p className="note">
                        v{previous.revision} · {money(previous.bill)} replaced
                        by v{terms.revision} · {money(terms.bill)}
                      </p>
                      <button
                        disabled={busy}
                        className="inline"
                        onClick={stale}
                      >
                        <RotateCcw /> Check previous bill
                      </button>
                      {refusal && (
                        <p className="error inline" role="status">
                          <XCircle />
                          {refusal}
                        </p>
                      )}
                    </details>
                  )}
                </>
              )}
              <div className="between reset">
                <span className="note">Reload clears this fund</span>
                <button
                  className="inline"
                  disabled={busy}
                  onClick={() => present("reset")}
                >
                  New fund <ArrowRight />
                </button>
              </div>
            </>
          )}
          {notice && !sheet && (
            <p role="status" className="note">
              {notice}
            </p>
          )}
        </section>
        <MainnetRun />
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
          {sheet === "reset" && (
            <>
              <h2>Start a new fund?</h2>
              <p>
                This clears the current plan and statements. It cannot cancel a
                payment in AnomaPay.
              </p>
              <a className="primary" href={home}>
                Clear & start again <ArrowRight />
              </a>
              <button className="inline centered" onClick={() => present()}>
                Keep this fund
              </button>
            </>
          )}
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
          {sheet === "verify" && (
            <Verify
              terms={result ? terms : undefined}
              business={requested.includes("Business")}
            />
          )}
          {sheet === "handoff" && terms && result && (
            <Handoff
              terms={terms}
              payees={payees}
              set={setPayees}
              requested={requested}
              setRequested={setRequested}
              demo={desk?.fixtures ?? []}
              verify={() => present("verify")}
            />
          )}
          {sheet === "receipt" && receipt && (
            <ReceiptCard receipt={receipt} share />
          )}
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
