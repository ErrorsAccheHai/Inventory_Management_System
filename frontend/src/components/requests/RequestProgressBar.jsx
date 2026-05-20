import React from 'react';

export default function RequestProgressBar({ progress = 0, status = 'pending' }) {
  const normalizedStatus = String(status || 'pending').toLowerCase();
  let computedProgress = Number(progress);

  if (normalizedStatus === 'pending' || normalizedStatus === 'rejected') {
    computedProgress = 0;
  } else if (normalizedStatus === 'resolved') {
    computedProgress = 100;
  } else if (normalizedStatus === 'in_progress') {
    computedProgress = Math.max(20, Math.min(90, Number(progress) || 20));
  }

  const safeProgress = Math.max(0, Math.min(100, Math.round(computedProgress)));

  return (
    <div className="request-progress">
      <div className="request-progress-top">
        <span>Progress</span>
        <strong>{safeProgress}%</strong>
      </div>
      <div className="request-progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={safeProgress}>
        <div className={`request-progress-fill ${normalizedStatus}`} style={{ width: `${safeProgress}%` }} />
      </div>
    </div>
  );
}
