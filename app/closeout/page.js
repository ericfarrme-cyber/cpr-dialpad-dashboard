'use client';

// /closeout — the nightly cash + card close-out, done on the store computer by
// whoever closes. Reachable by every signed-in role, like /prices.
import AuthProvider from "@/components/AuthProvider";
import ErrorBoundary from "@/components/ErrorBoundary";
import CloseOut from "@/components/CloseOut";

export default function CloseOutPage() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <div style={{ minHeight: "100vh", background: "var(--bg-page, var(--bg))" }}>
          <div style={{ maxWidth: 760, margin: "0 auto", padding: "14px 16px 0", display: "flex", gap: 14, fontSize: 13 }}>
            <a href="/appointments" style={{ color: "var(--text-secondary)" }}>← Store dashboard</a>
            <a href="/closeout/guide" style={{ color: "var(--cyan)", fontWeight: 700, marginLeft: "auto" }}>How to close out (video + steps)</a>
          </div>
          <CloseOut />
        </div>
      </AuthProvider>
    </ErrorBoundary>
  );
}
