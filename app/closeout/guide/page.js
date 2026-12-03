'use client';

// /closeout/guide — the close-out procedure and walkthrough video, for every
// signed-in role, so staff can look it up any time without a Claude login.
import AuthProvider from "@/components/AuthProvider";
import ErrorBoundary from "@/components/ErrorBoundary";
import CloseOutGuide from "@/components/CloseOutGuide";

export default function CloseOutGuidePage() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <div style={{ minHeight: "100vh", background: "var(--bg-page, var(--bg))" }}>
          <div className="no-print" style={{ maxWidth: 860, margin: "0 auto", padding: "14px 16px 0", display: "flex", gap: 14, fontSize: 13 }}>
            <a href="/appointments" style={{ color: "var(--text-secondary)" }}>← Store dashboard</a>
            <a href="/closeout" style={{ color: "var(--text-secondary)" }}>Close-out</a>
          </div>
          <CloseOutGuide />
        </div>
      </AuthProvider>
    </ErrorBoundary>
  );
}
