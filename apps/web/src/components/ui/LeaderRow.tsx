import type { ReactNode } from "react";

/** A "term ....... value" row with a dotted leader, the data-table voice of the app. */
export default function LeaderRow({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="dt-row">
      <dt>{term}</dt>
      <span className="dt-leader" aria-hidden="true" />
      <dd>{children}</dd>
    </div>
  );
}
