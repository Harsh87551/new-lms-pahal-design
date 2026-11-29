import React, { useEffect, useState } from "react";
import Header from "../components/Header";
import API from "../services/api";
import { HelpCircle, Send, MessageSquare, CheckCircle, Clock } from "lucide-react";

const SupportPage = () => {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("Academic Query");
  const [priority, setPriority] = useState("Medium");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    fetchTickets();
  }, []);

  const fetchTickets = async () => {
    try {
      const res = await API.get("/support");
      if (res.data.success) {
        setTickets(res.data.tickets || []);
      }
    } catch (e) {
      console.error("Support error:", e);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    setSubmitting(true);
    try {
      const res = await API.post("/support", {
        subject,
        category,
        priority,
        message,
      });
      if (res.data.success) {
        setMsg(res.data.message);
        setSubject("");
        setMessage("");
        fetchTickets();
      }
    } catch (e) {
      setErr(e.response?.data?.message || "Failed to submit support ticket");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Header
        title="Help & Support"
        subtitle="Ask questions and get help from your academic support center"
      />

      <div className="page-body">
        <div className="responsive-split-grid">
          {/* Create Ticket Form */}
          <div className="card">
            <div className="card-header">
              <div className="card-title">
                <HelpCircle size={18} color="#4f46e5" />
                <span>Submit a Support Request</span>
              </div>
            </div>

            {msg && (
              <div style={{ padding: "10px", background: "#dcfce7", color: "#15803d", borderRadius: "8px", fontSize: "13px", marginBottom: "16px" }}>
                {msg}
              </div>
            )}
            {err && (
              <div style={{ padding: "10px", background: "#fee2e2", color: "#b91c1c", borderRadius: "8px", fontSize: "13px", marginBottom: "16px" }}>
                {err}
              </div>
            )}

            <form onSubmit={handleCreateTicket}>
              <div style={{ marginBottom: "14px" }}>
                <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, color: "#475569", marginBottom: "5px" }}>
                  Subject / Topic
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Query regarding portfolio review or test schedule"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  style={{ width: "100%", padding: "10px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "8px", outline: "none" }}
                />
              </div>

              <div className="responsive-split-grid" style={{ gap: "14px", marginBottom: "14px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, color: "#475569", marginBottom: "5px" }}>
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    style={{ width: "100%", padding: "10px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "8px", outline: "none" }}
                  >
                    <option value="Academic Query">Academic Query</option>
                    <option value="Batch / Schedule">Batch / Schedule</option>
                    <option value="Online Class Tech Support">Online Class Tech Support</option>
                    <option value="Fee & Payment Enquiry">Fee & Payment Enquiry</option>
                    <option value="Study Material Request">Study Material Request</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, color: "#475569", marginBottom: "5px" }}>
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    style={{ width: "100%", padding: "10px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "8px", outline: "none" }}
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
              </div>

              <div style={{ marginBottom: "20px" }}>
                <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, color: "#475569", marginBottom: "5px" }}>
                  Detailed Message / Question
                </label>
                <textarea
                  required
                  rows={5}
                  placeholder="Describe your query in detail..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  style={{ width: "100%", padding: "10px", fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "8px", outline: "none" }}
                />
              </div>

              <button type="submit" disabled={submitting} className="btn btn-primary" style={{ width: "100%" }}>
                <Send size={15} />
                <span>{submitting ? "Submitting..." : "Send Ticket"}</span>
              </button>
            </form>
          </div>

          {/* Ticket History */}
          <div className="card">
            <div className="card-header">
              <div className="card-title">
                <MessageSquare size={18} color="#059669" />
                <span>My Past Queries ({tickets.length})</span>
              </div>
            </div>

            {loading ? (
              <div className="empty-box">Loading your tickets...</div>
            ) : tickets.length === 0 ? (
              <div className="empty-box">You haven't submitted any queries yet.</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxHeight: "540px", overflowY: "auto" }}>
                {tickets.map((t) => (
                  <div
                    key={t.id}
                    className="card-subtle"
                    style={{
                      padding: "14px",
                      borderRadius: "8px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                      <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--brand-primary)" }}>
                        #{t.id} • {t.category}
                      </span>
                      <span className={`badge ${t.status === "Open" ? "badge-warning" : "badge-success"}`}>
                        ● {t.status}
                      </span>
                    </div>

                    <div style={{ fontWeight: 700, fontSize: "14px", color: "var(--text-main)", marginBottom: "6px" }}>
                      {t.subject}
                    </div>

                    <div style={{ fontSize: "12.5px", color: "var(--text-muted)", marginBottom: "8px" }}>
                      {t.message}
                    </div>

                    {t.admin_reply && (
                      <div
                        style={{
                          background: "var(--bg-card)",
                          border: "1px solid var(--border-color)",
                          borderRadius: "6px",
                          padding: "10px",
                          fontSize: "12px",
                          color: "var(--brand-success)",
                          marginTop: "8px",
                        }}
                      >
                        <b>Admin Reply:</b> {t.admin_reply}
                      </div>
                    )}

                    <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "6px" }}>
                      {t.created_at ? new Date(t.created_at).toLocaleString("en-IN") : ""}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default SupportPage;
