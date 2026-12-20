import { useState } from "react";
import {
  ArrowRight,
  ArrowUpLeft,
  FileCheck2,
  HandHeart,
  Hospital,
  LockKeyhole,
} from "lucide-react";
import {
  createFund,
  initial,
  limit,
  money,
  parseCents,
  roles,
  split,
  type Fund,
  type Terms,
} from "./fund";

export function Progress({ step }: { step: number }) {
  return (
    <div className="progress" aria-label={"Step " + step + " of 5"}>
      {["Fund", "Bill", "Refunds", "Pay", "Verify"].map((name, index) => (
        <span
          key={name}
          aria-current={step === index + 1 ? "step" : undefined}
          className={index < step ? "filled" : ""}
        >
          {name}
        </span>
      ))}
    </div>
  );
}

export function Create({
  start,
  previous,
}: {
  start: (fund: Fund) => void;
  previous?: Fund;
}) {
  const [name, setName] = useState(previous?.name ?? "");
  const [inputs, update] = useState(
    previous
      ? [previous.terms.first, previous.terms.total - previous.terms.first].map(
          (cents) => (cents / 100).toFixed(2),
        )
      : ["", ""],
  );
  const [tried, validate] = useState(false);
  const [first, second] = inputs.map(parseCents);
  const total = (first ?? 0) + (second ?? 0);
  const error = !name.trim()
    ? "Give this fund a short, private label."
    : !first || !second
      ? "Enter two positive contributions, each with up to two decimal places."
      : total > limit
        ? "Keep the total at or below 1,000,000 USDT."
        : "";
  return (
    <form
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        validate(true);
        if (!error && first && second) start(createFund(name, first, second));
      }}
    >
      <Progress step={1} />
      <h2>Create a fund</h2>
      <p className="intro">
        Record contributions already collected. Kindfold plans the payout
        without holding your funds.
      </p>
      <label className="field">
        Fund name
        <input
          maxLength={42}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Cedar Care Fund"
        />
        <small>
          A private label. Leave out patient names and medical details.
        </small>
      </label>
      <div className="pair">
        {inputs.map((value, i) => (
          <label className="field" key={i}>
            {roles[i + 1]} · USDT
            <input
              inputMode="decimal"
              placeholder="0.00"
              value={value}
              onChange={(e) =>
                update(inputs.map((v, j) => (i === j ? e.target.value : v)))
              }
            />
          </label>
        ))}
      </div>
      <div className="between balance">
        <span>Total raised</span>
        <strong>{money(total)}</strong>
      </div>
      {tried && error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button className="primary">
        Create fund <ArrowRight />
      </button>
      <button
        type="button"
        className="inline centered"
        onClick={() => start({ name: "Maple Care Fund", terms: initial })}
      >
        Explore a sample fund <ArrowRight />
      </button>
      <p className="note center">
        <LockKeyhole /> Private to this page · Reload clears the fund
      </p>
    </form>
  );
}

export function Revise({
  fund,
  save,
  back,
}: {
  fund: Fund;
  save: (terms: Terms) => void;
  back: () => void;
}) {
  const { terms } = fund;
  const [value, setValue] = useState("");
  const bill = parseCents(value);
  const draft =
    bill && bill <= terms.total
      ? { ...terms, bill, revision: terms.revision + 1 }
      : undefined;
  const outputs = draft && split(draft);
  return (
    <form
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        if (draft) save(draft);
      }}
    >
      <Progress step={2} />
      <span className="kicker fund-name">{fund.name}</span>
      <h2>Revise the bill</h2>
      <div className="between">
        <span>Total raised</span>
        <b>{money(terms.total)}</b>
      </div>
      <p className="note">
        Supporter A · {money(terms.first)} &nbsp; / &nbsp; Supporter B ·{" "}
        {money(terms.total - terms.first)}
      </p>
      <label className="field">
        Final clinic bill · USDT
        <input
          inputMode="decimal"
          placeholder="0.00"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      {value && !draft && (
        <p role="alert" className="error">
          Enter 0.01 to {money(terms.total)} with up to two decimal places.
        </p>
      )}
      <div className="panel">
        <span className="between">
          <b>To return</b>
          <strong>{draft ? money(terms.total - draft.bill) : "—"}</strong>
        </span>
        <hr />
        {roles.slice(1).map((role, i) => (
          <span className="between" key={role}>
            {role}
            <b>{outputs ? money(outputs[i + 1]) : "—"}</b>
          </span>
        ))}
      </div>
      <button className="primary" disabled={!draft}>
        Review refunds <FileCheck2 />
      </button>
      <button type="button" className="inline centered" onClick={back}>
        <ArrowUpLeft />{" "}
        {terms.revision === 1 ? "Edit fund" : "Keep previous bill"}
      </button>
    </form>
  );
}

export function Breakdown({ terms }: { terms: Terms }) {
  const outputs = split(terms);
  return (
    <>
      <div className="between balance">
        <span>
          Raised <b>{money(terms.total)}</b>
        </span>
        <span>
          To return <b>{money(terms.total - terms.bill)}</b>
        </span>
      </div>
      <div className="bar" aria-label="Share of funds">
        {outputs.map((a, i) => (
          <span key={i} style={{ width: (a / terms.total) * 100 + "%" }} />
        ))}
      </div>
      <div className="outputs">
        {roles.map((role, i) => (
          <div key={role} className="row">
            <span className="tile">
              {i === 0 ? <Hospital /> : <HandHeart />}
            </span>
            <span>
              {role}
              <small>
                {i === 0
                  ? "Final clinic bill"
                  : "Refund on " +
                    money(i === 1 ? terms.first : terms.total - terms.first)}
              </small>
            </span>
            <b>{money(outputs[i])}</b>
          </div>
        ))}
      </div>
    </>
  );
}
