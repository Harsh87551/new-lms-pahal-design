import React from "react";
import { useLocation, Link } from "react-router-dom";
import { LayoutDashboard, Download, Upload } from "lucide-react";
const routeTitleMap = {
    "/dashboard": "Dashboard Overview",
    "/user-dashboard": "User Dashboard",
    "/students": "Student Directory",
    "/add-student": "Add New Student",
    "/admissions": "General Admission",
    "/admission": "General Admission",
    "/enquiries": "Enquiry Details",
    "/enquiry-details": "Enquiry Details",
    "/received-fee": "Received Fees Collection",
    "/fees": "Received Fees Collection",
    "/outstanding-fee": "Outstanding Fees Management",
    "/classes": "Online Classes Directory",
    "/lead-manager": "Lead Details",
    "/lead-details": "Lead Details",
    "/college-lead": "College Leads",
    "/college-leads": "College Leads",
    "/download-question-lead": "Download Question Lead Details",
    "/work-with-us": "Work With Us Leads",
    "/work_with_us": "Work With Us Leads",
    "/interest-form": "Interest Form Leads",
    "/interest_form": "Interest Form Leads",
    "/partner-with-us": "Partner With Us Leads",
    "/partner_with_us": "Partner With Us Leads",
    "/scholarship-test": "Scholarship Test Leads",
    "/scholarship_test": "Scholarship Test Leads",
    "/contact-us": "Contact Us Queries",
    "/contact_us": "Contact Us Queries",
    "/user-access": "User Access & Permissions",
    "/performance-report": "Performance Report",
    "/college-details": "College Details",
    "/settings": "Operational Settings",
    "/integration": "Lead Integration Hub",
    "/lead-integration": "Lead Integration Hub",
    "/page-structure": "Page Structure & Sidebar",
    "/profile": "User Profile & Credentials",
    "/change-password": "CHANGE/UPDATE SETTINGS",
    "/changepassword": "CHANGE/UPDATE SETTINGS",
    "/user-log-file": "User Log File & Audit Trail",
};
const routeSubtitleMap = {
    "/dashboard": "Welcome back! Here's what's happening across your academy, enrollments, and lead pipeline.",
    "/user-dashboard": "Personalized counselor activity, student follow-ups, and daily target metrics.",
    "/students": "Search, filter, manage admissions, and view complete student educational records.",
    "/add-student": "Register and enroll a new student into the academy CRM database.",
    "/admissions": "Fast, dynamic student enrollment, course registration, and fee calculation management.",
    "/admission": "Fast, dynamic student enrollment, course registration, and fee calculation management.",
    "/enquiries": "Track student inquiries, manage course interests, schedule follow-ups, and convert inquiries to admissions.",
    "/enquiry-details": "Track student inquiries, manage course interests, schedule follow-ups, and convert inquiries to admissions.",
    "/received-fee": "Comprehensive fee receipt tracking, revenue collection reports, and payment logs.",
    "/fees": "Comprehensive fee receipt tracking, revenue collection reports, and payment logs.",
    "/outstanding-fee": "Real-time outstanding balance tracking and fee recovery management.",
    "/classes": "Manage online live classes, Zoom meeting credentials, YouTube links, and class schedules.",
    "/lead-manager": "Manage, filter, and track all incoming student leads, conversion stages, campaigns, and center allocations.",
    "/lead-details": "Manage, filter, and track all incoming student leads, conversion stages, campaigns, and center allocations.",
    "/college-lead": "Track and monitor direct college inquiry leads, admission counseling, and application progress.",
    "/college-leads": "Track and monitor direct college inquiry leads, admission counseling, and application progress.",
    "/download-question-lead": "Manage student inquiries generated via sample question paper and test paper downloads.",
    "/work-with-us": "Review, filter, and manage tutor, faculty, and employment applications.",
    "/work_with_us": "Review, filter, and manage tutor, faculty, and employment applications.",
    "/interest-form": "Track student course interest submissions and prospective center visitor inquiries.",
    "/interest_form": "Track student course interest submissions and prospective center visitor inquiries.",
    "/partner-with-us": "Manage institutional partnerships, educational center affiliations, and tie-up inquiries.",
    "/partner_with_us": "Manage institutional partnerships, educational center affiliations, and tie-up inquiries.",
    "/scholarship-test": "Manage scholarship exam applicants, test scores, discount authorizations, and enrollments.",
    "/scholarship_test": "Manage scholarship exam applicants, test scores, discount authorizations, and enrollments.",
    "/contact-us": "Review inquiries, messages, and direct customer queries received from the public website.",
    "/contact_us": "Review inquiries, messages, and direct customer queries received from the public website.",
    "/user-access": "Configure staff user accounts, role authorizations, and operational privileges.",
    "/performance-report": "Comprehensive analytics on center revenues, counselor conversions, and lead velocity.",
    "/college-details": "Manage partner colleges, affiliated institutions, cutoffs, and admissions quota.",
    "/settings": "Configure academy master data, courses, lead statuses, centers, and system parameters.",
    "/integration": "Connect website forms, Google Sheets, Meta Lead Ads, and webhooks directly to CRM.",
    "/lead-integration": "Connect website forms, Google Sheets, Meta Lead Ads, and webhooks directly to CRM.",
    "/page-structure": "Configure navigation menus, role permissions, and sidebar icon linkages.",
    "/profile": "Manage your administrative credentials, personal details, contact information, and assigned center access.",
    "/change-password": "Update your account security password and authentication credentials.",
    "/changepassword": "Update your account security password and authentication credentials.",
    "/user-log-file": "Track system user activity logs, login trails, and security audit events.",
};
export const BreadcrumbsHeader = ({ title, subtitle, pageName, onEmptyTable, onImportData, onExportData, actions, customLinks, }) => {
    const location = useLocation();
    const currentPath = location.pathname.toLowerCase();
    // Determine active page title dynamically
    const activeTitle = title ||
        pageName ||
        routeTitleMap[currentPath] ||
        currentPath
            .replace(/^\//, "")
            .replace(/[-_]/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase()) ||
        "Overview";
    // Determine active page subtitle dynamically
    const activeSubtitle = subtitle ||
        routeSubtitleMap[currentPath] ||
        `Manage, filter, and track all ${activeTitle.toLowerCase()} and system records.`;
    return (<section className="lead-top-header">
      {/* Top Header & Description matching user requested Tailwind template */}
      <div className="flex flex-col gap-2">
        <h1
          className="text-3xl font-bold tracking-tight bg-linear-to-r from-primary to-primary/60 bg-clip-text text-transparent"
          style={{ fontSize: "1.5rem", fontWeight: 800 }}
        >
          {activeTitle}
        </h1>
        <p className="text-muted-foreground text-xs italic">
          {activeSubtitle}
        </p>
      </div>

      <div className="lead-top-header-right">
        {actions && <div className="lead-header-actions">{actions}</div>}

        <ol className="breadcrumb lead-breadcrumb-list">
          <li>
            <Link to="/dashboard" className="lead-bc-brand" style={{ color: "#d9534f", fontWeight: 600 }}>
              <LayoutDashboard size={13} style={{ color: "#d9534f" }}/> Pahal Design
            </Link>
          </li>

          {customLinks &&
            customLinks.map((item, idx) => (<li key={idx}>
                {item.onClick ? (<a onClick={item.onClick} className="lead-bc-link">
                    {item.label}
                  </a>) : item.url ? (<Link to={item.url} className="lead-bc-link">
                    {item.label}
                  </Link>) : (<span className="lead-bc-link">{item.label}</span>)}
              </li>))}

          {onEmptyTable && (<li>
              <a onClick={onEmptyTable} className="lead-bc-link">
                Empty Table
              </a>
            </li>)}

          {onImportData && (<li>
              <a onClick={onImportData} className="lead-bc-export-btn" style={{ backgroundColor: "#00a65a" }}>
                <Upload size={11}/> Import
              </a>
            </li>)}

          {onExportData && (<li>
              <a onClick={onExportData} className="lead-bc-export-btn" style={{ backgroundColor: "#00a65a" }}>
                <Download size={11}/> Export Data
              </a>
            </li>)}

          <li>
            <span className="lead-bc-active">{activeTitle}</span>
          </li>
        </ol>
      </div>
    </section>);
};
export default BreadcrumbsHeader;
