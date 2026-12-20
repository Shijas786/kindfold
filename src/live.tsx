import { useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { isValidPayAddress } from "@anomaorg/anoma-app-sdk";
import { roles, short, scaled } from "./fund";
import { lookup, sample, validHash, type Evidence } from "./chain";
import { CopyValue } from "./common";
export function Handoff({
  amounts,
  demo,
  verify,
}: {
  amounts: number[];
  demo: string[];
  verify: () => void;
}) {
  const [payees, set] = useState(["", "", ""]);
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
      <span className="kicker">Optional · BSC mainnet · Real USDT</span>
      <h2>Prepare a live batch</h2>
      <p>
        The $100 draft stays here. This separate payment uses 1 USDT plus fees.
        Enter distinct AnomaPay addresses you control and record their starting
        balances.
      </p>
      {roles.map(
        (role, i) =>
          amounts[i] > 0 && (
            <div className="field" key={role}>
              <span className="between">
                {role}
                <b>{scaled(amounts[i])} USDT</b>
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
                        : "Use a distinct, valid non-demo address."}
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
              Check transaction <ArrowRight />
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
            Review 1 USDT batch <ArrowRight />
          </button>
        </>
      )}
    </>
  );
}
export function Verify({ amounts }: { amounts: number[] }) {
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
  return (
    <>
      <span className="kicker">BNB Smart Chain · Read only</span>
      <h2>Check a transfer</h2>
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
      {!proof && (
        <button
          className="inline centered"
          disabled={busy}
          onClick={() => check(sample)}
        >
          Try an unrelated public example <ArrowRight />
        </button>
      )}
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
          {!example && (
            <details>
              <summary>Reconcile the 1 USDT batch</summary>
              <p>
                Enter each recipient’s independently observed net increase,
                excluding unrelated activity. These checks are self-reported,
                not on-chain evidence.
              </p>
              {roles.map(
                (r, i) =>
                  amounts[i] > 0 && (
                    <label key={r} className="field">
                      {r} · USDT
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
                        (v, i) =>
                          !amounts[i] ||
                          (/^(?:0?\.\d{1,4}0*|1(?:\.0+)?)$/.test(v) &&
                            Number(v) === amounts[i] / 10000),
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
