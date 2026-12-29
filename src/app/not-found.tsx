import type { Metadata } from "next";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="section">
      <h1 className="display">There is nothing here.</h1>
      <p className="hint">The address may be mistyped, or the page has moved.</p>
      <a className="btn btn-solid" href="/">Make a screen</a>
    </main>
  );
}
