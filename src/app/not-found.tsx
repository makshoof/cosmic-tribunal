import Link from "next/link";

export default function NotFound() {
  return (
    <article className="chamber" id="chamber">
      <p className="kicker">Case 001</p>
      <h1 className="display">This chamber is not on the docket.</h1>
      <p className="lede">The hearing continues in the rooms that were built for it.</p>
      <Link className="gold-button" href="/trial" style={{ textDecoration: "none" }}>
        Return to court
      </Link>
    </article>
  );
}
