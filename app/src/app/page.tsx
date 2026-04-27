"use client";

import { useState, useRef, useEffect, useCallback } from "react";

// ──────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────
type TaskType = "reel" | "post" | "strategy" | "general";

interface ContentOutput {
  hook?: string;
  mainContent?: string;
  cta?: string;
  hashtags?: string[];
  notes?: string;
  visualDescription?: string;
}
interface MetaOutput {
  targetAudience?: string;
  bestPostingTime?: string;
  estimatedReach?: string;
  platform?: string;
}
interface AIResult {
  title?: string;
  task?: TaskType;
  content?: ContentOutput;
  metadata?: MetaOutput;
}
interface SavedConversation {
  id: string;
  title: string;
  task: TaskType;
  message: string;
  result: AIResult;
  rawText: string | null;
  createdAt: string;
}

// ──────────────────────────────────────────────────────────
// Constants
// ──────────────────────────────────────────────────────────
function detectTaskClient(msg: string): TaskType {
  const m = msg.toLowerCase();
  if (m.includes("reel") || m.includes("video") || m.includes("ريل") || m.includes("فيديو")) return "reel";
  if (m.includes("post") || m.includes("caption") || m.includes("بوست") || m.includes("كابشن")) return "post";
  if (m.includes("plan") || m.includes("strategy") || m.includes("استراتيجية") || m.includes("خطة")) return "strategy";
  return "general";
}

const TASK_ICONS: Record<TaskType, string> = {
  reel: "🎬", post: "📝", strategy: "📊", general: "✨",
};

