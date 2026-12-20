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
  Volume2,
  VolumeX,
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
import { Modal, chime, CopyValue } from "./common";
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
        Demo receipt · {line.caseId} / v{line.revision}
      </span>
      <h2>
        {roles[line.index]} {line.index ? "refund" : "payment"}
      </h2>
      <div className="display">
        {money(line.cents)} <small>USDT</small>
      </div>
      <b className="inline">
        <CheckCircle2 />
        Demo signature verified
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
function WalletPicker({
  wallet,
  set,
}: {
  wallet?: Wallet;
  set: (w?: Wallet) => void;
}) {
  const [error, fail] = useState(false),
    [busy, wait] = useState(false);
  const providers = discover();
  async function choose(p: Provider) {
    wait(true);
    fail(false);
    try {
      set(await connect(p));
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  const url =
    "https://link.metamask.io/dapp/" + location.host + location.pathname;
  return (
    <>
      <span className="kicker">Optional · EIP-712</span>
      <h2>{wallet ? "Connected wallet" : "Connect wallet"}</h2>
      <p>
        Sign a demo message on BSC Testnet (97). No transactions, gas, or token
        approvals. You can also try it without a wallet.
      </p>
      {wallet ? (
        <>
          <p className="address">
            {wallet.name} · {wallet.account}
          </p>
          <button className="primary" onClick={() => set()}>
            Disconnect from desk
          </button>
        </>
      ) : (
        <>
          {providers.map((p, i) => (
            <button
              key={i}
              disabled={busy}
              className="primary"
              onClick={() => choose(p)}
            >
              {p.name}
              <ArrowRight />
            </button>
          ))}
          {!providers.length && (
            <p className="note">
              No browser wallet detected. Open this page in a wallet browser or
              scan below.
            </p>
          )}
          <div className="share">
            <QRCodeSVG value={url} size={110} />
            <div>
              <b>On your phone</b>
              <p>Open a fresh desk in the MetaMask browser.</p>
              <a className="inline" href={url} rel="noreferrer" target="_blank">
                Open MetaMask <ArrowUpRight />
              </a>
            </div>
          </div>
          {error && (
            <p className="error">
              Connection declined or unavailable. Try again or continue without
              a wallet.
            </p>
          )}
          <button className="inline centered" onClick={() => set()}>
            Use demo signer instead
          </button>
        </>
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
  const [sound, toggle] = useState(true);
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
    const reset = () => setWallet(undefined);
    wallet.provider.on("accountsChanged", reset);
    wallet.provider.on("disconnect", reset);
    return () => {
      wallet.provider.removeListener("accountsChanged", reset);
      wallet.provider.removeListener("disconnect", reset);
    };
  }, [wallet]);
  const play = (notes: number[]) => {
    if (sound) chime(notes);
  };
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
    play([392, 523]);
  }
  function stale() {
    if (!desk) return;
    const old =
      previous ?? desk.issue({ ...initial, bill: total, revision: 1 });
    try {
      desk.check(old, terms, digest(old.bill));
    } catch (e) {
      reject((e as Error).message);
      play([294, 220]);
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
      open(undefined);
      play([392, 523, 659, 784]);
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
      say("Already processed. Same action, no duplicate outputs.");
      play([440, 330]);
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
            <button onClick={() => present("handoff")}>Live payout</button>
            <button onClick={() => present("verify")}>Verify on BSC</button>
          </nav>
          <div className="actions">
            <button
              className="icon"
              aria-label={sound ? "Mute sound" : "Enable sound"}
              onClick={() => {
                if (!sound) chime([523, 659]);
                toggle(!sound);
              }}
            >
              {sound ? <Volume2 /> : <VolumeX />}
            </button>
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
          <div className="between">
            <span className="kicker">Case {caseId}</span>
            <span className="pill">
              {result ? (
                <>
                  <CheckCircle2 />
                  Demo complete
                </>
              ) : (
                <>Interactive demo</>
              )}
            </span>
          </div>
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
                <b>One authorized SDK action</b>
                <small>
                  {result.inputs} inputs · {result.receipts.length} matched
                  outputs · Not broadcast
                </small>
              </span>
            </div>
          )}
          <div className="between sub">
            <span>{result ? "Individual receipts" : "Payout split"}</span>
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
              <div className="between">
                <button className="inline" onClick={retry}>
                  <RotateCcw />
                  Retry action
                </button>
                <a className="inline" href={home}>
                  New demo <ArrowRight />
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
                  play([523, 659]);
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
                Local simulation · No funds will move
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
        <Modal label={sheet} close={() => present()}>
          {sheet === "edit" && <Change terms={terms} save={change} />}
          {sheet === "privacy" && <Privacy />}
          {sheet === "public" && result && (
            <>
              <span className="kicker">Local preview · Not broadcast</span>
              <h2>What the chain sees</h2>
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
                One local AnomaPay action. The fund covers any live fees
                separately. No broadcast, proof service or network fee in this
                demo.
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
                    ? "Sign demo with wallet"
                    : "Approve demo split"}
                <Check />
              </button>
              <p className="note center">
                {wallet
                  ? "BSC Testnet message · " +
                    short(wallet.account) +
                    " · No gas"
                  : "No wallet needed · Demo signer only"}
              </p>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
