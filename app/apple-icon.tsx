import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Home-screen icon: a flag on a green, drawn with shapes (no emoji font needed). */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: 180, height: 180, background: "#0c1a12", display: "flex", position: "relative" }}>
        <div style={{ position: "absolute", left: 30, top: 122, width: 120, height: 34, borderRadius: 999, background: "#16a34a" }} />
        <div style={{ position: "absolute", left: 85, top: 30, width: 9, height: 110, borderRadius: 5, background: "#f2f5ef" }} />
        <div style={{ position: "absolute", left: 94, top: 30, width: 0, height: 0, borderTop: "20px solid transparent", borderBottom: "20px solid transparent", borderLeft: "50px solid #4ade80" }} />
      </div>
    ),
    size,
  );
}
