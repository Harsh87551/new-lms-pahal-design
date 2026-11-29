import React, { useEffect, useState } from "react";
import Header from "../components/Header";
import API from "../services/api";
import { Bell, Calendar, Tag } from "lucide-react";

const AnnouncementsPage = () => {
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnnouncements = async () => {
      try {
        const res = await API.get("/announcements");
        if (res.data.success) {
          setAnnouncements(res.data.announcements || []);
        }
      } catch (err) {
        console.error("Announcements error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchAnnouncements();
  }, []);

  return (
    <>
      <Header
        title="Notices & Updates"
        subtitle="Important notices, academic alerts, and official announcements"
      />

      <div className="page-body">
        {loading ? (
          <div className="empty-box">Loading notices...</div>
        ) : announcements.length === 0 ? (
          <div className="empty-box">
            <Bell size={40} className="empty-icon" />
            <div className="empty-title">No New Announcements</div>
            <div className="empty-desc">You are all caught up! New notices and official announcements will appear here.</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {announcements.map((a) => (
              <div key={a.id} className="card" style={{ marginBottom: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "10px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div
                      style={{
                        width: "36px",
                        height: "36px",
                        borderRadius: "8px",
                        background: "#fef3c7",
                        color: "#d97706",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Bell size={18} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: "16px", fontWeight: 700, color: "var(--text-main)" }}>
                        {a.title}
                      </h3>
                      <div style={{ fontSize: "12px", color: "#64748b" }}>
                        {a.created_at ? new Date(a.created_at).toLocaleString("en-IN") : "Notice"}
                      </div>
                    </div>
                  </div>
                  {a.priority && (
                    <span className={`badge ${a.priority === "high" ? "badge-danger" : "badge-secondary"}`}>
                      {a.priority}
                    </span>
                  )}
                </div>

                <div style={{ fontSize: "13.5px", color: "#334155", lineHeight: 1.6, paddingLeft: "46px" }}>
                  {a.message}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
};

export default AnnouncementsPage;
