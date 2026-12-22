"use client";
// Any page that fails on the server (a dropped database connection, a slow network) lands here instead of a blank error screen.
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main style={{ minHeight: "80dvh", display: "grid", placeItems: "center", padding: 16 }}>
      <div className="paper" style={{ padding: 24, maxWidth: 420, textAlign: "center" }}>
        <p className="f-display" style={{ fontSize: 34, margin: 0, color: "var(--press-red)" }}>This page did not load</p>
        <p>Check your network and try again.</p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <button className="plate" onClick={() => reset()}>Try again</button>
          <a className="plate ghost" href="/">Go to home</a>
        </div>
      </div>
    </main>
  );
}
