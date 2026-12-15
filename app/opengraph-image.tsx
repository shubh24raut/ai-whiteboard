import { ImageResponse } from "next/og";

import { SITE_NAME, SITE_TITLE } from "@/lib/site";

export const alt = SITE_TITLE;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const box = {
  display: "flex",
  border: "3px solid #c7cdf5",
  borderRadius: 18,
  padding: "16px 28px",
  fontSize: 28,
} as const;

/** The picture shown when someone shares a link to the site. */
export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 80,
        background: "#14161f",
        color: "#f5f6fa",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", fontSize: 40 }}>
        <svg width="56" height="44" viewBox="0 0 50 38">
          <path
            d="M16.4992 2H37.5808L22.0816 24.9729H1L16.4992 2Z"
            fill="#4aa3ff"
          />
          <path
            d="M17.4231 27.1022L11.4199 36.0002H33.5015L49.0007 13.0273H32.7031L23.2071 27.1022H17.4231Z"
            fill="#7573f5"
          />
        </svg>
        <span style={{ marginLeft: 20 }}>{SITE_NAME}</span>
      </div>
      <div style={{ display: "flex", fontSize: 76, lineHeight: 1.15 }}>
        Describe an idea. Get the diagram and the doc.
      </div>
      <div style={{ display: "flex", alignItems: "center", color: "#c7cdf5" }}>
        <div style={box}>Idea</div>
        <div style={{ width: 70, height: 3, background: "#c7cdf5" }} />
        <div style={box}>Diagram</div>
        <div style={{ width: 70, height: 3, background: "#c7cdf5" }} />
        <div style={box}>Doc</div>
      </div>
    </div>,
    size,
  );
}
