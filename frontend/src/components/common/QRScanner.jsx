import React, { useEffect, useRef, useState } from "react";
import ReactDOM from "react-dom";
import jsQR from "jsqr";

/**
 * QRScanner
 * ─────────
 * Uses getUserMedia + jsQR (pure-JS decoder) — works in every browser
 * including Edge, Brave, Firefox, Safari, and plain HTTP localhost.
 *
 * Also supports uploading a QR image from the device as a fallback.
 *
 * Props:
 *   onScan(text)  — called with the decoded QR string
 *   onClose()     — called when dismissed
 *   title         — optional modal title
 */
export default function QRScanner({ onScan, onClose, title = "Scan QR Code" }) {
  const videoRef  = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef    = useRef(null);
  const mountedRef = useRef(true);

  const [status, setStatus]   = useState("starting"); // starting | scanning | error
  const [errMsg, setErrMsg]   = useState("");
  const [uploadErr, setUploadErr] = useState("");

  // ── cleanup ──────────────────────────────────────────────
  const stopAll = () => {
    mountedRef.current = false;
    if (rafRef.current)    cancelAnimationFrame(rafRef.current);
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
  };

  // ── start camera + scan loop ─────────────────────────────
  useEffect(() => {
    mountedRef.current = true;
    document.body.classList.add("modal-open");

    const start = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width:  { ideal: 1280 },
            height: { ideal: 720 },
          },
        });

        if (!mountedRef.current) { stream.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = stream;

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;

        // Wait for video to be ready
        await new Promise((resolve, reject) => {
          video.onloadedmetadata = resolve;
          video.onerror = reject;
        });
        await video.play();

        if (!mountedRef.current) return;
        setStatus("scanning");

        // ── decode loop ──────────────────────────────────
        const tick = () => {
          if (!mountedRef.current) return;

          const vid = videoRef.current;
          const cvs = canvasRef.current;
          if (!vid || !cvs || vid.readyState < 2 || vid.videoWidth === 0) {
            rafRef.current = requestAnimationFrame(tick);
            return;
          }

          cvs.width  = vid.videoWidth;
          cvs.height = vid.videoHeight;
          const ctx = cvs.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(vid, 0, 0);

          const imageData = ctx.getImageData(0, 0, cvs.width, cvs.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "dontInvert",
          });

          if (code) {
            stopAll();
            onScan(code.data);
            return;
          }

          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);

      } catch (err) {
        if (!mountedRef.current) return;
        const msg =
          err?.name === "NotAllowedError"
            ? "Camera permission denied. Click the camera icon in your browser's address bar and allow access, then try again."
            : err?.name === "NotFoundError"
            ? "No camera found on this device. Use the image upload option below."
            : "Could not start camera: " + (err?.message || String(err));
        setErrMsg(msg);
        setStatus("error");
      }
    };

    start();

    return () => {
      stopAll();
      document.body.classList.remove("modal-open");
    };
  }, []);

  const handleClose = () => { stopAll(); onClose(); };

  // ── image upload fallback ────────────────────────────────
  const handleFileUpload = (e) => {
    setUploadErr("");
    const file = e.target.files?.[0];
    if (!file) return;

    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const cvs = document.createElement("canvas");
      cvs.width  = img.naturalWidth;
      cvs.height = img.naturalHeight;
      const ctx = cvs.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, cvs.width, cvs.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: "attemptBoth",
      });
      if (code) {
        stopAll();
        onScan(code.data);
      } else {
        setUploadErr("No QR code found in this image. Make sure the QR code is clearly visible and try again.");
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setUploadErr("Could not read the image file.");
    };
    img.src = url;
    // reset input so same file can be re-selected
    e.target.value = "";
  };

  // ── render ───────────────────────────────────────────────
  return ReactDOM.createPortal(
    <div
      style={{
        position: "fixed", inset: 0,
        background: "rgba(0,0,0,0.72)",
        display: "flex", alignItems: "center", justifyContent: "center",
        zIndex: 99999, padding: "20px",
      }}
      onClick={handleClose}
    >
      <div
        style={{
          background: "var(--panel-bg, #fff)",
          borderRadius: 16, width: "100%", maxWidth: 460,
          overflow: "hidden",
          boxShadow: "0 24px 64px rgba(0,0,0,0.45)",
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* ── Header ── */}
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "16px 20px",
          background: "linear-gradient(135deg, #2a9d8f, #1e7a72)",
          color: "#fff",
        }}>
          <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
            <i className="fas fa-qrcode" /> {title}
          </h3>
          <button onClick={handleClose} style={{
            background: "rgba(255,255,255,0.2)", border: "none", color: "#fff",
            width: 30, height: 30, borderRadius: "50%", cursor: "pointer",
            fontSize: "0.9rem", display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <i className="fas fa-times" />
          </button>
        </div>

        {/* ── Body ── */}
        <div style={{ padding: "18px 20px" }}>

          {/* Camera error banner */}
          {status === "error" && (
            <div style={{
              background: "#fff3e0", color: "#e65100",
              borderLeft: "4px solid #f59e0b", borderRadius: 6,
              padding: "11px 14px", fontSize: "0.85rem",
              display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 16,
            }}>
              <i className="fas fa-exclamation-triangle" style={{ marginTop: 2, flexShrink: 0 }} />
              <span>{errMsg}</span>
            </div>
          )}

          {/* Starting spinner */}
          {status === "starting" && (
            <div style={{ textAlign: "center", padding: "24px 0 8px", color: "var(--muted-color, #888)" }}>
              <i className="fas fa-spinner fa-spin" style={{ fontSize: "1.4rem", marginBottom: 8, display: "block" }} />
              Starting camera…
            </div>
          )}

          {/* Live video — always rendered so ref is valid */}
          <div style={{ display: status === "error" ? "none" : "block" }}>
            <p style={{
              textAlign: "center", margin: "0 0 12px",
              color: "var(--muted-color, #666)", fontSize: "0.84rem",
            }}>
              Point your camera at the QR code on the item
            </p>

            {/* Video container */}
            <div style={{
              position: "relative", borderRadius: 10, overflow: "hidden",
              border: "2px solid #2a9d8f", background: "#111",
              aspectRatio: "4/3",
            }}>
              <video
                ref={videoRef}
                autoPlay playsInline muted
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />

              {/* Corner-bracket overlay */}
              {status === "scanning" && (
                <div style={{
                  position: "absolute", inset: 0,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  pointerEvents: "none",
                }}>
                  <div style={{ width: 180, height: 180, position: "relative" }}>
                    {[
                      { top: 0,    left: 0,    borderTop: "3px solid #2a9d8f", borderLeft:  "3px solid #2a9d8f", borderRadius: "4px 0 0 0" },
                      { top: 0,    right: 0,   borderTop: "3px solid #2a9d8f", borderRight: "3px solid #2a9d8f", borderRadius: "0 4px 0 0" },
                      { bottom: 0, left: 0,    borderBottom: "3px solid #2a9d8f", borderLeft:  "3px solid #2a9d8f", borderRadius: "0 0 0 4px" },
                      { bottom: 0, right: 0,   borderBottom: "3px solid #2a9d8f", borderRight: "3px solid #2a9d8f", borderRadius: "0 0 4px 0" },
                    ].map((s, i) => (
                      <div key={i} style={{ position: "absolute", width: 24, height: 24, ...s }} />
                    ))}
                    {/* Scan line */}
                    <div style={{
                      position: "absolute", left: 4, right: 4, height: 2,
                      background: "#2a9d8f", boxShadow: "0 0 8px #2a9d8f",
                      animation: "qrLine 2s linear infinite",
                    }} />
                  </div>
                </div>
              )}
            </div>

            {status === "scanning" && (
              <p style={{ textAlign: "center", margin: "8px 0 0", fontSize: "0.78rem", color: "var(--muted-color, #999)" }}>
                <span style={{
                  display: "inline-block", width: 7, height: 7, borderRadius: "50%",
                  background: "#ef4444", marginRight: 5,
                  animation: "qrBlink 1s ease infinite",
                }} />
                Scanning…
              </p>
            )}
          </div>

          {/* ── Divider ── */}
          <div style={{
            display: "flex", alignItems: "center", gap: 10,
            margin: "16px 0 14px", color: "var(--muted-color, #aaa)", fontSize: "0.8rem",
          }}>
            <div style={{ flex: 1, height: 1, background: "var(--card-border, #e0e0e0)" }} />
            <span>or upload a QR image</span>
            <div style={{ flex: 1, height: 1, background: "var(--card-border, #e0e0e0)" }} />
          </div>

          {/* Upload button */}
          <label style={{
            display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            padding: "10px 18px",
            background: "var(--bg-color, #f5f5f5)",
            border: "1px dashed var(--card-border, #ccc)",
            borderRadius: 8, cursor: "pointer",
            fontWeight: 600, fontSize: "0.88rem",
            color: "var(--text-color, #444)",
            transition: "background 0.2s",
          }}>
            <i className="fas fa-image" style={{ color: "#6366f1" }} />
            Choose QR Image from Device
            <input
              type="file"
              accept="image/*"
              capture={false}
              onChange={handleFileUpload}
              style={{ display: "none" }}
            />
          </label>

          {uploadErr && (
            <div style={{
              marginTop: 10, background: "#ffebee", color: "#c62828",
              borderLeft: "4px solid #c62828", borderRadius: 6,
              padding: "10px 12px", fontSize: "0.83rem",
              display: "flex", alignItems: "flex-start", gap: 7,
            }}>
              <i className="fas fa-times-circle" style={{ marginTop: 2, flexShrink: 0 }} />
              <span>{uploadErr}</span>
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div style={{
          padding: "12px 20px",
          borderTop: "1px solid var(--card-border, #e0e0e0)",
          display: "flex", justifyContent: "flex-end",
        }}>
          <button onClick={handleClose} style={{
            padding: "8px 20px", background: "transparent",
            border: "1px solid var(--card-border, #ddd)",
            borderRadius: 8, cursor: "pointer",
            fontWeight: 600, color: "var(--muted-color, #666)", fontSize: "0.88rem",
          }}>
            Cancel
          </button>
        </div>
      </div>

      {/* Keyframe animations */}
      <style>{`
        @keyframes qrLine {
          0%   { top: 4px; }
          50%  { top: calc(100% - 6px); }
          100% { top: 4px; }
        }
        @keyframes qrBlink {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.2; }
        }
      `}</style>
    </div>,
    document.body
  );
}
