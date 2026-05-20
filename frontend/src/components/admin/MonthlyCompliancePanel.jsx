import React, { useEffect, useMemo, useState } from "react";
import { API_BASE_URL } from "../../utils/constants";

function getAuthHeaders() {
  const stored = localStorage.getItem("auth");
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (parsed?.token) {
        return {
          Authorization: `Bearer ${parsed.token}`,
          "Content-Type": "application/json",
        };
      }
    } catch (_) {
      // no-op
    }
  }
  return { "Content-Type": "application/json" };
}

function getCurrentMonth() {
  return new Date().toISOString().slice(0, 7);
}

export default function MonthlyCompliancePanel() {
  const [month, setMonth] = useState(getCurrentMonth());
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [reminderTextByUser, setReminderTextByUser] = useState({});

  const loadCompliance = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/monthly-reviews/compliance?month=${month}`, {
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      setRows(json.success ? json.data || [] : []);
    } catch (error) {
      console.error("Error loading compliance:", error);
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCompliance();
  }, [month]);

  const pendingUsers = useMemo(() => rows.filter((r) => r.pendingCount > 0), [rows]);

  const sendReminder = async (row) => {
    try {
      const custom = reminderTextByUser[row.userId];
      const message = custom && custom.trim()
        ? custom
        : `Hi ${row.name}, please complete your monthly stock update for ${month}. ${row.pendingCount} item(s) are still pending.`;

      const res = await fetch(`${API_BASE_URL}/monthly-reviews/send-reminder`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          userId: row.userId,
          month,
          message,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        alert(json.error || "Failed to send reminder");
        return;
      }

      const targetEmail = json.email?.to || json.recipientEmail || row.email || "this user";
      if (json.email?.sent) {
        alert(`Reminder sent to ${row.username} (notification + email to ${targetEmail}).`);
      } else {
        alert(`Reminder sent to ${row.username} as in-app notification. Email not sent to ${targetEmail}: ${json.email?.reason || "not configured"}. Please ensure user email and SMTP settings are configured.`);
      }
    } catch (error) {
      console.error("Error sending reminder:", error);
      alert("Failed to send reminder");
    }
  };

  return (
    <section className="compliance-panel">
      <div className="admin-command-bar">
        <div>
          <h3><i className="fas fa-user-clock" /> Monthly Stock Compliance Monitor</h3>
          <p>Track who updated stock status this month and remind pending users immediately.</p>
        </div>
        <div className="month-picker-wrap">
          <label htmlFor="complianceMonth">Month</label>
          <input
            id="complianceMonth"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </div>
      </div>

      <div className="review-summary-grid">
        <div className="review-summary-card"><span className="title">Total Users</span><strong>{rows.length}</strong></div>
        <div className="review-summary-card"><span className="title">Pending Users</span><strong>{pendingUsers.length}</strong></div>
        <div className="review-summary-card"><span className="title">Completed Users</span><strong>{rows.length - pendingUsers.length}</strong></div>
      </div>

      {loading ? (
        <div className="loading-container"><p>Loading compliance report...</p></div>
      ) : (
        <div className="review-list">
          {rows.map((row) => (
            <article className="review-card" key={row.userId}>
              <div className="review-card-head">
                <h4>{row.name}</h4>
                <span className={`review-badge ${row.pendingCount > 0 ? "pending" : "approved"}`}>
                  {row.pendingCount > 0 ? "Pending" : "Completed"}
                </span>
              </div>

              <p><strong>Username:</strong> {row.username}</p>
              <p><strong>Email:</strong> {row.email || "N/A"}</p>
              <p><strong>Assigned Items:</strong> {row.assignedItems}</p>
              <p><strong>Reviewed:</strong> {row.reviewedCount}</p>
              <p><strong>Pending:</strong> {row.pendingCount}</p>
              <p><strong>Needs Repair:</strong> {row.needsRepairCount} | <strong>Dead:</strong> {row.deadCount}</p>
              {row.needsRepairItems && row.needsRepairItems.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  <strong>Needs Repair Items:</strong>
                  <ul style={{ margin: '6px 0 0 14px' }}>
                    {row.needsRepairItems.map((it) => (
                      <li key={it.itemId} style={{ fontSize: '0.9em' }}>
                        {it.product?.ProductName || it.product?.uid || it.itemId} — {it.product?.Building || 'NA'}/{it.product?.Room || 'NA'}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {row.deadItems && row.deadItems.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  <strong>Dead Items:</strong>
                  <ul style={{ margin: '6px 0 0 14px', color: '#b91c1c' }}>
                    {row.deadItems.map((it) => (
                      <li key={it.itemId} style={{ fontSize: '0.9em' }}>
                        {it.product?.ProductName || it.product?.uid || it.itemId} — {it.product?.Building || 'NA'}/{it.product?.Room || 'NA'}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p><strong>Completion:</strong> {row.completionPercent}%</p>

              {row.pendingCount > 0 && (
                <>
                  <textarea
                    className="review-remarks"
                    rows={3}
                    placeholder="Optional custom reminder message"
                    value={reminderTextByUser[row.userId] || ""}
                    onChange={(e) => setReminderTextByUser((prev) => ({ ...prev, [row.userId]: e.target.value }))}
                  />
                  <div className="review-actions">
                    <button className="btn-approve" onClick={() => sendReminder(row)}>
                      <i className="fas fa-bell" /> Send Reminder
                    </button>
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
