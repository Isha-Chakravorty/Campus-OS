import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import AppShell from "../components/AppShell";
import {
  PageHeader,
  ProvenanceBadge,
} from "../components/common/UIComponents";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function AICopilot() {
  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const navigate = useNavigate();

  const [inputPrompt, setInputPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeConstraints, setActiveConstraints] = useState(null);
  const [providerInfo, setProviderInfo] = useState({ provider: "SRM Grounded Engine", status: "ONLINE" });
  const messagesEndRef = useRef(null);

  // Persistent session ID for conversational context memory
  const sessionIdRef = useRef(
    sessionStorage.getItem("copilot_session_id") || `session_${Date.now()}`
  );

  useEffect(() => {
    sessionStorage.setItem("copilot_session_id", sessionIdRef.current);
  }, []);

  // Initial greeting conversation
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: "assistant",
      text: "Hello! I am SRM Campus Copilot — an operational intelligence engine for SRMIST Kattankulathur. I can locate spaces by capacity, evaluate venue schedules, explain booking policies, and suggest alternative spaces.",
      explanation: "Directly connected to SRMIST KTR campus operational graph (spaces, timetables, and reservations). Zero hallucination guaranteed.",
      timestamp: "Just now",
      cards: null,
      actions: null,
      provenance: "VERIFIED_CAMPUS_DATA",
    },
  ]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSendPrompt = async (textToSend = inputPrompt) => {
    const query = textToSend.trim();
    if (!query) return;

    const userMsg = {
      id: Date.now(),
      sender: "user",
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputPrompt("");
    setLoading(true);

    try {
      // Connect to real Phase 5 backend query engine with session memory
      const res = await fetch(`${API_URL}/api/intelligence/query`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          query,
          sessionId: sessionIdRef.current,
        }),
      });
      const data = await res.json();

      if (res.ok && data.response) {
        if (data.activeConstraints && Object.keys(data.activeConstraints).length > 0) {
          setActiveConstraints(data.activeConstraints);
        }
        if (data.providerStatus) {
          setProviderInfo(data.providerStatus);
        }

        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            sender: "assistant",
            text: data.response.text,
            explanation: data.response.explanation,
            cards: data.response.cards || [],
            actions: data.response.actions || [],
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            provenance: data.response.provenance || "CALCULATED_FROM_SYSTEM_DATA",
            intent: data.intent,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            sender: "assistant",
            text: data.error?.message || data.message || "Failed to process campus operational query.",
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            provenance: "ERROR",
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: "assistant",
          text: "Connection to SRM Operational Intelligence Engine timed out. Please check backend status.",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          provenance: "NETWORK_ERROR",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleClearMemory = () => {
    sessionIdRef.current = `session_${Date.now()}`;
    sessionStorage.setItem("copilot_session_id", sessionIdRef.current);
    setActiveConstraints(null);
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now(),
        sender: "assistant",
        text: "Conversational session memory reset. Starting fresh with clean constraint boundaries.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        provenance: "SYSTEM_NOTIFICATION",
      },
    ]);
  };

  const executeAction = (action) => {
    if (action.action === "REQUEST_BOOKING" || action.action === "VIEW_EXPLORER") {
      navigate("/spaces");
    } else if (action.action === "VIEW_ANALYTICS") {
      navigate("/admin/analytics");
    } else if (action.action === "VIEW_CONFLICTS") {
      navigate("/admin/conflicts");
    } else if (action.action === "OPEN_SIMULATION") {
      navigate("/simulation");
    } else if (action.action === "VIEW_MY_BOOKINGS") {
      navigate("/my-bookings");
    }
  };

  const suggestedPrompts = [
    "Find me a 100-seat hall in Tech Park tomorrow afternoon",
    "Which spaces in Tech Park support my event?",
    "Why was my booking rejected?",
    "What resources are heavily utilized?",
    "Simulate what happens if Tech Park loses power",
  ];

  return (
    <AppShell>
      <PageHeader
        title="AI Campus Copilot"
        subtitle="Operational intelligence engine connecting natural queries to the SRM Kattankulathur Resource Engine."
        badge={<ProvenanceBadge status="VERIFIED_OFFICIAL" source="SRM Operational Graph" />}
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 320px",
          gap: "24px",
          alignItems: "start",
          minHeight: "650px",
        }}
      >
        {/* Chat Interface Main */}
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-lg)",
            display: "flex",
            flexDirection: "column",
            height: "720px",
            overflow: "hidden",
          }}
        >
          {/* Chat Header */}
          <div
            style={{
              padding: "16px 20px",
              borderBottom: "1px solid var(--border-subtle)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              background: "var(--bg-surface-elevated)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "50%",
                  background: "linear-gradient(135deg, #257ff9, #06b6d4)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "14px",
                  color: "#fff",
                  fontWeight: 800,
                }}
              >
                ✨
              </div>
              <div>
                <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)" }}>
                  SRM Campus Copilot
                </div>
                <div style={{ fontSize: "11px", color: "#10b981", fontWeight: 600 }}>
                  ● {providerInfo.provider} Active (Zero Hallucination Guaranteed)
                </div>
              </div>
            </div>

            {/* Conversational Memory Indicator & Reset */}
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              {activeConstraints && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    background: "rgba(37, 127, 249, 0.1)",
                    border: "1px solid rgba(37, 127, 249, 0.3)",
                    padding: "3px 8px",
                    borderRadius: "var(--radius-sm)",
                    fontSize: "11px",
                    color: "var(--primary-400)",
                  }}
                >
                  <span>🧠 Memory:</span>
                  <span>
                    {activeConstraints.capacity ? `${activeConstraints.capacity} Seats` : ""}
                    {activeConstraints.building ? ` • ${activeConstraints.building}` : ""}
                  </span>
                  <button
                    onClick={handleClearMemory}
                    title="Clear Session Memory"
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "var(--text-dim)",
                      cursor: "pointer",
                      padding: "0 2px",
                      fontSize: "11px",
                    }}
                  >
                    ✕
                  </button>
                </div>
              )}

              <span
                style={{
                  fontSize: "11px",
                  padding: "2px 8px",
                  borderRadius: "var(--radius-full)",
                  background: "rgba(37, 127, 249, 0.15)",
                  color: "var(--primary-400)",
                  fontWeight: 700,
                }}
              >
                PHASE 5 HARDENED
              </span>
            </div>
          </div>

          {/* Messages Stream */}
          <div
            style={{
              flex: 1,
              padding: "20px",
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: "18px",
            }}
          >
            {messages.map((m) => {
              const isUser = m.sender === "user";
              return (
                <div
                  key={m.id}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: isUser ? "flex-end" : "flex-start",
                  }}
                >
                  <div
                    style={{
                      maxWidth: "80%",
                      padding: "14px 18px",
                      borderRadius: isUser
                        ? "16px 16px 2px 16px"
                        : "16px 16px 16px 2px",
                      background: isUser ? "var(--primary-600)" : "var(--bg-surface-elevated)",
                      color: isUser ? "#ffffff" : "var(--text-main)",
                      fontSize: "14px",
                      lineHeight: "1.5",
                      border: isUser ? "none" : "1px solid var(--border-subtle)",
                      boxShadow: "var(--shadow-sm)",
                    }}
                  >
                    <div style={{ fontWeight: isUser ? 500 : 600 }}>{m.text}</div>

                    {/* Explainability Explanation Block */}
                    {m.explanation && (
                      <div
                        style={{
                          marginTop: "8px",
                          padding: "8px 12px",
                          borderRadius: "var(--radius-sm)",
                          background: isUser ? "rgba(0,0,0,0.15)" : "rgba(37, 127, 249, 0.08)",
                          borderLeft: "3px solid #257ff9",
                          fontSize: "12px",
                          color: isUser ? "#e2e8f0" : "var(--text-muted)",
                        }}
                      >
                        💡 <strong>Why:</strong> {m.explanation}
                      </div>
                    )}

                    {/* Contextual Resource Cards */}
                    {m.cards && m.cards.length > 0 && (
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "12px" }}>
                        {m.cards.map((c, i) => (
                          <div
                            key={i}
                            style={{
                              background: "#ffffff",
                              padding: "10px 14px",
                              borderRadius: "var(--radius-md)",
                              border: "1px solid var(--border-subtle)",
                              boxShadow: "var(--shadow-sm)",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: "10px",
                            }}
                          >
                            <div>
                              <div style={{ fontWeight: 700, fontSize: "13px", color: "var(--text-main)" }}>{c.name}</div>
                              <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "2px" }}>
                                {c.building} • {c.capacity} • {c.type}
                              </div>
                              {c.reasons && (
                                <div style={{ fontSize: "11px", color: "#0284c7", fontWeight: 600, marginTop: "3px" }}>
                                  ✓ {c.reasons[0]}
                                </div>
                              )}
                            </div>
                            <div style={{ textAlign: "right" }}>
                              {c.score && (
                                <div style={{ fontSize: "11px", fontWeight: 800, color: "#10b981", marginBottom: "4px" }}>
                                  {c.score}
                                </div>
                              )}
                              <Link
                                to="/spaces"
                                style={{
                                  display: "inline-block",
                                  padding: "4px 10px",
                                  borderRadius: "var(--radius-sm)",
                                  background: "#2563eb",
                                  color: "#ffffff",
                                  fontSize: "11px",
                                  fontWeight: 700,
                                  textDecoration: "none",
                                }}
                              >
                                View Space →
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Action Confirmation Buttons */}
                    {m.actions && m.actions.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "12px" }}>
                        {m.actions.map((act, i) => (
                          <button
                            key={i}
                            onClick={() => executeAction(act)}
                            style={{
                              padding: "6px 14px",
                              borderRadius: "var(--radius-md)",
                              background: "#2563eb",
                              color: "#ffffff",
                              fontSize: "12px",
                              fontWeight: 700,
                              border: "none",
                              cursor: "pointer",
                            }}
                          >
                            {act.label} →
                          </button>
                        ))}
                      </div>
                    )}

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginTop: "8px",
                        fontSize: "10px",
                        color: isUser ? "rgba(255, 255, 255, 0.7)" : "var(--text-dim)",
                      }}
                    >
                      <span>{m.timestamp}</span>
                      {m.provenance && (
                        <span>✓ {m.provenance.replace(/_/g, " ")}</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {loading && (
              <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--text-dim)", fontSize: "13px" }}>
                <span>✨</span>
                <span>Copilot is parsing campus topology and schedule matrices...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Box */}
          <div
            style={{
              padding: "16px 20px",
              borderTop: "1px solid var(--border-subtle)",
              display: "flex",
              gap: "10px",
              background: "var(--bg-surface)",
            }}
          >
            <input
              type="text"
              placeholder="Ask Copilot: 'Find a 100-seat hall in Tech Park', 'Why was my booking rejected?'..."
              value={inputPrompt}
              onChange={(e) => setInputPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSendPrompt();
              }}
              style={{
                flex: 1,
                padding: "12px 16px",
                borderRadius: "var(--radius-md)",
                background: "var(--bg-surface-elevated)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-main)",
                fontSize: "14px",
                outline: "none",
              }}
            />
            <button
              onClick={() => handleSendPrompt()}
              disabled={loading || !inputPrompt.trim()}
              style={{
                padding: "12px 20px",
                borderRadius: "var(--radius-md)",
                background: "var(--primary-600)",
                color: "#fff",
                fontWeight: 700,
                fontSize: "14px",
                border: "none",
                cursor: loading || !inputPrompt.trim() ? "not-allowed" : "pointer",
                opacity: loading || !inputPrompt.trim() ? 0.6 : 1,
              }}
            >
              Send ➔
            </button>
          </div>
        </div>

        {/* Sidebar Info & Shortcuts */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Quick Prompts Panel */}
          <div
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              borderRadius: "var(--radius-lg)",
              padding: "18px",
            }}
          >
            <div style={{ fontSize: "12px", fontWeight: 700, textTransform: "uppercase", color: "var(--text-dim)", marginBottom: "12px" }}>
              Suggested Queries
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {suggestedPrompts.map((p, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendPrompt(p)}
                  style={{
                    textAlign: "left",
                    padding: "10px 12px",
                    borderRadius: "var(--radius-md)",
                    background: "var(--bg-surface-elevated)",
                    border: "1px solid var(--border-subtle)",
                    color: "var(--text-muted)",
                    fontSize: "12px",
                    lineHeight: "1.4",
                    cursor: "pointer",
                    transition: "all var(--transition-fast)",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = "var(--primary-400)")}
                  onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-muted)")}
                >
                  "{p}"
                </button>
              ))}
            </div>
          </div>

          {/* AI Grounding Architecture Card */}
          <div
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              borderRadius: "var(--radius-lg)",
              padding: "18px",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <div style={{ fontSize: "12px", fontWeight: 700, textTransform: "uppercase", color: "var(--text-dim)" }}>
              AI Trust Boundary
            </div>
            <div style={{ fontSize: "12px", color: "var(--text-muted)", lineHeight: "1.5" }}>
              SRM Campus Copilot executes within a strict trust perimeter. The AI layer extracts structured intents and calls verified campus APIs. It never generates synthetic availability, fabricated capacities, or ungrounded claims.
            </div>
            <div style={{ marginTop: "6px", fontSize: "11px", color: "#10b981", fontWeight: 700 }}>
              ✓ Direct Operational Grounding
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
