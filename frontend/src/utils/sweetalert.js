import Swal from "sweetalert2";
import "sweetalert2/dist/sweetalert2.min.css";
// Configure LMS custom theme defaults
export const crmSwal = Swal.mixin({
  customClass: {
    popup: "crm-swal-popup",
    title: "crm-swal-title",
    confirmButton: "crm-swal-confirm-btn",
    cancelButton: "crm-swal-cancel-btn",
  },
  buttonsStyling: true,
  confirmButtonColor: "#0284c7",
  cancelButtonColor: "#64748b",
});
/**
 * Show a success SweetAlert modal
 */
export const showSuccess = (message, title = "Success") => {
  return crmSwal.fire({
    icon: "success",
    title,
    text: message,
    confirmButtonColor: "#009966",
    confirmButtonText: "OK",
  });
};
/**
 * Show an error SweetAlert modal
 */
export const showError = (message, title = "Error") => {
  return crmSwal.fire({
    icon: "error",
    title,
    text: message,
    confirmButtonColor: "#ef4444",
    confirmButtonText: "OK",
  });
};
/**
 * Show a warning SweetAlert modal
 */
export const showWarning = (message, title = "Warning") => {
  return crmSwal.fire({
    icon: "warning",
    title,
    text: message,
    confirmButtonColor: "#f59e0b",
    confirmButtonText: "OK",
  });
};
/**
 * Show an info SweetAlert modal
 */
export const showInfo = (message, title = "Information") => {
  return crmSwal.fire({
    icon: "info",
    title,
    text: message,
    confirmButtonColor: "#0284c7",
    confirmButtonText: "OK",
  });
};
/**
 * Show a confirm SweetAlert modal returning a Promise<boolean>
 */
export const showConfirm = async (message, options) => {
  const isDanger = options?.isDanger ?? true;
  const result = await crmSwal.fire({
    title: options?.title || "Are you sure?",
    ...(options?.html ? { html: options.html } : { text: message }),
    icon: isDanger ? "warning" : "question",
    showCancelButton: true,
    confirmButtonColor: isDanger ? "#dc2626" : "#0284c7",
    cancelButtonColor: "#64748b",
    confirmButtonText:
      options?.confirmButtonText || (isDanger ? "Yes, Proceed" : "Yes"),
    cancelButtonText: options?.cancelButtonText || "Cancel",
    reverseButtons: true,
    ...options,
  });
  return Boolean(result.isConfirmed);
};
/**
 * Show a high-priority cascading deletion confirmation dialog
 * Explicitly warns the user that all students, batches, attendance, fee dues,
 * schedules, and related critical data will be permanently deleted.
 */
