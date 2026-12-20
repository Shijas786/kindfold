import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy, X } from "lucide-react";
export function Modal({
  close,
  children,
  label,
}: {
  close: () => void;
  children: ReactNode;
  label: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      aria-label={label}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section className="modal">
        <button className="icon close" aria-label="Close" onClick={close}>
          <X />
        </button>
        {children}
      </section>
    </dialog>
  );
}
export function CopyValue({
  value,
  label = "Copy",
}: {
  value: string;
  label?: string;
}) {
  const [status, update] = useState("");
  return (
    <button
      className="inline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          update("Copied");
        } catch {
          update("Copy failed");
        }
        setTimeout(() => update(""), 1800);
      }}
    >
      {status === "Copied" ? <Check /> : <Copy />}
      {status || label}
    </button>
  );
}
let audio: AudioContext | undefined;
export function chime(notes: number[]) {
  try {
    audio ??= new AudioContext();
    const ctx = audio;
    void ctx.resume();
    notes.forEach((pitch, i) => {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain(),
        t = ctx.currentTime + i * 0.095;
      osc.frequency.value = pitch;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.065, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.52);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  } catch {
    /* Optional audio must never interrupt approval. */
  }
}
