import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  clearStoredAdminToken,
  deleteEnquiry,
  fetchEnquiries,
  getAdminSession,
  getStoredAdminToken,
  loginAdmin,
  updateEnquiryStatus,
} from "../api";
import { GSTIN } from "../data/siteData";

const STATUS_OPTIONS = ["new", "contacted", "quoted", "closed"];
const STATUS_FILTERS = [
  { key: "all", label: "All" },
  { key: "new", label: "New" },
  { key: "contacted", label: "Contacted" },
  { key: "quoted", label: "Quoted" },
  { key: "closed", label: "Closed" },
];

function formatDateTime(iso) {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

function formatWaTarget(waTarget) {
  if (!waTarget) return "—";
  const digits = String(waTarget).replace(/\D/g, "");
  if (digits.startsWith("91") && digits.length === 12) {
    return `+91 ${digits.slice(2)}`;
  }
  return `+${digits}`;
}

function buildWhatsappReplyLink(item) {
  const digits = String(item.phone || "").replace(/\D/g, "");
  if (!digits) return null;
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  const msg = `Hello ${item.name}, thank you for enquiring with VR Packtech Industries regarding ${item.product}${
    item.size ? ` (${item.size})` : ""
  }. Ref ID: #VRP-${item.id}. How can we help you with the quote?`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(msg)}`;
}

function buildPlainCustomerDetails(item) {
  return [
    `VR PACKTECH INDUSTRIES — CUSTOMER ENQUIRY #VRP-${item.id}`,
    `Received: ${formatDateTime(item.createdAt)}`,
    `Status: ${item.status.toUpperCase()}`,
    `Name / Company: ${item.name}`,
    `Phone / WhatsApp: ${item.phone}`,
    `Email: ${item.email || "-"}`,
    `Product: ${item.product}`,
    `Size: ${item.size || "-"}`,
    `Thickness / Micron: ${item.micron || "-"}`,
    `Estimated Quantity: ${item.quantity || "-"}`,
    `Delivery City: ${item.city || "-"}`,
    `Channel: ${item.channel}${item.waTarget ? ` (Sent to ${formatWaTarget(item.waTarget)})` : ""}`,
    `Notes: ${item.notes || "-"}`,
  ].join("\n");
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function EnquiriesPage() {
  // Auth state
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [adminUser, setAdminUser] = useState(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  // Dashboard state
  const [enquiries, setEnquiries] = useState([]);
  const [counts, setCounts] = useState({ total: 0, new: 0, contacted: 0, quoted: 0, closed: 0 });
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [toastMsg, setToastMsg] = useState("");

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 2500);
  }

  // Verify existing session on mount
  useEffect(() => {
    let active = true;
    async function verifySession() {
      const token = getStoredAdminToken();
      if (!token) {
        if (active) setCheckingAuth(false);
        return;
      }
      try {
        const data = await getAdminSession();
        if (active && data?.user) {
          setAdminUser(data.user);
        }
      } catch {
        clearStoredAdminToken();
      } finally {
        if (active) setCheckingAuth(false);
      }
    }
    verifySession();
    return () => {
      active = false;
    };
  }, []);

  // Close customer details modal on Escape
  useEffect(() => {
    if (!selectedEnquiry) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setSelectedEnquiry(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [selectedEnquiry]);

  const handleLogout = useCallback((message) => {
    clearStoredAdminToken();
    setAdminUser(null);
    setSelectedEnquiry(null);
    setEnquiries([]);
    setPassword("");
    if (message) setLoginError(message);
  }, []);

  const loadEnquiries = useCallback(async () => {
    if (!adminUser) return;
    setLoading(true);
    setError("");
    try {
      const data = await fetchEnquiries({ status: statusFilter, search });
      setEnquiries(data.enquiries || []);
      if (data.counts) setCounts(data.counts);
      setSelectedEnquiry((prev) => {
        if (!prev) return null;
        return (data.enquiries || []).find((row) => row.id === prev.id) || prev;
      });
    } catch (err) {
      if (err?.response?.status === 401) {
        handleLogout("Your session expired. Please sign in again.");
        return;
      }
      setError(
        err?.response?.data?.error ||
          "Unable to connect to the Enquiry Server. Make sure the Server is running on port 5000."
      );
    } finally {
      setLoading(false);
    }
  }, [adminUser, statusFilter, search, handleLogout]);

  useEffect(() => {
    if (!adminUser) return;
    const timer = setTimeout(loadEnquiries, search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [adminUser, loadEnquiries, search]);

  async function handleLoginSubmit(e) {
    e.preventDefault();
    if (!username.trim() || !password) {
      setLoginError("Please enter both username and password.");
      return;
    }
    setLoggingIn(true);
    setLoginError("");
    try {
      const data = await loginAdmin(username.trim(), password);
      setAdminUser(data.user || { username: username.trim() });
      setPassword("");
      showToast(`Welcome, ${data.user?.username || username.trim()}!`);
    } catch (err) {
      setLoginError(
        err?.response?.data?.error ||
          "Unable to login. Check that the Server is running on port 5000."
      );
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleStatusChange(id, nextStatus) {
    setBusyId(id);
    try {
      await updateEnquiryStatus(id, nextStatus);
      showToast(`#VRP-${id} marked as ${nextStatus}`);
      await loadEnquiries();
    } catch (err) {
      if (err?.response?.status === 401) {
        handleLogout("Your session expired. Please sign in again.");
        return;
      }
      setError(err?.response?.data?.error || "Failed to update status.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id) {
    const confirmed = window.confirm(`Delete enquiry #VRP-${id}? This cannot be undone.`);
    if (!confirmed) return;

    setBusyId(id);
    try {
      await deleteEnquiry(id);
      if (selectedEnquiry?.id === id) setSelectedEnquiry(null);
      showToast(`Deleted #VRP-${id}`);
      await loadEnquiries();
    } catch (err) {
      if (err?.response?.status === 401) {
        handleLogout("Your session expired. Please sign in again.");
        return;
      }
      setError(err?.response?.data?.error || "Failed to delete enquiry.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleCopyDetails(item) {
    const text = buildPlainCustomerDetails(item);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const temp = document.createElement("textarea");
      temp.value = text;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand("copy");
      temp.remove();
    }
    showToast(`Copied details for #VRP-${item.id}`);
  }

  function handleExportCsv() {
    if (!enquiries.length) {
      showToast("No enquiries to export.");
      return;
    }
    const headers = [
      "Ref ID",
      "Received Date",
      "Name / Company",
      "Phone",
      "Email",
      "Product",
      "Size",
      "Micron",
      "Quantity",
      "City",
      "Notes",
      "Channel",
      "WhatsApp Target",
      "Status",
    ];
    const rows = enquiries.map((item) => [
      `#VRP-${item.id}`,
      formatDateTime(item.createdAt),
      item.name,
      item.phone,
      item.email || "",
      item.product,
      item.size || "",
      item.micron || "",
      item.quantity || "",
      item.city || "",
      item.notes || "",
      item.channel,
      item.waTarget ? formatWaTarget(item.waTarget) : "",
      item.status,
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `vr-packtech-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("CSV exported!");
  }

  // Checking existing session
  if (checkingAuth) {
    return (
      <div className="admin-shell">
        <header className="admin-header">
          <div className="container admin-header-inner">
            <Link className="brand" to="/">
              <span className="brand-logo-box">
                <img src="/assets/logo.jpeg" alt="VR Packtech Industries Logo" />
              </span>
              <span className="brand-text">
                <span className="brand-name">VR PACKTECH</span>
                <span className="brand-sub">Admin Portal</span>
              </span>
            </Link>
          </div>
        </header>
        <main className="admin-login-main">
          <div className="admin-login-card" style={{ textAlign: "center" }}>
            <p style={{ margin: 0, fontWeight: 700, color: "var(--muted)" }}>
              Checking admin session...
            </p>
          </div>
        </main>
      </div>
    );
  }

  // Login Screen
  if (!adminUser) {
    return (
      <div className="admin-shell">
        <header className="admin-header">
          <div className="container admin-header-inner">
            <Link className="brand" to="/">
              <span className="brand-logo-box">
                <img src="/assets/logo.jpeg" alt="VR Packtech Industries Logo" />
              </span>
              <span className="brand-text">
                <span className="brand-name">VR PACKTECH</span>
                <span className="brand-sub">Admin Portal</span>
              </span>
            </Link>
            <Link className="btn btn-white btn-sm" to="/">
              ← Back to Website
            </Link>
          </div>
        </header>

        <main className="admin-login-main">
          <div className="admin-login-card">
            <div className="admin-login-brand">
              <span className="brand-logo-box">
                <img src="/assets/logo.jpeg" alt="VR Packtech Logo" />
              </span>
              <div>
                <h1>Admin Login</h1>
                <p>Customer Enquiry Details Dashboard</p>
              </div>
            </div>

            <form className="admin-login-form" onSubmit={handleLoginSubmit} noValidate>
              <div className="field">
                <label htmlFor="adminUsername">
                  Username <span className="req">*</span>
                </label>
                <input
                  id="adminUsername"
                  name="username"
                  type="text"
                  autoComplete="username"
                  placeholder="Enter admin username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div className="field">
                <label htmlFor="adminPassword">
                  Password <span className="req">*</span>
                </label>
                <div className="password-input-wrap">
                  <input
                    id="adminPassword"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter admin password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              {loginError ? (
                <div className="enquiry-error show" role="alert" style={{ marginTop: 0 }}>
                  {loginError}
                </div>
              ) : null}

              <button className="btn btn-orange" type="submit" disabled={loggingIn}>
                {loggingIn ? "Signing in..." : "Sign In to Admin Panel"}
              </button>
            </form>

            <div className="admin-login-footer">
              VR Packtech Industries • GSTIN: {GSTIN}
            </div>
          </div>
        </main>

        <div className={`toast${toastMsg ? " show" : ""}`} role="status" aria-live="polite">
          {toastMsg}
        </div>
      </div>
    );
  }

  // Authenticated Admin Dashboard
  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div className="container admin-header-inner">
          <Link className="brand" to="/">
            <span className="brand-logo-box">
              <img src="/assets/logo.jpeg" alt="VR Packtech Industries Logo" />
            </span>
            <span className="brand-text">
              <span className="brand-name">VR PACKTECH</span>
              <span className="brand-sub">Admin • Customer Enquiries</span>
            </span>
          </Link>

          <div className="nav-actions" style={{ flexWrap: "wrap" }}>
            <span className="admin-user-pill">Admin: {adminUser.username}</span>
            <button className="btn btn-outline-light btn-sm" type="button" onClick={handleExportCsv}>
              Export CSV
            </button>
            <button className="btn btn-orange btn-sm" type="button" onClick={loadEnquiries}>
              Refresh
            </button>
            <button
              className="btn btn-outline-light btn-sm"
              type="button"
              onClick={() => handleLogout("")}
            >
              Logout
            </button>
            <Link className="btn btn-white btn-sm" to="/">
              ← Website
            </Link>
          </div>
        </div>
      </header>

      <main className="admin-main">
        <div className="container">
          <div className="admin-title-row">
            <div>
              <span className="eyebrow">Server Database • GSTIN: {GSTIN}</span>
              <h1>Customer Enquiry Details</h1>
              <p>
                Click any customer name or <strong>Details</strong> button to inspect full enquiry
                information, copy specs, or reply directly.
              </p>
            </div>
          </div>

          <div className="admin-stats-grid">
            <div className="admin-stat-card">
              <small>Total Enquiries</small>
              <strong>{counts.total}</strong>
            </div>
            <div className="admin-stat-card stat-new">
              <small>New</small>
              <strong>{counts.new}</strong>
            </div>
            <div className="admin-stat-card stat-contacted">
              <small>Contacted</small>
              <strong>{counts.contacted}</strong>
            </div>
            <div className="admin-stat-card stat-quoted">
              <small>Quoted</small>
              <strong>{counts.quoted}</strong>
            </div>
            <div className="admin-stat-card stat-closed">
              <small>Closed</small>
              <strong>{counts.closed}</strong>
            </div>
          </div>

          <div className="admin-toolbar">
            <input
              type="search"
              className="admin-search"
              placeholder="Search name, phone, email, product, size, or city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="admin-filter-group" role="group" aria-label="Filter by status">
              {STATUS_FILTERS.map((filter) => (
                <button
                  key={filter.key}
                  type="button"
                  className={`filter-btn${statusFilter === filter.key ? " active" : ""}`}
                  onClick={() => setStatusFilter(filter.key)}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

          {error ? <div className="admin-error-banner">{error}</div> : null}

          <div className="admin-table-wrap">
            {loading ? (
              <div className="admin-empty">Loading customer enquiries from server...</div>
            ) : enquiries.length === 0 ? (
              <div className="admin-empty">
                No customer enquiries found
                {statusFilter !== "all" || search ? " for the current filter." : " yet."}
              </div>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Ref ID</th>
                    <th>Received</th>
                    <th>Customer Details</th>
                    <th>Product &amp; Specs</th>
                    <th>City &amp; Notes</th>
                    <th>Channel</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {enquiries.map((item) => {
                    const waLink = buildWhatsappReplyLink(item);
                    return (
                      <tr key={item.id}>
                        <td className="enquiry-id-cell">#VRP-{item.id}</td>
                        <td style={{ whiteSpace: "nowrap" }}>{formatDateTime(item.createdAt)}</td>
                        <td>
                          <button
                            type="button"
                            className="customer-name-btn"
                            onClick={() => setSelectedEnquiry(item)}
                          >
                            {item.name}
                          </button>
                          <div>
                            <a href={`tel:${item.phone}`} style={{ color: "var(--orange-deep)", fontWeight: 700 }}>
                              {item.phone}
                            </a>
                          </div>
                          {item.email ? (
                            <div>
                              <a href={`mailto:${item.email}`} style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                                {item.email}
                              </a>
                            </div>
                          ) : null}
                        </td>
                        <td>
                          <strong>{item.product}</strong>
                          <div style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                            {item.size ? <div>Size: {item.size}</div> : null}
                            {item.micron ? <div>Micron: {item.micron}</div> : null}
                            {item.quantity ? <div>Qty: {item.quantity}</div> : null}
                          </div>
                        </td>
                        <td style={{ maxWidth: "240px" }}>
                          {item.city ? (
                            <div>
                              <strong>{item.city}</strong>
                            </div>
                          ) : null}
                          {item.notes ? (
                            <div style={{ fontSize: "0.8rem", color: "var(--muted)", marginTop: "0.2rem" }}>
                              {item.notes}
                            </div>
                          ) : (
                            !item.city && <span style={{ color: "var(--muted)" }}>—</span>
                          )}
                        </td>
                        <td>
                          <span className={`channel-pill ${item.channel}`}>{item.channel}</span>
                          {item.waTarget ? (
                            <div style={{ fontSize: "0.74rem", color: "var(--muted)", marginTop: "0.25rem", whiteSpace: "nowrap" }}>
                              To: {formatWaTarget(item.waTarget)}
                            </div>
                          ) : null}
                        </td>
                        <td>
                          <select
                            className={`status-select status-${item.status}`}
                            value={item.status}
                            disabled={busyId === item.id}
                            onChange={(e) => handleStatusChange(item.id, e.target.value)}
                            aria-label={`Status for enquiry ${item.id}`}
                          >
                            {STATUS_OPTIONS.map((status) => (
                              <option key={status} value={status}>
                                {status.charAt(0).toUpperCase() + status.slice(1)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <div className="admin-row-actions">
                            <button
                              className="mini-action-btn view"
                              type="button"
                              onClick={() => setSelectedEnquiry(item)}
                            >
                              Details
                            </button>
                            {waLink ? (
                              <a
                                className="mini-action-btn wa"
                                href={waLink}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                WhatsApp
                              </a>
                            ) : null}
                            <button
                              className="mini-action-btn danger"
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => handleDelete(item.id)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </main>

      {/* Customer Details Modal */}
      {selectedEnquiry ? (
        <div
          className="details-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Customer Enquiry Details"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedEnquiry(null);
          }}
        >
          <div className="details-modal">
            <div className="details-modal-head">
              <div>
                <span className="gst-pill">#VRP-{selectedEnquiry.id}</span>
                <h2>{selectedEnquiry.name}</h2>
              </div>
              <button
                type="button"
                className="details-modal-close"
                aria-label="Close customer details"
                onClick={() => setSelectedEnquiry(null)}
              >
                ×
              </button>
            </div>

            <div className="details-modal-body">
              <div className="details-grid">
                <div className="detail-item">
                  <small>Phone / WhatsApp</small>
                  <strong>
                    <a href={`tel:${selectedEnquiry.phone}`} style={{ color: "var(--orange-deep)" }}>
                      {selectedEnquiry.phone}
                    </a>
                  </strong>
                </div>

                <div className="detail-item">
                  <small>Email Address</small>
                  <strong>
                    {selectedEnquiry.email ? (
                      <a href={`mailto:${selectedEnquiry.email}`} style={{ color: "var(--orange-deep)" }}>
                        {selectedEnquiry.email}
                      </a>
                    ) : (
                      "Not provided"
                    )}
                  </strong>
                </div>

                <div className="detail-item">
                  <small>Product Selected</small>
                  <strong>{selectedEnquiry.product}</strong>
                </div>

                <div className="detail-item">
                  <small>Size (W × L)</small>
                  <strong>{selectedEnquiry.size || "Not specified"}</strong>
                </div>

                <div className="detail-item">
                  <small>Thickness / Micron</small>
                  <strong>{selectedEnquiry.micron || "Not specified"}</strong>
                </div>

                <div className="detail-item">
                  <small>Estimated Quantity</small>
                  <strong>{selectedEnquiry.quantity || "Not specified"}</strong>
                </div>

                <div className="detail-item">
                  <small>Delivery City</small>
                  <strong>{selectedEnquiry.city || "Not specified"}</strong>
                </div>

                <div className="detail-item">
                  <small>Submitted Via</small>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                    <span className={`channel-pill ${selectedEnquiry.channel}`}>
                      {selectedEnquiry.channel}
                    </span>
                    {selectedEnquiry.waTarget ? (
                      <strong style={{ fontSize: "0.84rem" }}>
                        {formatWaTarget(selectedEnquiry.waTarget)}
                      </strong>
                    ) : null}
                  </div>
                </div>

                <div className="detail-item">
                  <small>Received On</small>
                  <strong>{formatDateTime(selectedEnquiry.createdAt)}</strong>
                </div>

                <div className="detail-item">
                  <small>Current Status</small>
                  <select
                    className={`status-select status-${selectedEnquiry.status}`}
                    value={selectedEnquiry.status}
                    disabled={busyId === selectedEnquiry.id}
                    onChange={(e) => handleStatusChange(selectedEnquiry.id, e.target.value)}
                  >
                    {STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {status.charAt(0).toUpperCase() + status.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="detail-item full">
                  <small>Additional Requirement / Notes</small>
                  <p>{selectedEnquiry.notes || "No additional notes provided."}</p>
                </div>
              </div>

              <div className="details-modal-actions">
                <a className="btn btn-dark btn-sm" href={`tel:${selectedEnquiry.phone}`}>
                  Call Customer
                </a>
                {buildWhatsappReplyLink(selectedEnquiry) ? (
                  <a
                    className="btn btn-whatsapp btn-sm"
                    href={buildWhatsappReplyLink(selectedEnquiry)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Reply on WhatsApp
                  </a>
                ) : null}
                {selectedEnquiry.email ? (
                  <a
                    className="btn btn-outline-dark btn-sm"
                    href={`mailto:${selectedEnquiry.email}?subject=${encodeURIComponent(
                      `Quote for ${selectedEnquiry.product} — Ref #VRP-${selectedEnquiry.id}`
                    )}`}
                  >
                    Email Customer
                  </a>
                ) : null}
                <button
                  className="btn btn-orange btn-sm"
                  type="button"
                  onClick={() => handleCopyDetails(selectedEnquiry)}
                >
                  Copy Details
                </button>
                <button
                  className="btn btn-outline-dark btn-sm"
                  type="button"
                  style={{ marginLeft: "auto", color: "#9f1239", borderColor: "#fecdd3" }}
                  disabled={busyId === selectedEnquiry.id}
                  onClick={() => handleDelete(selectedEnquiry.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <div className={`toast${toastMsg ? " show" : ""}`} role="status" aria-live="polite">
        {toastMsg}
      </div>
    </div>
  );
}
