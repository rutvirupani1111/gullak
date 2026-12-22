export default function GiftNotFound() {
  return (
    <main style={{ minHeight: "100dvh", background: "#5B1F14", display: "grid", placeItems: "center", padding: 16 }}>
      <div className="paper" style={{ padding: 22, maxWidth: 380, textAlign: "center" }}>
        <p className="f-display" style={{ fontSize: 30, margin: 0, color: "var(--press-red)" }}>Gift not available</p>
        <p>This gift link no longer works.</p>
        <a className="plate" href="/w">My coupons</a>
      </div>
    </main>
  );
}