const HINTS = ["Reel", "Post", "Strategy", "Campaign"];
const SUGGESTIONS = [
  { label: "☕ Coffee reel for students", prompt: "Create reel for coffee shop targeting students" },
  { label: "📸 Product launch post", prompt: "Instagram post for a new product launch" },
  { label: "📊 30-day content plan", prompt: "30-day content calendar for a gym" },
  { label: "🌙 Ramadan campaign ideas", prompt: "Reel hook ideas for Ramadan campaign" },
];

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ──────────────────────────────────────────────────────────
// Main Component
// ──────────────────────────────────────────────────────────
export default function Home() {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AIResult | null>(null);
  const [rawText, setRawText] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<SavedConversation[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const detectedTask = message.trim() ? detectTaskClient(message) : null;

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.max(80, ta.scrollHeight)}px`;
  }, [message]);

  // Load history on mount
  const loadHistory = useCallback(async (q?: string) => {
    try {
      const url = q ? `/api/conversations?q=${encodeURIComponent(q)}` : "/api/conversations";
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) setHistory(data.conversations);
    } catch { /* silent */ }
  }, []);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  // Generate content
  const submit = useCallback(async (msg?: string) => {
    const final = (msg ?? message).trim();
    if (!final || loading) return;
    setLoading(true); setError(""); setResult(null); setRawText("");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: final }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Generation failed");
      setResult(data.output);
      setRawText(data.rawText || "");
      // Refresh history after save
      loadHistory();
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  }, [message, loading, loadHistory]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); }
  };

  const copy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const loadConversation = (conv: SavedConversation) => {
    setMessage(conv.message);
    setResult(conv.result);
    setRawText(conv.rawText || "");
    setHistoryOpen(false);
    setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 200);
  };

  const deleteConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingId(id);
    try {
      await fetch(`/api/conversations/${id}`, { method: "DELETE" });
      setHistory(prev => prev.filter(c => c.id !== id));
      if (result && rawText) { /* keep current result */ }
    } finally {
      setDeletingId(null);
    }
  };

  const filteredHistory = historySearch.trim()
    ? history.filter(c =>
        c.message.toLowerCase().includes(historySearch.toLowerCase()) ||
        c.title.toLowerCase().includes(historySearch.toLowerCase())
      )
    : history;

  return (
    <>
      {/* ── Animated Background ── */}
      <div className="bg-scene" aria-hidden>
        <div className="blob blob-1" />
        <div className="blob blob-2" />
        <div className="blob blob-3" />
        <div className="blob blob-4" />
        <svg className="wave-svg" viewBox="0 0 1440 320" preserveAspectRatio="none">
          <path fill="rgba(78,205,196,0.12)" d="M0,160 C320,260 640,60 960,160 C1280,260 1440,100 1440,160 L1440,320 L0,320 Z" />
        </svg>
        <svg className="wave-svg-2" viewBox="0 0 1440 320" preserveAspectRatio="none">
          <path fill="rgba(255,255,255,0.5)" d="M0,200 C200,120 500,280 800,180 C1100,80 1300,240 1440,180 L1440,320 L0,320 Z" />
        </svg>
      </div>

      <div className="app">
        {/* ── HEADER ── */}
        <header className="header">
          <div className="header-logo">
            <div className="logo-mark">✦</div>
            <span className="logo-name">Marketing AI</span>
          </div>
          <nav className="header-nav">
            <button className="nav-link">Features</button>
            <button className="nav-link">Pricing</button>
            <button className="nav-link">Examples</button>
          </nav>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {/* History toggle button */}
            <button
              id="history-toggle-btn"
              className="nav-link"
              onClick={() => setHistoryOpen(o => !o)}
              style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "7px 14px",
                background: historyOpen ? "rgba(78,205,196,0.12)" : "rgba(255,255,255,0.4)",
                border: "1px solid",
                borderColor: historyOpen ? "rgba(78,205,196,0.4)" : "rgba(255,255,255,0.6)",
                borderRadius: "20px",
                color: historyOpen ? "var(--teal)" : "var(--text-2)",
                fontSize: 13,
                fontWeight: 600,
                backdropFilter: "blur(8px)",
              }}
            >
              🕐 History
              {history.length > 0 && (
                <span style={{
                  background: "var(--teal)", color: "#fff",
                  borderRadius: "10px", padding: "1px 7px", fontSize: 11, fontWeight: 700,
                }}>
                  {history.length}
                </span>
              )}
            </button>
            <button className="header-cta">Get Started →</button>
          </div>
        </header>

        {/* ── HISTORY PANEL ── */}
        {historyOpen && (
          <div className="history-panel" id="history-panel">
            <div className="history-header">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 16 }}>🕐</span>
                <span style={{ fontWeight: 700, color: "var(--text)" }}>Saved Conversations</span>
                <span style={{ fontSize: 12, color: "var(--text-3)" }}>· stored locally on this device</span>
              </div>
              <button
                className="result-copy"
                onClick={() => setHistoryOpen(false)}
                style={{ padding: "4px 12px" }}
              >
                ✕ Close
              </button>
            </div>

            {/* Search */}
            <div style={{ padding: "0 16px 12px" }}>
              <input
                id="history-search"
                type="text"
                placeholder="Search conversations..."
                value={historySearch}
                onChange={e => setHistorySearch(e.target.value)}
                style={{
                  width: "100%", padding: "9px 14px",
                  background: "rgba(255,255,255,0.5)",
                  border: "1px solid rgba(255,255,255,0.7)",
                  borderRadius: 10, outline: "none",
                  fontSize: 13, color: "var(--text)",
                  fontFamily: "inherit",
                }}
              />
            </div>

            {/* List */}
            <div className="history-list" id="history-list">
              {filteredHistory.length === 0 ? (
                <div style={{ padding: "32px 16px", textAlign: "center", color: "var(--text-3)", fontSize: 14 }}>
                  {historySearch ? "No results found" : "No conversations yet — generate something!"}
                </div>
              ) : (
                filteredHistory.map(conv => (
                  <div
                    key={conv.id}
                    className="history-item-card"
                    onClick={() => loadConversation(conv)}
                    id={`hist-${conv.id.slice(0, 8)}`}
                  >
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                      <span style={{ fontSize: 18, flexShrink: 0, marginTop: 2 }}>
                        {TASK_ICONS[conv.task] || "✨"}
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{
                          fontWeight: 600, fontSize: 13, color: "var(--text)",
                          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                        }}>
                          {conv.title}
                        </div>
                        <div style={{
                          fontSize: 12, color: "var(--text-3)", marginTop: 3,
                          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                        }}>
                          {conv.message}
                        </div>
                        <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 5, display: "flex", gap: 8 }}>
                          <span style={{
                            padding: "2px 8px", borderRadius: 10,
                            background: "rgba(78,205,196,0.1)", color: "var(--teal)",
                            fontWeight: 600, textTransform: "capitalize",
                          }}>
                            {conv.task}
                          </span>
                          <span>{timeAgo(conv.createdAt)}</span>
                        </div>
                      </div>
                      <button
                        className="delete-btn"
                        onClick={(e) => deleteConversation(conv.id, e)}
                        disabled={deletingId === conv.id}
                        title="Delete"
                        style={{
                          background: "none", border: "none", cursor: "pointer",
                          color: "var(--text-3)", fontSize: 14, padding: "2px 6px",
                          borderRadius: 6, flexShrink: 0,
                          opacity: deletingId === conv.id ? 0.4 : 1,
                        }}
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer stats */}
            {history.length > 0 && (
              <div style={{
                padding: "10px 16px",
                borderTop: "1px solid rgba(255,255,255,0.5)",
                fontSize: 12, color: "var(--text-3)",
                display: "flex", justifyContent: "space-between",
              }}>
                <span>💾 {history.length} conversations saved locally</span>
                <span>📂 app/data/conversations.db</span>
              </div>
            )}
          </div>
        )}

        {/* ── HERO ── */}
        <main className="hero">
          <div className="hero-badge">
            <span className="badge-dot" />
            Powered by Gemini · RAG Enabled · Local Storage
          </div>

          <h1 className="hero-title">
            Intelligent<br />
            <span>Content Flow</span>
          </h1>

          <p className="hero-sub">
            Describe your marketing goal and AI generates ready-to-use reels, posts, and strategies — in seconds.
          </p>

          {/* ── CHAT CARD ── */}
          <div className="chat-card">
            <div className="chat-input-area">
              <textarea
                ref={textareaRef}
                id="chat-input"
                className="chat-input"
                placeholder="e.g. Create a viral reel for a coffee shop targeting university students..."
                value={message}
                onChange={e => setMessage(e.target.value)}
                onKeyDown={onKey}
                disabled={loading}
                rows={3}
              />
            </div>
            <div className="chat-footer">
              <div className="chat-hints">
                {HINTS.map(h => (
                  <button
                    key={h}
                    id={`hint-${h.toLowerCase()}`}
                    className="hint-chip"
                    onClick={() => setMessage(prev => prev ? `${prev} ${h.toLowerCase()}` : h)}
                    disabled={loading}
                  >
                    {h}
                  </button>
                ))}
                {detectedTask && (
                  <span className="hint-chip" style={{ opacity: 0.7, cursor: "default" }}>
                    ↳ {detectedTask}
                  </span>
                )}
              </div>
              <button
                id="generate-btn"
                className="gen-btn"
                onClick={() => submit()}
                disabled={loading || !message.trim()}
              >
                {loading
                  ? <><span className="spinner" /> Generating</>
                  : <><span>✦</span> Generate</>
                }
              </button>
            </div>
          </div>

          {/* ── ERROR ── */}
          {error && (
            <div className="error-pill" id="error-msg">
              <span>⚠</span> {error}
            </div>
          )}

          {/* ── LOADING ── */}
          {loading && (
            <div className="result-glass" style={{ width: "100%", maxWidth: "720px" }} id="loading-card">
              <div className="loading-wrap">
                <span className="spinner" style={{
                  width: 18, height: 18,
                  border: "2px solid rgba(78,205,196,.3)",
                  borderTopColor: "var(--teal)",
                  borderRadius: "50%", display: "inline-block",
                }} />
                Analyzing · Loading knowledge · Generating...
              </div>
              <div style={{ padding: "0 22px 20px", display: "flex", flexDirection: "column", gap: 10 }}>
                <div className="shimmer-block" style={{ width: "55%", height: 18 }} />
                <div className="shimmer-block" />
                <div className="shimmer-block" style={{ width: "80%" }} />
                <div className="shimmer-block" style={{ width: "65%" }} />
              </div>
            </div>
          )}

          {/* ── RESULT ── */}
          {result && !loading && (
            <div className="result-area" id="result-area" ref={resultRef}>
              <div className="result-glass">
                <div className="result-top">
                  <div className="result-label">
                    <span className="label-dot" />
                    {result.title || "Generated Content"}
                    <span style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 400, marginLeft: 6 }}>
                      · 💾 saved
                    </span>
                  </div>
                  <button
                    id="copy-btn"
                    className={`result-copy ${copied ? "ok" : ""}`}
                    onClick={() => copy(rawText || JSON.stringify(result, null, 2))}
                  >
                    {copied ? "✓ Copied" : "⎘ Copy all"}
                  </button>
                </div>

                {result.metadata && (
                  <div className="meta-row">
                    {result.metadata.targetAudience && (
                      <span className="meta-chip">👥 <b>{result.metadata.targetAudience}</b></span>
                    )}
                    {result.metadata.platform && (
                      <span className="meta-chip">📱 <b>{result.metadata.platform}</b></span>
                    )}
                    {result.metadata.bestPostingTime && (
                      <span className="meta-chip">🕐 <b>{result.metadata.bestPostingTime}</b></span>
                    )}
                    {result.metadata.estimatedReach && (
                      <span className="meta-chip">📈 <b>{result.metadata.estimatedReach}</b></span>
                    )}
                  </div>
                )}

                <div style={{ padding: "0 18px 18px" }}>
                  <div className="result-blocks">
                    {result.content?.hook && (
                      <div className="block">
                        <div className="block-head">⚡ Hook</div>
                        <div className="hook-big">{result.content.hook}</div>
                      </div>
                    )}
                    {result.content?.visualDescription && (
                      <div className="block">
                        <div className="block-head">🎥 Visual Direction</div>
                        <div className="block-content">{result.content.visualDescription}</div>
                      </div>
                    )}
                    {result.content?.mainContent && (
                      <div className="block wide">
                        <div className="block-head">
                          📄 Script / Content
                          <button
                            className="result-copy"
                            style={{ marginLeft: "auto", fontSize: 11 }}
                            onClick={() => copy(result.content?.mainContent || "")}
                          >Copy</button>
                        </div>
                        <div className="block-content">{result.content.mainContent}</div>
                      </div>
                    )}
                    {result.content?.cta && (
                      <div className="block">
                        <div className="block-head">🚀 Call to Action</div>
                        <div className="block-content" style={{ fontWeight: 600 }}>{result.content.cta}</div>
                      </div>
                    )}
                    {result.content?.notes && (
                      <div className="block">
                        <div className="block-head">💡 Tips</div>
                        <div className="block-content">{result.content.notes}</div>
                      </div>
                    )}
                    {result.content?.hashtags && result.content.hashtags.length > 0 && (
                      <div className="block wide">
                        <div className="block-head">
                          # Hashtags
                          <button
                            className="result-copy"
                            style={{ marginLeft: "auto", fontSize: 11 }}
                            onClick={() => copy(result.content!.hashtags!.map(h => h.startsWith("#") ? h : `#${h}`).join(" "))}
                          >Copy</button>
                        </div>
                        <div className="tags" id="hashtag-list">
                          {result.content.hashtags.map((t, i) => (
                            <span
                              key={i} className="tag"
                              onClick={() => copy(t.startsWith("#") ? t : `#${t}`)}
                              title="Click to copy"
                            >
                              {t.startsWith("#") ? t : `#${t}`}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "center", gap: 10 }}>
                <button
                  id="new-btn"
                  className="sug-btn"
                  onClick={() => { setResult(null); setMessage(""); textareaRef.current?.focus(); }}
                  style={{ padding: "10px 28px", fontSize: 14, fontWeight: 600 }}
                >
                  + New Content
                </button>
                <button
                  className="sug-btn"
                  onClick={() => setHistoryOpen(true)}
                  style={{ padding: "10px 20px", fontSize: 14 }}
                >
                  🕐 View History
                </button>
              </div>
            </div>
          )}

          {/* ── EMPTY SUGGESTIONS ── */}
          {!result && !loading && !error && (
            <div className="suggestions" id="suggestions">
              {SUGGESTIONS.map((s, i) => (
                <button
                  key={i}
                  id={`sug-${i}`}
                  className="sug-btn"
                  onClick={() => submit(s.prompt)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </main>
      </div>
    </>
  );
}
