import { useRef, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import {
  canEditAddress,
  canRequest,
  deltasMatch,
  enoughOutputs,
  payoutRequests,
  type RequestId,
} from "./requests";
import {
  roles,
  short,
  initial,
  split,
  type Terms,
  paymentAmounts,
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
        A fund organizer used AnomaPay Personal to send a clinic payment and two
        refunds as separate transfers.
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
              <code>
                {hash.slice(0, 6)}…{hash.slice(-4)}
              </code>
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
      <p>BSC confirms the transfers. Who received what stays private.</p>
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
  requested,
  setRequested,
  verify,
}: {
  terms: Terms;
  payees: string[];
  set: (payees: string[]) => void;
  demo: string[];
  requested: RequestId[];
  setRequested: (requests: RequestId[]) => void;
  verify: () => void;
}) {
  const requests = payoutRequests(terms, payees, demo);
  const isSample = terms.caseId === initial.caseId;
  const total = isSample ? "1" : amount(terms.total);
  const started = requested.length > 0;
  const business = requested.includes("Business");
  const ready = requests.every(({ url }) => url);
  const editable = requests.some(({ role }) => canEditAddress(requested, role));
  const [review, setReview] = useState(started && (ready || !editable));
  const heading = useRef<HTMLHeadingElement>(null);

  function switchStep(next: boolean) {
    setReview(next);
    heading.current?.closest("dialog")?.scrollTo(0, 0);
    heading.current?.focus();
  }

  function launch(id: RequestId, url: string) {
    if (!ready || !review || !canRequest(requested, id)) return;
    setRequested([...requested, id]);
    window.open(
      url,
      "_blank",
      "noopener,noreferrer,popup,width=510,height=760",
    );
  }

  function pending(id: RequestId) {
    return (
      <details className="pending">
        <summary>Requested · Check AnomaPay history</summary>
        <p className="note">
          A request is not a receipt. If the window was blocked or you
          cancelled, check for pending and completed transfers first. Never
          retry an uncertain payment.
        </p>
        <button
          className="inline"
          onClick={() => setRequested(requested.filter((r) => r !== id))}
        >
          I checked — no payment started
        </button>
      </details>
    );
  }

  return (
    <>
      <span className="kicker">BSC mainnet · Real USDT</span>
      <h2 ref={heading} tabIndex={-1}>
        {review ? "Review payouts" : "Pay with AnomaPay"}
      </h2>
      <p>
        {isSample ? "Sample scaled to " : "Total: "}
        <b>{total} USDT plus fees</b>.{" "}
        {!review
          ? "Confirm each recipient’s AnomaPay address privately."
          : business
            ? "Check your payroll cycle in AnomaPay Business."
            : "Each Pay button opens a separate AnomaPay Personal request. Check the address, BSC USDT amount and fees before approving there."}
      </p>
      {review && !business && (
        <p className="note">
          Keep the links private. Each URL includes one address and amount and
          may stay in browser history.
        </p>
      )}
      {requests.map(({ role, index, amount, address, url }) => (
        <div className={review ? "payout" : "field"} key={role}>
          <span className="between">
            {role}
            <b>{amount} USDT</b>
          </span>
          {review ? (
            <>
              <details>
                <summary>
                  <code>{short(address)}</code> · Full address
                </summary>
                <code className="address">{address}</code>
                <CopyValue value={address} label="Copy address" />
              </details>
              {!business &&
                (requested.includes(role) ? (
                  pending(role)
                ) : (
                  <button
                    className="primary"
                    disabled={!ready}
                    onClick={() => url && launch(role, url)}
                  >
                    Pay {role} <ArrowUpRight />
                  </button>
                ))}
            </>
          ) : (
            <>
              <input
                aria-label={role + " AnomaPay address"}
                maxLength={200}
                autoComplete="off"
                spellCheck="false"
                placeholder="AnomaPay address, not 0x…"
                value={address}
                readOnly={!canEditAddress(requested, role)}
                onChange={(e) =>
                  canEditAddress(requested, role) &&
                  set(
                    payees.map((a, j) =>
                      index === j ? e.target.value.trim() : a,
                    ),
                  )
                }
              />
              {!canEditAddress(requested, role) ? (
                <small>Requested · Address locked</small>
              ) : (
                address && (
                  <small className={url ? "positive" : "error"}>
                    {url
                      ? "Address checksum valid"
                      : "Use a distinct, valid AnomaPay address. Test identities are blocked."}
                  </small>
                )
              )}
            </>
          )}
        </div>
      ))}
      {review ? (
        <>
          {business && pending("Business")}
          {!started && (
            <details>
              <summary>Prefer a manual Business batch?</summary>
              <p className="note">
                Enter the amounts and addresses in one payroll cycle instead.
                Stop if the net payouts differ. Don’t also pay with Personal.
              </p>
              <button
                className="inline"
                onClick={() =>
                  launch("Business", "https://anomapay.app/business/enter")
                }
              >
                Open AnomaPay Business <ArrowUpRight />
              </button>
            </details>
          )}
          <button
            className={started ? "primary" : "inline centered"}
            onClick={verify}
          >
            Verify on BSC <ArrowRight />
          </button>
          {editable && (
            <button
              className="inline centered"
              onClick={() => switchStep(false)}
            >
              Edit addresses
            </button>
          )}
        </>
      ) : (
        <>
          <p className="note">
            Kindfold checks format, not ownership. Never paste keys or seed
            phrases.
          </p>
          <button
            className="primary"
            disabled={!ready}
            onClick={() => switchStep(true)}
          >
            Review {total} USDT <ArrowRight />
          </button>
        </>
      )}
    </>
  );
}
export function Verify({
  terms,
  business = false,
}: {
  terms?: Terms;
  business?: boolean;
}) {
  const payments = terms && paymentAmounts(terms);
  const amounts = terms && split(terms);
  const [hash, setHash] = useState("");
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [proof, show] = useState<Evidence>();
  const [tag, match] = useState("");
  const [deltas, record] = useState(["", "", ""]);
  const [recipient, pick] = useState(0);
  const [batch, setBatch] = useState(business);
  async function check(input: string) {
    wait(true);
    show(undefined);
    fail("");
    match("");
    record(["", "", ""]);
    pick(0);
    setBatch(business);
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
              `AnomaPay Personal example · ${transfer.role}. This is separate from your fund. `}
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
                {batch
                  ? "Enter each recipient’s independently observed net increase from this batch,"
                  : "Each Personal transfer pays one recipient. Check this transfer’s recipient against their own amount, using their independently observed net increase,"}{" "}
                excluding unrelated activity. Omit thousands separators and use
                a decimal point for more than two places. These are
                self-reported balance changes, not on-chain proof of who
                received funds.
              </p>
              <label className="field">
                Transfer type
                <select
                  value={batch ? "business" : "personal"}
                  onChange={(e) => {
                    setBatch(e.target.value === "business");
                    record(["", "", ""]);
                  }}
                >
                  <option value="personal">Personal (one recipient)</option>
                  <option value="business">Business (batch)</option>
                </select>
                <small>
                  You choose this. The public hash can’t show whether Personal
                  or Business was used.
                </small>
              </label>
              {!batch && (
                <label className="field">
                  Recipient of this transfer
                  <select
                    value={recipient}
                    onChange={(e) => {
                      pick(Number(e.target.value));
                      record(["", "", ""]);
                    }}
                  >
                    {roles.map(
                      (r, i) =>
                        amounts[i] > 0 && (
                          <option key={r} value={i}>
                            {r}
                          </option>
                        ),
                    )}
                  </select>
                </label>
              )}
              {roles.map(
                (r, i) =>
                  amounts[i] > 0 &&
                  (batch || i === recipient) && (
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
                !enoughOutputs(
                  batch,
                  proof.actions.map((a) => a.commitments.length),
                  amounts,
                )
                  ? "No finalized action with enough outputs."
                  : !deltasMatch(batch, deltas, payments, amounts, recipient)
                    ? "Waiting for matching deltas."
                    : batch
                      ? "All reported deltas match the current split. Self-reported, not on-chain proof."
                      : `The reported ${roles[recipient]} delta matches ${payments[recipient]} USDT. Self-reported, not on-chain proof.`}
              </p>
            </details>
          )}
        </div>
      )}
    </>
  );
}
