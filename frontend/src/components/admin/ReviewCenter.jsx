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

export default function ReviewCenter() {
  const [issues, setIssues] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("requests");
  const [remarksById, setRemarksById] = useState({});

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");
      const headers = getAuthHeaders();
      const [issuesRes, requestsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/issues`, { headers }),
        fetch(`${API_BASE_URL}/requests`, { headers }),
      ]);

      if (!issuesRes.ok || !requestsRes.ok) {
        throw new Error("Unable to load review queue. Please login again with main-admin/department-admin access.");
      }

      const [issuesJson, requestsJson] = await Promise.all([
        issuesRes.json(),
        requestsRes.json(),
      ]);

      setIssues(issuesJson.success ? issuesJson.data || [] : []);
      setRequests(requestsJson.success ? requestsJson.data || [] : []);
    } catch (error) {
      console.error("Error loading review center data:", error);
      setError(error.message || "Failed to load review queue");
      setIssues([]);
      setRequests([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const pendingIssues = useMemo(
    () => issues.filter((i) => (i.reviewDecision || "pending") === "pending"),
    [issues]
  );

  const pendingRequests = useMemo(
    () => requests.filter((r) => (r.reviewDecision || "pending") === "pending"),
    [requests]
  );

  const reviewedIssues = useMemo(
    () => issues.filter((i) => (i.reviewDecision || "pending") !== "pending"),
    [issues]
  );

  const reviewedRequests = useMemo(
    () => requests.filter((r) => (r.reviewDecision || "pending") !== "pending"),
    [requests]
  );

  const handleReview = async (kind, id, decision) => {
    try {
      const remarks = remarksById[id] || "";
      const headers = getAuthHeaders();
      const endpoint = kind === "issue" ? "issues" : "requests";

      const res = await fetch(`${API_BASE_URL}/${endpoint}/${id}/review`, {
        method: "PUT",
        headers,
        body: JSON.stringify({ decision, remarks }),
      });

      const json = await res.json();
      if (!json.success) {
        alert(json.error || "Failed to review item");
        return;
      }

      await loadData();
      setRemarksById((prev) => ({ ...prev, [id]: "" }));
    } catch (error) {
      console.error("Review action failed:", error);
      alert("Failed to update review status");
    }
  };

  const renderDecision = (decision) => {
    const value = decision || "pending";
    return (
      <span className={`review-badge ${value}`}>
        {value === "discontinued" ? "Discontinued" : value.charAt(0).toUpperCase() + value.slice(1)}
      </span>
    );
  };

  return (
    <section className="review-center">
      <div className="admin-command-bar">
        <div>
          <h3><i className="fas fa-user-shield" /> Admin Review Console</h3>
          <p>Review new user issues and item requests. Approve or discontinue with remarks.</p>
        </div>
        <button className="btn-primary" onClick={loadData}>
          <i className="fas fa-rotate-right" /> Refresh Queue
        </button>
      </div>

      <div className="review-summary-grid">
        <div className="review-summary-card">
          <span className="title">Pending Requests</span>
          <strong>{pendingRequests.length}</strong>
        </div>
        <div className="review-summary-card">
          <span className="title">Pending Issues</span>
          <strong>{pendingIssues.length}</strong>
        </div>
        <div className="review-summary-card">
          <span className="title">Reviewed Requests</span>
          <strong>{reviewedRequests.length}</strong>
        </div>
        <div className="review-summary-card">
          <span className="title">Reviewed Issues</span>
          <strong>{reviewedIssues.length}</strong>
        </div>
      </div>

      <div className="review-tabs">
        <button className={tab === "requests" ? "active" : ""} onClick={() => setTab("requests")}>
          <i className="fas fa-clipboard-check" /> Item Requests
        </button>
        <button className={tab === "issues" ? "active" : ""} onClick={() => setTab("issues")}>
          <i className="fas fa-triangle-exclamation" /> Issue Reports
        </button>
      </div>

      {error && <p className="empty-state">{error}</p>}

      {loading ? (
        <div className="loading-container"><p>Loading review queue...</p></div>
      ) : tab === "requests" ? (
        <div className="review-list">
          {requests.length === 0 && <p className="empty-state">No requests found.</p>}
          {requests.map((r) => (
            <article className="review-card" key={r.id || r._id}>
              <div className="review-card-head">
                <h4>{r.itemName}</h4>
                {renderDecision(r.reviewDecision)}
              </div>
              <p>
                <strong>Raised By:</strong>{' '}
                {r.generatedByName ? (
                  <>{r.generatedByName} <small>({r.generatedByUsername || r.username})</small></>
                ) : (
                  r.generatedByUsername || r.username || 'unknown'
                )}
                {r.generatedByEmail && (
                  <span> — <small>{r.generatedByEmail}</small></span>
                )}
              </p>
              <p><strong>Category:</strong> {r.category || "N/A"}</p>
              <p><strong>Assigned To:</strong> {r.assignedToUsername || "N/A"}</p>
              <p><strong>Justification:</strong> {r.justification || "N/A"}</p>
              <p><strong>Submitted:</strong> {r.created_at ? new Date(r.created_at).toLocaleString() : "N/A"}</p>
              {(r.reviewRemarks || r.reviewNotes) && (
                <p><strong>Admin Remarks:</strong> {r.reviewRemarks || r.reviewNotes}</p>
              )}

              {(r.reviewDecision || "pending") === "pending" && (
                <>
                  <textarea
                    className="review-remarks"
                    placeholder="Add remarks for user (optional but recommended)"
                    value={remarksById[r._id] || ""}
                    onChange={(e) => setRemarksById((prev) => ({ ...prev, [r._id]: e.target.value }))}
                  />
                  <div className="review-actions">
                    <button className="btn-approve" onClick={() => handleReview("request", r._id, "approved")}>Approve</button>
                    <button className="btn-discontinue" onClick={() => handleReview("request", r._id, "discontinued")}>Discontinue</button>
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="review-list">
          {issues.length === 0 && <p className="empty-state">No issues found.</p>}
          {issues.map((i) => (
            <article className="review-card" key={i.id || i._id}>
              <div className="review-card-head">
                <h4>{i.title}</h4>
                {renderDecision(i.reviewDecision)}
              </div>
              <p>
                <strong>Raised By:</strong>{' '}
                {i.generatedByName ? (
                  <>{i.generatedByName} <small>({i.generatedByUsername || i.username})</small></>
                ) : (
                  i.generatedByUsername || i.username || 'unknown'
                )}
                {i.generatedByEmail && (
                  <span> — <small>{i.generatedByEmail}</small></span>
                )}
              </p>
              <p><strong>Description:</strong> {i.description || "N/A"}</p>
              <p><strong>Category:</strong> {i.category || "N/A"}</p>
              <p><strong>Assigned To:</strong> {i.assignedToUsername || "N/A"}</p>
              <p><strong>Reported:</strong> {i.created_at ? new Date(i.created_at).toLocaleString() : "N/A"}</p>
              {i.reviewRemarks && <p><strong>Admin Remarks:</strong> {i.reviewRemarks}</p>}

              {(i.reviewDecision || "pending") === "pending" && (
                <>
                  <textarea
                    className="review-remarks"
                    placeholder="Add remarks for user (optional but recommended)"
                    value={remarksById[i._id] || ""}
                    onChange={(e) => setRemarksById((prev) => ({ ...prev, [i._id]: e.target.value }))}
                  />
                  <div className="review-actions">
                    <button className="btn-approve" onClick={() => handleReview("issue", i._id, "approved")}>Approve</button>
                    <button className="btn-discontinue" onClick={() => handleReview("issue", i._id, "discontinued")}>Discontinue</button>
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
