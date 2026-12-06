import { useEffect, useState } from "react";

export type Loadable<T> =
  | { status: "loading" }
  | { status: "ok"; data: T }
  | { status: "error" }
  | { status: "skipped" };

/** Fetches JSON once per URL; `null` URL means "nothing to load". */
export function useJson<T>(url: string | null): Loadable<T> {
  const [state, setState] = useState<Loadable<T>>(url ? { status: "loading" } : { status: "skipped" });

  useEffect(() => {
    if (!url) {
      setState({ status: "skipped" });
      return;
    }
    const controller = new AbortController();
    setState({ status: "loading" });
    fetch(url, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<T>;
      })
      .then((data) => setState({ status: "ok", data }))
      .catch((err: unknown) => {
        if (!(err instanceof DOMException && err.name === "AbortError")) setState({ status: "error" });
      });
    return () => controller.abort();
  }, [url]);

  return state;
}
