import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Home-screen icon: the pint with a flagstick in it. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: 180, height: 180, background: "#164a30", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width="136" height="136" viewBox="0 0 64 64">
          <path d="M38 4v26" stroke="#f3ead6" strokeWidth="3" />
          <path d="M39 4l17 6-17 6Z" fill="#e593a0" />
          <path d="M16 25h32l-4 36H20Z" fill="#e3ab42" />
          <path d="M13 24c0-4 3.5-6.5 7.5-6 2-3 7-3.5 9.5-1 2.5-2.5 8-2.5 10 .5 5-1.5 11 1.5 11 6 0 3.5-2.5 5.5-5.5 5.5H35v5a3 3 0 0 1-6 0v-5H18.5C15.5 29 13 27 13 24Z" fill="#f3ead6" />
        </svg>
      </div>
    ),
    size,
  );
}
