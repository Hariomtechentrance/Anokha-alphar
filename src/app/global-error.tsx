"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#fbf5ea", color: "#2a1410" }}>
        <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", textAlign: "center", padding: 24 }}>
          <div>
            <h1 style={{ fontSize: 28, margin: 0 }}>Something went wrong</h1>
            <p style={{ color: "#6e5448" }}>Please refresh the page or try again in a minute.</p>
            <button
              onClick={reset}
              style={{ marginTop: 16, padding: "10px 22px", borderRadius: 999, border: 0, background: "#7a2427", color: "#fff", fontWeight: 600, cursor: "pointer" }}
            >
              Try again
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
