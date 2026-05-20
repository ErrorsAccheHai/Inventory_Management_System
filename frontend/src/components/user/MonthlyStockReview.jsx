import React, { useEffect, useMemo, useState } from "react";
import { API_BASE_URL } from "../../utils/constants";

function getAuthHeaders() {
  const authData = localStorage.getItem("auth");
  if (authData) {
    try {
      const parsed = JSON.parse(authData);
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

export default function MonthlyStockReview({ products = [] }) {
  const [month, setMonth] = useState(getCurrentMonth());
  const [reviewMap, setReviewMap] = useState({});
  const [remarksMap, setRemarksMap] = useState({});
  const [loading, setLoading] = useState(false);
  const [submittingAll, setSubmittingAll] = useState(false);
  const [message, setMessage] = useState("");

  const loadReviews = async (selectedMonth) => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/monthly-reviews/mine?month=${selectedMonth}`, {
        headers: getAuthHeaders(),
      });
      const json = await res.json();

      if (!json.success) {
        setReviewMap({});
        setRemarksMap({});
        return;
      }

      const nextReviewMap = {};
      const nextRemarksMap = {};
      (json.data || []).forEach((r) => {
        const id = String(r.itemId);
        nextReviewMap[id] = r.status;
        nextRemarksMap[id] = r.remarks || "";
      });

      setReviewMap(nextReviewMap);
      setRemarksMap(nextRemarksMap);
    } catch (error) {
      console.error("Error loading monthly reviews:", error);
      setReviewMap({});
      setRemarksMap({});
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReviews(month);
  }, [month]);

  const reviewedCount = useMemo(
    () => Object.keys(reviewMap).length,
    [reviewMap]
  );

  const deadCount = useMemo(
    () => Object.values(reviewMap).filter((s) => s === "dead").length,
    [reviewMap]
  );

  const needsRepairCount = useMemo(
    () => Object.values(reviewMap).filter((s) => s === "needs_repair").length,
    [reviewMap]
  );

  const submitAllReviews = async () => {
    const reviews = products
      .map((item) => {
        const itemId = String(item.ID || item._id);
        const status = reviewMap[itemId];
        if (!status) return null;
        return {
          itemId,
          status,
          remarks: remarksMap[itemId] || "",
        };
      })
      .filter(Boolean);

    if (!reviews.length) {
      setMessage("Please select status for at least one item before final submit.");
      return;
    }

    try {
      setSubmittingAll(true);
      const res = await fetch(`${API_BASE_URL}/monthly-reviews/bulk-upsert`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          month,
          reviews,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setMessage(json.error || "Failed to submit monthly review");
        return;
      }
      setMessage(`Submitted monthly review for ${json.summary?.totalSubmitted || reviews.length} items successfully.`);
      await loadReviews(month);
    } catch (error) {
      console.error("Error submitting monthly review:", error);
      setMessage("Failed to submit monthly review");
    } finally {
      setSubmittingAll(false);
    }
  };

  const markAllWorking = () => {
    if (!products.length) return;

    const nextReviewMap = { ...reviewMap };
    products.forEach((item) => {
      const itemId = String(item.ID || item._id);
      nextReviewMap[itemId] = "working";
    });

    setReviewMap(nextReviewMap);
    setMessage(
      "All listed items were marked as Working. You can now adjust only exception items (Needs Repair/Dead)."
    );
  };

  return (
    <div className="monthly-review-section">
      <div className="monthly-review-header">
        <div>
          <h2><i className="fas fa-calendar-check" /> Monthly Stock Review</h2>
          <p>Review each assigned item monthly: Working, Needs Repair, or Dead.</p>
        </div>
        <div className="month-picker-wrap">
          <label htmlFor="reviewMonth">Review Month</label>
          <input
            id="reviewMonth"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </div>
      </div>

      <div className="monthly-review-actions">
        <button type="button" className="btn-mark-all-working" onClick={markAllWorking}>
          <i className="fas fa-check-double" /> Mark All as Working
        </button>
        <span className="monthly-review-hint">
          Tip: Fill all item statuses here, then submit once from the final button below.
        </span>
      </div>

      {message && <div className="alert alert-success">{message}</div>}

      <div className="review-kpis">
        <div className="kpi"><span>Total Items</span><strong>{products.length}</strong></div>
        <div className="kpi"><span>Reviewed</span><strong>{reviewedCount}</strong></div>
        <div className="kpi"><span>Needs Repair</span><strong>{needsRepairCount}</strong></div>
        <div className="kpi"><span>Dead Items</span><strong>{deadCount}</strong></div>
      </div>

      {loading ? (
        <div className="loading">Loading monthly reviews...</div>
      ) : products.length === 0 ? (
        <div className="no-items"><p>No items found in your assigned rooms.</p></div>
      ) : (
        <div className="monthly-review-grid">
          {products.map((item) => {
            const itemId = String(item.ID || item._id);
            return (
              <article className="monthly-review-card" key={itemId}>
                <h3>{item.ItemName || item.ProductName || "Unnamed Item"}</h3>
                <p><strong>Room:</strong> {item.Room || "N/A"}</p>
                <p><strong>Model:</strong> {item.Model || item.ModelNumber || "N/A"}</p>
                <p><strong>Brand:</strong> {item.Brand || item.BrandName || "N/A"}</p>

                <div className="review-status-row">
                  <label>Status</label>
                  <select
                    value={reviewMap[itemId] || ""}
                    onChange={(e) => setReviewMap((prev) => ({ ...prev, [itemId]: e.target.value }))}
                  >
                    <option value="">Select status</option>
                    <option value="working">Working</option>
                    <option value="needs_repair">Needs Repair</option>
                    <option value="dead">Dead</option>
                  </select>
                </div>

                <div className="review-status-row">
                  <label>Remarks</label>
                  <textarea
                    rows={3}
                    value={remarksMap[itemId] || ""}
                    placeholder="Monthly condition notes..."
                    onChange={(e) => setRemarksMap((prev) => ({ ...prev, [itemId]: e.target.value }))}
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="monthly-final-submit">
        <button className="btn-submit" onClick={submitAllReviews} disabled={submittingAll}>
          {submittingAll ? "Submitting All Reviews..." : "Submit Monthly Review (All Items)"}
        </button>
      </div>
    </div>
  );
}