export const showCascadeDeleteConfirm = async ({
  entityType = "course", // "course" | "batch" | "student"
  entityName = "",
  count = 1,
  isBulk = false,
}) => {
  const isCourse = entityType === "course";
  const isBatch = entityType === "batch";
  const isStudent = entityType === "student";

  const typeLabel = isCourse ? "Course" : isBatch ? "Batch" : "Student";
  const pluralLabel = isCourse ? "Courses" : isBatch ? "Batches" : "Students";

  const targetTitle = isBulk
    ? `Delete ${count} Selected ${pluralLabel}?`
    : `Delete ${typeLabel}: "${entityName}"?`;

  const itemHeadline = isBulk
    ? `Are you sure you want to permanently delete <strong>${count} selected ${pluralLabel.toLowerCase()}</strong>?`
    : `Are you sure you want to permanently delete ${typeLabel.toLowerCase()} <strong>"${entityName}"</strong>?`;

  const dataListHtml = isCourse
    ? `
      <ul style="margin: 6px 0 0 0; padding-left: 20px; color: #991b1b; font-size: 13px; line-height: 1.65; text-align: left;">
        <li>All <strong>enrolled students</strong> associated with this course</li>
        <li>All <strong>batches and cohorts</strong> running under this course</li>
        <li>All <strong>fee dues, ledgers, discount structures &amp; payment receipts</strong></li>
        <li>All <strong>curriculum modules, topics &amp; syllabus records</strong></li>
        <li>All <strong>class schedules &amp; attendance history</strong></li>
      </ul>
    `
    : isBatch
    ? `
      <ul style="margin: 6px 0 0 0; padding-left: 20px; color: #991b1b; font-size: 13px; line-height: 1.65; text-align: left;">
        <li>All <strong>students enrolled</strong> in this batch</li>
        <li>All <strong>class attendance rosters &amp; student presence logs</strong></li>
        <li>All <strong>scheduled lectures, faculty assignments &amp; meeting links</strong></li>
        <li>All <strong>batch-specific fee ledgers, installments &amp; outstanding dues</strong></li>
      </ul>
    `
    : `
      <ul style="margin: 6px 0 0 0; padding-left: 20px; color: #991b1b; font-size: 13px; line-height: 1.65; text-align: left;">
        <li>All <strong>academic records, enrolled batches &amp; assigned courses</strong></li>
        <li>All <strong>class attendance rosters &amp; session participation logs</strong></li>
        <li>All <strong>fee ledger records, receipts &amp; transaction history</strong></li>
        <li>All <strong>login credentials &amp; student profile information</strong></li>
      </ul>
    `;

  const html = `
    <div style="text-align: left; font-size: 13.5px; line-height: 1.5; color: #1e293b;">
      <p style="margin: 0 0 12px 0; font-size: 14px; color: #334155;">
        ${itemHeadline}
      </p>

      <div style="background: #fff1f2; border: 1.5px solid #fecdd3; border-radius: 10px; padding: 14px 16px; margin: 12px 0;">
        <div style="color: #991b1b; font-weight: 800; font-size: 13.5px; display: flex; align-items: center; gap: 7px; letter-spacing: 0.02em;">
          <span>⚠️</span>
          <span>CRITICAL PERMANENT DATA LOSS WARNING</span>
        </div>
        <p style="margin: 8px 0 4px 0; font-size: 13px; color: #b91c1c; font-weight: 600;">
          Deleting this ${typeLabel.toLowerCase()} will also immediately and permanently delete all its associated records:
        </p>
        ${dataListHtml}
      </div>

      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 9px 12px; margin-top: 10px; text-align: center;">
        <span style="color: #dc2626; font-weight: 700; font-size: 12.5px;">
          🛑 This action is irreversible and cannot be undone!
        </span>
      </div>
    </div>
  `;

  const result = await crmSwal.fire({
    title: targetTitle,
    html,
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#dc2626",
    cancelButtonColor: "#64748b",
    confirmButtonText: isBulk
      ? `Yes, Delete ${count} ${pluralLabel} & All Data`
      : `Yes, Delete ${typeLabel} & All Data`,
    cancelButtonText: "Cancel, Keep Safe",
    reverseButtons: true,
    focusCancel: true,
    customClass: {
      popup: "crm-swal-popup crm-swal-cascade-popup",
      title: "crm-swal-title",
      confirmButton: "crm-swal-confirm-btn",
      cancelButton: "crm-swal-cancel-btn",
    },
  });

  return Boolean(result.isConfirmed);
};
/**
 * Show a quick corner toast notification
 */
export const showToast = (message, icon = "success") => {
  const Toast = Swal.mixin({
    toast: true,
    position: "top-end",
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true,
    didOpen: (toast) => {
      toast.onmouseenter = Swal.stopTimer;
      toast.onmouseleave = Swal.resumeTimer;
    },
  });
  return Toast.fire({
    icon,
    title: message,
  });
};
/**
 * Global window.alert replacement using SweetAlert2
 */
if (typeof window !== "undefined") {
  window.alert = (message) => {
    const text =
      typeof message === "string" ? message : JSON.stringify(message);
    const lower = (text || "").toLowerCase();
    let icon = "info";
    let title = "Notice";
    if (
      lower.includes("success") ||
      lower.includes("saved") ||
      lower.includes("enrolled") ||
      lower.includes("completed") ||
      lower.includes("logged successfully")
    ) {
      icon = "success";
      title = "Success";
    } else if (
      lower.includes("failed") ||
      lower.includes("error") ||
      lower.includes("cannot")
    ) {
      icon = "error";
      title = "Error";
    } else if (
      lower.includes("please") ||
      lower.includes("required") ||
      lower.includes("select") ||
      lower.includes("enter") ||
      lower.includes("valid")
    ) {
      icon = "warning";
      title = "Attention";
    }
    crmSwal.fire({
      icon,
      title,
      text,
      confirmButtonColor:
        icon === "success"
          ? "#009966"
          : icon === "error"
            ? "#ef4444"
            : icon === "warning"
              ? "#f59e0b"
              : "#0284c7",
      confirmButtonText: "OK",
    });
  };
}
export default Swal;
