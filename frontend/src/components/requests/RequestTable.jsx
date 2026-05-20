import React from 'react';
import RequestProgressBar from './RequestProgressBar';
import StatusBadge from './StatusBadge';
import CommentSection from './CommentSection';

export default function RequestTable({
  requests,
  showActions = false,
  showComments = true,
  onStartWork,
  onResolve,
  onReject,
  onProgressUpdate,
  onAddComment,
  allowProgressEdit = false,
  compact = false,
}) {
  if (!requests?.length) {
    return <div className="request-empty-panel">No requests found.</div>;
  }

  return (
    <div className={`request-grid ${compact ? 'compact' : ''}`}>
      {requests.map((request) => {
        const assignedName = request?.assignedTo?.AdminName || request?.assignedTo?.UserName || request?.assignedToUsername || 'N/A';
        const createdByName = request?.createdBy?.AdminName || request?.createdBy?.UserName || 'N/A';

        return (
          <div key={request.id || request._id} className="request-card">
            <div className="request-card-header">
              <div>
                <h3>{request.title}</h3>
                <p className="request-meta-line">Category: <strong>{request.category}</strong> • Priority: <strong>{request.priority}</strong></p>
              </div>
              <StatusBadge status={request.status} />
            </div>

            <p className="request-description">{request.description}</p>

            <div className="request-metadata">
              <span><strong>Created By:</strong> {createdByName}</span>
              <span><strong>Assigned To:</strong> {assignedName}</span>
              <span><strong>Updated:</strong> {request.updatedAt ? new Date(request.updatedAt).toLocaleString() : 'N/A'}</span>
            </div>

            <RequestProgressBar progress={request.progress} status={request.status} />

            {showActions && (
              <div className="request-actions-row">
                <button type="button" className="btn-secondary" onClick={() => onStartWork(request.id || request._id)}>
                  Start Work
                </button>
                <button type="button" className="btn-primary" onClick={() => onResolve(request.id || request._id)}>
                  Resolve
                </button>
                <button type="button" className="btn-discontinue" onClick={() => onReject(request.id || request._id)}>
                  Reject
                </button>
              </div>
            )}

            {allowProgressEdit && request.status === 'in_progress' && (
              <form
                className="request-progress-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const value = Number(event.currentTarget.progress.value);
                  onProgressUpdate(request.id || request._id, value);
                }}
              >
                <label htmlFor={`progress-${request.id || request._id}`}>Update Progress (20-90)</label>
                <div>
                  <input
                    id={`progress-${request.id || request._id}`}
                    name="progress"
                    type="number"
                    min={20}
                    max={90}
                    defaultValue={Math.max(20, Math.min(90, Number(request.progress || 20)))}
                  />
                  <button type="submit" className="btn-primary">Update</button>
                </div>
              </form>
            )}

            {showComments && onAddComment && (
              <CommentSection request={request} onAddComment={onAddComment} />
            )}
          </div>
        );
      })}
    </div>
  );
}
