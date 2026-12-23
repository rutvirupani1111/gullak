// The coupon list before it arrives: the same title and card shapes the page will fill, no spinner.
export default function Loading() {
  return (
    <main aria-busy="true" aria-label="Loading your coupons" style={{ minHeight: "100dvh", background: "#E9D9B5" }}>
      <div className="wrap" style={{ maxWidth: 560, paddingTop: 16 }}>
        <div className="skel" style={{ width: 84, height: 44 }} />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, marginTop: 10 }}>
          <div style={{ width: 64, height: 64, borderRadius: "50%", background: "#B9502B", border: "3px solid #1C1210", opacity: 0.55 }} />
          <div style={{ display: "grid", gap: 8 }}>
            <div className="skel" style={{ width: 170, height: 34 }} />
            <div className="skel" style={{ width: 200, height: 16 }} />
          </div>
        </div>
        <div style={{ display: "grid", gap: 14, marginTop: 22 }}>
          {[0, 1].map((i) => (
            <div key={i} className="paper" style={{ padding: "12px 14px", borderLeft: "10px solid rgba(28,18,16,.25)", display: "grid", gap: 8 }}>
              <div className="skel" style={{ width: "58%", height: 22 }} />
              <div className="skel" style={{ width: "40%", height: 16 }} />
              <div className="skel" style={{ width: "70%", height: 14 }} />
              <div className="skel" style={{ width: 170, height: 48, marginTop: 4 }} />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
