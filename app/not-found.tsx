export default function NotFound() {
  return (
    <main style={{ minHeight: "80dvh", display: "grid", placeItems: "center", padding: 16 }}>
      <div className="paper" style={{ padding: 24, maxWidth: 420, textAlign: "center" }}>
        <p className="f-display" style={{ fontSize: 40, margin: 0, color: "var(--press-red)" }}>Page not found</p>
        <p>This page does not exist or has moved.</p>
        <a className="plate" href="/">Go to home</a>
      </div>
    </main>
  );
}
