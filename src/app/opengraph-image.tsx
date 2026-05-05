import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "tokenburn — See where your Claude Code tokens are going";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OGImage() {
  return new ImageResponse(
    (
      <div
        style={{
          background: "#0F0F11",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "center",
          padding: "80px",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          position: "relative",
        }}
      >
        {/* ember bars mark */}
        <div style={{ display: "flex", gap: "8px", alignItems: "flex-end", marginBottom: "44px" }}>
          <div style={{ width: "20px", height: "48px", borderRadius: "5px", backgroundImage: "linear-gradient(180deg, #FFB066 0%, #FF6B1A 100%)" }} />
          <div style={{ width: "20px", height: "80px", borderRadius: "5px", backgroundImage: "linear-gradient(180deg, #FFB066 0%, #FF6B1A 100%)" }} />
          <div style={{ width: "20px", height: "62px", borderRadius: "5px", backgroundImage: "linear-gradient(180deg, #FFB066 0%, #FF6B1A 100%)" }} />
        </div>

        {/* title */}
        <div style={{ fontSize: "100px", fontWeight: 700, color: "#F5F1EA", letterSpacing: "-4px", lineHeight: 1 }}>
          tokenburn
        </div>

        {/* tagline */}
        <div style={{ fontSize: "30px", color: "rgba(245,241,234,0.45)", marginTop: "28px", letterSpacing: "-0.3px" }}>
          See where your Claude Code tokens are going — and what to kill.
        </div>

        {/* bottom-right domain */}
        <div
          style={{
            position: "absolute",
            bottom: "60px",
            right: "80px",
            fontSize: "22px",
            color: "#FF6B1A",
            letterSpacing: "1px",
          }}
        >
          tokenburn.dreytools.com
        </div>
      </div>
    ),
    size,
  );
}
