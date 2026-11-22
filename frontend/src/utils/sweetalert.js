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
 * Show a short, consistent Hide confirmation dialog
 * Course: "Hide this course? All associated batches and students will also be hidden."
 * Batch: "Hide this batch? All students enrolled in this batch will also be hidden."
 * Student: "Hide this student? They will be removed from active student listings."
 * Button labels: Cancel | Hide
 */
export const showHideConfirm = async ({
  entityType = "course", // "course" | "batch" | "student"
  entityName = "",
  count = 1,
  isBulk = false,
} = {}) => {
  const isCourse = entityType === "course";
  const isBatch = entityType === "batch";
  const isAdmission = entityType === "admission";

  const message = isCourse
    ? "Hide this course? All associated batches and students will also be hidden."
    : isBatch
    ? "Hide this batch? All students enrolled in this batch will also be hidden."
    : isAdmission
    ? isBulk
      ? `Hide ${count} selected admission(s)? They will be moved to Hidden Items.`
      : `Hide this admission (${entityName || "record"})? It will be moved to Hidden Items.`
    : "Hide this student? They will be removed from active student listings.";

  const result = await crmSwal.fire({
    text: message,
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#475569",
    cancelButtonColor: "#94a3b8",
    confirmButtonText: "Hide",
    cancelButtonText: "Cancel",
    reverseButtons: true,
    customClass: {
      popup: "crm-swal-popup",
      confirmButton: "crm-swal-confirm-btn",
      cancelButton: "crm-swal-cancel-btn",
    },
  });

  return Boolean(result.isConfirmed);
};

/**
 * Show an Unhide confirmation dialog
 * Confirmation: "Are you sure you want to unhide this item?"
 * Button labels: Cancel | Unhide
 */
export const showUnhideConfirm = async (params = {}) => {
  const result = await crmSwal.fire({
    text: "Are you sure you want to unhide this item?",
    icon: "question",
    showCancelButton: true,
    confirmButtonColor: "#0284c7",
    cancelButtonColor: "#64748b",
    confirmButtonText: "Unhide",
    cancelButtonText: "Cancel",
    reverseButtons: true,
    customClass: {
      popup: "crm-swal-popup",
      confirmButton: "crm-swal-confirm-btn",
      cancelButton: "crm-swal-cancel-btn",
    },
  });

  return Boolean(result.isConfirmed);
};

export const showCascadeDeleteConfirm = async (params) => {
  return showHideConfirm(params);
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
