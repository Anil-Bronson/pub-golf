"use client";
import Link from "next/link";
import QRCode from "qrcode";
import Icon from "@/components/Icon";
import { useEffect, useState } from "react";

/** Full-screen join code for the opener: everyone scans, lands on the entry screen. */
export default function QR() {
  const [svg, setSvg] = useState("");
  const [url, setUrl] = useState("");
  useEffect(() => {
    const u = window.location.origin;
    setUrl(u.replace(/^https?:\/\//, ""));
    QRCode.toString(u, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0a0f0c", light: "#ffffff" } }).then(setSvg);
  }, []);
  return (
    <div className="center">
      <h1>Scan to join</h1>
      <p className="sub">Anil&apos;s Birthday Pub Golf</p>
      <div className="qrbox" dangerouslySetInnerHTML={{ __html: svg }} />
      <h2 style={{ margin: "18px 0 8px" }}>{url}</h2>
      <p className="muted">Then tap Share, <b>Add to Home Screen</b>, so it opens like an app.</p>
      <Link href="/host" className="btn ghost mt"><Icon name="back" size={20} /> Back</Link>
    </div>
  );
}
