"use client";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <article className="chamber" id="chamber">
      <p className="kicker">Interruption</p>
      <h1 className="display">The record snagged.</h1>
      <p className="lede">{error.message || "This chamber could not finish opening."}</p>
      <button className="gold-button" type="button" onClick={reset}>
        Try the chamber again
      </button>
    </article>
  );
}
