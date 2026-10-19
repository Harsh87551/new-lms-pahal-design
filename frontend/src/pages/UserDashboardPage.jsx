import React, { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Info } from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import { dashboardAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";
import CounselorLeadChart from "../components/CounselorLeadChart";
import AllocationSnapshotChart from "../components/AllocationSnapshotChart";
import LeadStageSegregationChart from "../components/LeadStageSegregationChart";
import CustomDatePicker from "../components/common/CustomDatePicker";
import Select from "react-select";
import { standard38SelectStyles, } from "../components/common/ReactSelectStyles";
const UserDashboardPage = () => {
    const { user, isImpersonating } = useAuth();
    const userRole = (user?.role || "").toLowerCase();
    const userDesig = (user?.designation || "").toLowerCase();
    const userType = (user?.type || "").toLowerCase();
    const isAdmin = (Number(user?.admin) === 1 ||
        userDesig.includes("super admin") ||
        userDesig.includes("superadmin") ||
        userRole.includes("super admin") ||
        userRole.includes("superadmin") ||
        userType === "admin" ||
        userRole === "admin") &&
        !isImpersonating &&
        userType !== "college" &&
        userDesig !== "college";
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const userOptions = useMemo(() => {
        const opts = [];
        if (isAdmin)
            opts.push({ value: "all", label: "All Users" });
        if (data?.users) {
            data.users.forEach((u) => {
                opts.push({
                    value: String(u.ID),
                    label: `${u.name}${u.email ? ` (${u.email})` : ""}`,
                });
            });
        }
        return opts;
    }, [isAdmin, data?.users]);
    const [error, setError] = useState("");
    // Default dates strictly matching screenshot: 20-01-2025 to 24-09-2026
    const defaultFrom = "20-01-2025";
    const defaultTo = "24-09-2026";
    const [searchParams] = useSearchParams();
    const [fromDate, setFromDate] = useState(defaultFrom);
    const [toDate, setToDate] = useState(defaultTo);
    const [selectedUser, setSelectedUser] = useState(isAdmin ? (searchParams.get("userId") || "all") : (user?.id ? String(user.id) : "all"));
    const fetchData = async (fromVal, toVal, userVal) => {
        setLoading(true);
        setError("");
        try {
            const res = await dashboardAPI.getUserStats(fromVal || fromDate, toVal || toDate, userVal !== undefined ? userVal : selectedUser);
            if (res.data.success) {
                setData(res.data);
            }
            else {
                setError("Failed to load user dashboard data");
            }
        }
        catch (e) {
            setError("Error loading data: " + (e?.message || "Unknown error"));
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchData(fromDate, toDate, selectedUser);
    }, []);
    const handleGo = (e) => {
        e.preventDefault();
        fetchData(fromDate, toDate, selectedUser);
    };
    const handleUserChange = (userId) => {
        setSelectedUser(userId);
        fetchData(fromDate, toDate, userId);
    };
    return (<AdminLayout>
      <div className="content-wrapper">

        {/* Main Content matching PHP layout */}
        <section className="content-original">
          <div className="row">
            <div className="col-xs-12">
              <div className="nav-tabs-custom" style={{ background: "#ECF0F5", boxShadow: "none" }}>
                <div className="tab-content" style={{ background: "#ECF0F5", padding: "0" }}>
                  {/* Top Bar: Date filter aligned to the right side */}
                  <div style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            flexWrap: "wrap",
            gap: "10px",
            marginBottom: "14px",
            width: "100%",
        }}>
                    <div style={{ marginLeft: "auto" }}>
                      <form onSubmit={handleGo} style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                        <div style={{ width: "135px" }}>
                          <CustomDatePicker value={fromDate} onChange={(val) => setFromDate(val)} placeholder="DD-MM-YYYY"/>
                        </div>
                        <div style={{ width: "135px" }}>
                          <CustomDatePicker value={toDate} onChange={(val) => setToDate(val)} placeholder="DD-MM-YYYY"/>
                        </div>
                        <button type="submit" style={{
            backgroundColor: "#3c8dbc",
            borderColor: "#367fa9",
            color: "#ffffff",
            padding: "6px 14px",
            fontSize: "12px",
            fontWeight: 600,
            borderRadius: "3px",
            cursor: "pointer",
            border: "1px solid #367fa9",
            height: "36px",
        }}>
                          Go
                        </button>
                      </form>
                    </div>
                  </div>

                  {error && (<div style={{ color: "#d9534f", padding: "10px", background: "#fdf7f7", marginBottom: "10px" }}>
                      {error}
                    </div>)}

                  {loading && (<div style={{ textAlign: "center", padding: "40px", color: "#666" }}>
                      Loading dashboard data...
                    </div>)}

                  {!loading && data && (<>
                      {/* Section 1: User Wise Lead and Application Count */}
                      <div style={{
                background: "#FFFFFF",
                marginTop: "10px",
                borderRadius: "3px",
                border: "1px solid #d2d6de",
                boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
            }}>
                        <p style={{
                padding: "10px 14px",
                fontWeight: 600,
                borderBottom: "1px solid #ccc",
                fontSize: "16px",
                margin: 0,
                color: "#333",
            }}>
                          User Wise Lead and Application Count
                        </p>
                        <div style={{ width: "96%", margin: "auto", padding: "10px 0" }}>
                          <CounselorLeadChart data={data.counselorLeads}/>
                        </div>
                      </div>

                      <div style={{ height: "15px" }}/>

                      {/* Section 2: User wise Segregation Bar */}
                      <div style={{
                background: "#FFFFFF",
                borderRadius: "3px",
                border: "1px solid #d2d6de",
                boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
            }}>
                        <div style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 14px",
                flexWrap: "wrap",
                gap: "10px",
            }}>
                          <label style={{ color: "#000", fontSize: "16px", fontWeight: 500, margin: 0 }}>
                            User wise Segregation
                          </label>
                          <div style={{ width: "35%", minWidth: "220px" }}>
                            <Select name="assignid" isDisabled={!isAdmin} options={userOptions} value={userOptions.find((opt) => opt.value === String(selectedUser)) || userOptions[0]} onChange={(opt) => handleUserChange(opt ? opt.value : "all")} isSearchable styles={standard38SelectStyles} menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}/>
                          </div>
                        </div>
                      </div>

                      <div style={{ height: "15px" }}/>

                      {/* Section 3: Allocation Snapshot & Lead Stage Segregation */}
                      <div style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "15px",
            }}>
                        <AllocationSnapshotChart totalLeads={data.totalLeads}/>
                        <LeadStageSegregationChart stages={data.leadStages}/>
                      </div>

                      <div style={{ height: "15px" }}/>

                      {/* Section 4: Lead Sub Stage Segregation & Activity Feeds */}
                      <div style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "15px",
            }}>
                        <div style={{
                background: "#FFFFFF",
                height: "400px",
                border: "1px solid #d2d6de",
                borderRadius: "3px",
                boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
                overflow: "hidden",
            }}>
                          <p style={{
                padding: "10px 14px",
                fontWeight: 600,
                borderBottom: "1px solid #ccc",
                fontSize: "16px",
                margin: 0,
                color: "#333",
            }}>
                            Lead Sub Stage Segregation
                          </p>
                          <div style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height: "320px",
                color: "#990000",
                fontSize: "14px",
                fontWeight: 500,
                textAlign: "center",
                padding: "0 15px",
            }}>
                            Data Will Be displayed after some times as data will feed in CRM..
                          </div>
                        </div>

                        <div style={{
                background: "#FFFFFF",
                height: "400px",
                border: "1px solid #d2d6de",
                borderRadius: "3px",
                boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
                overflow: "hidden",
            }}>
                          <p style={{
                padding: "10px 14px",
                fontWeight: 600,
                borderBottom: "1px solid #ccc",
                fontSize: "16px",
                margin: 0,
                color: "#333",
            }}>
                            Activity Feeds
                          </p>
                          <div style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height: "320px",
                color: "#990000",
                fontSize: "14px",
                fontWeight: 500,
                textAlign: "center",
                padding: "0 15px",
            }}>
                            Data Will Be displayed after some times as data will feed in CRM..
                          </div>
                        </div>
                      </div>

                      <div style={{ height: "20px" }}/>

                      {/* Section 5: Engagement Chart */}
                      <div style={{
                background: "#FFFFFF",
                height: "300px",
                border: "1px solid #d2d6de",
                borderRadius: "3px",
                boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
                overflow: "hidden",
                marginBottom: "20px",
            }}>
                        <p style={{
                padding: "10px 14px",
                fontWeight: 600,
                borderBottom: "1px solid #ccc",
                fontSize: "16px",
                margin: 0,
                display: "flex",
                alignItems: "center",
                gap: "6px",
                color: "#333",
            }}>
                          Engagement Chart <Info size={15} color="#999999"/>
                        </p>
                        <div style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height: "230px",
                color: "#990000",
                fontSize: "14px",
                fontWeight: 500,
                textAlign: "center",
                padding: "0 15px",
            }}>
                          Data Will Be displayed after some times as data will feed In CRM..
                        </div>
                      </div>
                    </>)}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </AdminLayout>);
};
export default UserDashboardPage;
