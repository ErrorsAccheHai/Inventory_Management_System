import React, { useMemo, useState } from 'react';

export default function CommentSection({ request, onAddComment, disabled = false }) {
  const [commentInput, setCommentInput] = useState('');
  const comments = useMemo(() => request?.comments || [], [request]);

  const submitComment = async (event) => {
    event.preventDefault();
    if (!commentInput.trim() || disabled) return;
    await onAddComment(request.id || request._id, commentInput.trim());
    setCommentInput('');
  };

  return (
    <div className="request-comment-section">
      <h4>Comments</h4>

      <div className="request-comment-list">
        {comments.length > 0 ? (
          comments.map((comment, index) => (
            <div key={`${request.id || request._id}-comment-${index}`} className="request-comment-item">
              <div className="request-comment-meta">
                <strong>{comment?.userId?.AdminName || comment?.userId?.UserName || 'User'}</strong>
                <span>{comment?.timestamp ? new Date(comment.timestamp).toLocaleString() : 'Just now'}</span>
              </div>
              <p>{comment?.message}</p>
            </div>
          ))
        ) : (
          <p className="request-empty-note">No comments yet.</p>
        )}
      </div>

      <form onSubmit={submitComment} className="request-comment-form">
        <textarea
          placeholder="Add a comment..."
          value={commentInput}
          onChange={(event) => setCommentInput(event.target.value)}
          rows={2}
          disabled={disabled}
        />
        <button type="submit" className="btn-primary" disabled={disabled || !commentInput.trim()}>
          Add Comment
        </button>
      </form>
    </div>
  );
}
