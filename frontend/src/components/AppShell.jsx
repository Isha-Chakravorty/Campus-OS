import React from "react";
import Navbar from "./navbar";

export default function AppShell({ children }) {
  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#f8fafc", color: "#1e293b", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" }}>
      <Navbar />
      <main style={{ maxWidth: "1100px", margin: "0 auto", padding: "0 20px 40px 20px" }}>
        {children}
      </main>
    </div>
  );
}
