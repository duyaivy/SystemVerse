import { ImageResponse } from "next/og";

export const alt =
  "SystemVerse — Learn Systems. Build Systems. Break Systems.";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage(): ImageResponse {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          backgroundColor: "#0a0d14",
          color: "#f1f5f9",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
          border: "1px solid #1e293b",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              fontSize: "24px",
              fontWeight: 700,
              color: "#38bdf8",
            }}
          >
            <span>SystemVerse</span>
          </div>
          <div
            style={{
              display: "flex",
              padding: "6px 14px",
              borderRadius: "6px",
              border: "1px solid #1e3a5f",
              backgroundColor: "#0f172a",
              fontSize: "16px",
              color: "#38bdf8",
            }}
          >
            v1.0.0 · VI / EN
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "18px",
          }}
        >
          <div
            style={{
              fontSize: "52px",
              fontWeight: 700,
              lineHeight: 1.15,
              letterSpacing: "-0.02em",
              color: "#f8fafc",
            }}
          >
            Learn Systems. Build Systems. Break Systems.
          </div>
          <div
            style={{
              fontSize: "24px",
              lineHeight: 1.4,
              color: "#94a3b8",
            }}
          >
            Deterministic Discrete-Event Simulation · Interactive 3D Topologies ·
            Backend & Distributed Systems Engineering
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "20px",
            borderTop: "1px solid #1e293b",
            paddingTop: "24px",
            fontSize: "20px",
            color: "#cbd5e1",
          }}
        >
          <div style={{ display: "flex" }}>96 Labs (12 Tracks)</div>
          <div style={{ display: "flex", color: "#475569" }}>•</div>
          <div style={{ display: "flex" }}>12 Case Studies</div>
          <div style={{ display: "flex", color: "#475569" }}>•</div>
          <div style={{ display: "flex" }}>12 Chaos Drills</div>
          <div style={{ display: "flex", color: "#475569" }}>•</div>
          <div style={{ display: "flex" }}>20 Interviews</div>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
