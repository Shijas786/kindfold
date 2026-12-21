import { useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { isValidPayAddress } from "@anomaorg/anoma-app-sdk";
import {
  roles,
  short,
  initial,
  split,
  type Terms,
  paymentAmounts,
  matchesAmount,
  amount,
} from "./fund";
import { Progress } from "./forms";
import { lookup, mainnetRun, sample, validHash, type Evidence } from "./chain";
import { CopyValue } from "./common";
import art from "./dove.webp";

export function MainnetRun() {
  const [busy, setBusy] = useState(false);
  const [checks, setChecks] = useState<PromiseSettledResult<Evidence>[]>([]);
  const finalized = checks.filter(
    (c) => c.status === "fulfilled" && c.value.final,
  ).length;
  async function verify() {
    setBusy(true);
    setChecks([]);
    setChecks(
      await Promise.allSettled(mainnetRun.map(({ hash }) => lookup(hash))),
    );
    setBusy(false);
  }
  return (
    <section className="run" aria-labelledby="run-title">
      <div className="between">
        <div>
          <span className="kicker">BNB Smart Chain · Mainnet</span>
          <h2 id="run-title">Payout proof</h2>
        </div>
        <div className="art">
          <img
            src={art}
            alt="A paper dove carries an envelope over a hillside clinic."
          />
        </div>
      </div>
      <p>
        One clinic payment and two refunds, sent separately in AnomaPay
        Personal. Kindfold didn’t send or batch them.
      </p>
      <div className="run-links">
        {mainnetRun.map(({ role, hash }, index) => {
          const check = checks[index];
          return (
            <a
              key={hash}
              href={"https://bscscan.com/tx/" + hash}
              target="_blank"
              rel="noreferrer"
            >
              <span>{role}</span>
              <code>{hash.slice(0, 6)}…{hash.slice(-4)}</code>
              <span>
                BscScan <ArrowUpRight />
              </span>
              {check && (
                <small>
                  {check.status === "rejected"
                    ? "Check failed · Try again"
                    : (check.value.final ? "Finalized" : "Not yet final") +
                      " · Block " +
                      check.value.block}
                </small>
              )}
            </a>
          );
        })}
      </div>
      <p>
        The sender reported the roles. BSC confirms Anoma execution, not private
        amounts or recipients.
      </p>
      <button className="inline" disabled={busy} onClick={verify}>
        <ShieldCheck />
        <span aria-live="polite">
          {busy
            ? "Checking BSC…"
            : checks.length
              ? finalized + " of 3 finalized · Check again"
              : "Verify all 3 on BSC"}
        </span>
      </button>
    </section>
  );
}

export function Handoff({
  terms,
  payees,
  set,
  demo,
  verify,
}: {
  terms: Terms;
  payees: string[];
  set: (payees: string[]) => void;
  demo: string[];
  verify: () => void;
}) {
  const amounts = split(terms);
  const payments = paymentAmounts(terms);
  const isSample = terms.caseId === initial.caseId;
  const total = isSample ? "1" : amount(terms.total);
  const [locked, lock] = useState(false);
  const valid = payees.map(
    (address, i) =>
      !amounts[i] ||
      (isValidPayAddress(address) &&
        !demo.includes(address) &&
        payees.filter((a) => a === address).length === 1),
  );
  return (
    <>
      <span className="kicker">BSC mainnet · Real USDT</span>
      <h2>{locked ? "Review batch" : "Pay in AnomaPay"}</h2>
      <p>
        {isSample ? "The sample is scaled to " : "This plan pays "}
        <b>{total} USDT plus fees</b>.{" "}
        {locked
          ? "Only proceed if you authorize this spend."
          : "Enter a distinct AnomaPay address for every recipient. Confirm each one privately."}
      </p>
      {roles.map(
        (role, i) =>
          amounts[i] > 0 && (
            <div className="field" key={role}>
              <span className="between">
                {role}
                <b>{payments[i]} USDT</b>
              </span>
              {locked ? (
                <span className="between address">
                  <code>{payees[i]}</code>
                  <CopyValue value={payees[i]} label="Address" />
                </span>
              ) : (
                <>
                  <input
                    aria-label={role + " AnomaPay address"}
                    maxLength={200}
                    autoComplete="off"
                    spellCheck="false"
                    placeholder="AnomaPay address, not 0x…"
                    value={payees[i]}
                    onChange={(e) =>
                      set(
                        payees.map((a, j) =>
                          i === j ? e.target.value.trim() : a,
                        ),
                      )
                    }
                  />
                  {payees[i] && (
                    <small className={valid[i] ? "positive" : "error"}>
                      {valid[i]
                        ? "Address checksum valid"
                        : "Use a distinct, valid AnomaPay address. Test identities are blocked."}
                    </small>
                  )}
                </>
              )}
            </div>
          ),
      )}
      {locked ? (
        <>
          <p>
            Start a new payroll cycle. Copy the addresses and amounts above.
            Compare each full address after pasting. Confirm BNB Smart Chain,
            USDT and a single shielded batch. Stop if fees reduce a payout, a
            minimum applies or the batch splits.
          </p>
          <a
            className="primary"
            href="https://anomapay.app/business/enter"
            target="_blank"
            rel="noreferrer"
          >
            Open AnomaPay Business <ArrowUpRight />
          </a>
          <p className="note">
            Only AnomaPay can move funds. Approve once there, then wait for
            finality. Never retry an uncertain payment.
          </p>
          <div className="between">
            <button className="inline" onClick={() => lock(false)}>
              Edit plan
            </button>
            <button className="inline" onClick={verify}>
              Verify on BSC <ArrowRight />
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="note">
            Only checks format and uniqueness, not ownership. Data stays in this
            tab. Never paste keys or seed phrases.
          </p>
          <button
            className="primary"
            disabled={!valid.every(Boolean) || !demo.length}
            onClick={() => lock(true)}
          >
            Review {total} USDT batch <ArrowRight />
          </button>
        </>
      )}
    </>
  );
}
export function Verify({ terms }: { terms?: Terms }) {
  const payments = terms && paymentAmounts(terms);
  const amounts = terms && split(terms);
  const [hash, setHash] = useState("");
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [proof, show] = useState<Evidence>();
  const [tag, match] = useState("");
  const [deltas, record] = useState(["", "", ""]);
  async function check(input: string) {
    wait(true);
    show(undefined);
    fail("");
    match("");
    record(["", "", ""]);
    setHash(input);
    try {
      show(await lookup(input));
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const example = proof?.hash.toLowerCase() === sample;
  const transfer = mainnetRun.find((t) => t.hash === proof?.hash.toLowerCase());
  return (
    <>
      {terms ? (
        <Progress step={5} />
      ) : (
        <span className="kicker">BNB Smart Chain · Read only</span>
      )}
      <h2>Verify on BSC</h2>
      <p>
        Check a public hash against the Anoma protocol adapter. Only the
        transaction hash goes to the BSC node.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void check(hash.trim());
        }}
      >
        <label className="field">
          BSC transaction hash
          <input
            placeholder="0x…"
            disabled={busy}
            value={hash}
            onChange={(e) => {
              setHash(e.target.value);
              show(undefined);
              fail("");
            }}
          />
        </label>
        <button disabled={busy || !hash} className="primary">
          {busy ? "Reading BSC…" : "Verify transaction"} <ShieldCheck />
        </button>
      </form>
      <div className="run-options">
        <b>Mainnet proof · AnomaPay Personal</b>
        {mainnetRun.map(({ role, hash }) => (
          <button
            key={hash}
            className="inline"
            disabled={busy}
            onClick={() => check(hash)}
          >
            {role} <ArrowRight />
          </button>
        ))}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {proof && (
        <div aria-live="polite">
          <div className="panel">
            <b className="inline">
              <CheckCircle2 />
              {proof.final ? "Finalized" : "Included, not final"} · Block{" "}
              {proof.block.toString()}
            </b>
            {proof.actions.map((a) => (
              <p key={a.actionTreeRoot}>
                {a.nullifiers.length} inputs · {a.commitments.length}{" "}
                commitments
                <br />
                <code>Root {short(a.actionTreeRoot)}</code>
              </p>
            ))}
            <a
              className="inline"
              href={"https://bscscan.com/tx/" + proof.hash}
              target="_blank"
              rel="noreferrer"
            >
              View on BscScan <ArrowUpRight />
            </a>
          </div>
          <p>
            {transfer &&
              `AnomaPay Personal run · ${transfer.role} (sender-reported). This is separate from any current draft. `}
            {example
              ? "Public example only. This is not a Kindfold payout. "
              : ""}
            Commitments can include fees or change. The hash alone cannot prove
            who received how much.
          </p>
          <details>
            <summary>Match an output commitment</summary>
            <p>
              Use a commitment from the actual transfer. Local draft commitments
              won’t match.
            </p>
            <input
              aria-label="Output commitment"
              placeholder="0x… from your private receipt"
              value={tag}
              onChange={(e) => match(e.target.value.trim())}
            />
            {tag && (
              <p>
                {validHash(tag) &&
                proof.actions.some((a) =>
                  a.commitments.some(
                    (c) => c.toLowerCase() === tag.toLowerCase(),
                  ),
                )
                  ? "Included in this transaction."
                  : "No matching output."}
              </p>
            )}
          </details>
          {!transfer && !example && amounts && payments && (
            <details>
              <summary>Reconcile the recipient amounts</summary>
              <p>
                Enter each recipient’s independently observed net increase,
                excluding unrelated activity. Omit thousands separators and use
                a decimal point for more than two places. These checks are
                self-reported, not on-chain evidence.
              </p>
              {roles.map(
                (r, i) =>
                  amounts[i] > 0 && (
                    <label key={r} className="field">
                      {r} · expected {payments[i]} USDT
                      <input
                        inputMode="decimal"
                        value={deltas[i]}
                        onChange={(e) =>
                          record(
                            deltas.map((d, j) =>
                              j === i ? e.target.value : d,
                            ),
                          )
                        }
                      />
                    </label>
                  ),
              )}
              <p>
                {!proof.final ||
                !proof.actions.some(
                  (a) => a.commitments.length >= amounts.filter(Boolean).length,
                )
                  ? "No finalized action with enough outputs."
                  : deltas.every(
                        (v, i) => !amounts[i] || matchesAmount(v, payments[i]),
                      )
                    ? "All reported deltas match the current split."
                    : "Waiting for matching deltas."}
              </p>
            </details>
          )}
        </div>
      )}
    </>
  );
}
