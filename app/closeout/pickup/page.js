'use client';

// /closeout/pickup — recording a cash pickup and bank deposit, on a phone.
// Admins and managers (the route decides which stores).
import AuthProvider from "@/components/AuthProvider";
import ErrorBoundary from "@/components/ErrorBoundary";
import CashPickup from "@/components/CashPickup";

export default function CashPickupPage() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <div style={{ minHeight: "100vh", background: "var(--bg-page, var(--bg))" }}>
          <div style={{ maxWidth: 560, margin: "0 auto", padding: "14px 16px 0", display: "flex", gap: 14, fontSize: 13 }}>
            <a href="/" style={{ color: "var(--text-secondary)" }}>← Dashboard</a>
            <a href="/closeout/pickup/guide" style={{ color: "var(--cyan)", fontWeight: 700, marginLeft: "auto" }}>How pickups work (video)</a>
          </div>
          <CashPickup />
        </div>
      </AuthProvider>
    </ErrorBoundary>
  );
}
