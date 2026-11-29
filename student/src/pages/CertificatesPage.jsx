import React, { useEffect, useState } from "react";
import Header from "../components/Header";
import API from "../services/api";
import { Award, Download, CheckCircle } from "lucide-react";

const CertificatesPage = () => {
  const [certs, setCerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCerts = async () => {
      try {
        const res = await API.get("/certificates");
        if (res.data.success) {
          setCerts(res.data.certificates || []);
        }
      } catch (err) {
        console.error("Certificates error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchCerts();
  }, []);

  return (
    <>
      <Header
        title="Certificates"
        subtitle="Official course completion, diploma & participation certificates issued by Pahal Design"
      />

      <div className="page-body">
        {loading ? (
          <div className="empty-box">Loading certificates...</div>
        ) : certs.length === 0 ? (
          <div className="empty-box">
            <Award size={40} className="empty-icon" />
            <div className="empty-title">No Certificates Issued Yet</div>
            <div className="empty-desc">
              Your verified course completion and achievement certificates will appear here once issued by the examination controller.
            </div>
          </div>
        ) : (
          <div className="responsive-auto-grid">
            {certs.map((c) => (
              <div key={c.id} className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px" }}>
                    <span className="badge badge-success">● Verified</span>
                    <span style={{ fontSize: "11.5px", color: "#64748b" }}>{c.certificate_no}</span>
                  </div>

                  <h3 style={{ fontSize: "16px", fontWeight: 800, color: "var(--text-main)", marginBottom: "6px" }}>
                    {c.course_name}
                  </h3>

                  <div style={{ fontSize: "12.5px", color: "#64748b" }}>
                    Issue Date: {c.issue_date ? new Date(c.issue_date).toLocaleDateString("en-IN") : "—"}
                  </div>
                </div>

                <div style={{ marginTop: "18px", paddingTop: "12px", borderTop: "1px solid #f1f5f9" }}>
                  {c.certificate_url ? (
                    <a
                      href={c.certificate_url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-primary"
                      style={{ width: "100%" }}
                    >
                      <Download size={15} />
                      <span>Download Certificate</span>
                    </a>
                  ) : (
                    <button disabled className="btn btn-secondary" style={{ width: "100%" }}>
                      Digital Document Processing
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
};

export default CertificatesPage;
