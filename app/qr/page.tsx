"use client";
import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

/** Full-screen join code for the opener: everyone scans, lands on the entry screen. */
export default function QR() {
  const [svg, setSvg] = useState("");
  const [url, setUrl] = useState("");
  useEffect(() => {
    const u = window.location.origin;
    setUrl(u.replace(/^https?:\/\//, ""));
    QRCode.toString(u, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#052e16", light: "#ffffff" } }).then(setSvg);
  }, []);
  return (
    <div style={{ textAlign: "center", paddingTop: 10 }}>
      <h1 style={{ fontSize: 30 }}>⛳ Scan to join</h1>
      <p className="sub">Anil&apos;s Birthday Pub Golf</p>
      <div style={{ background: "#fff", borderRadius: 24, padding: 16, maxWidth: 360, margin: "0 auto" }} dangerouslySetInnerHTML={{ __html: svg }} />
      <p style={{ fontSize: 22, fontWeight: 800, marginTop: 16 }}>{url}</p>
      <p className="muted small">Then tap Share → <b>Add to Home Screen</b> so it opens like an app.</p>
      <Link href="/host" className="btn ghost" style={{ marginTop: 10 }}>← Back</Link>
    </div>
  );
}
