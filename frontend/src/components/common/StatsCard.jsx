import React from "react";

/**
 * StatsCard — matches the reference design:
 * dark green gradient background, watermark icon top-right,
 * label + large number + subtitle
 */
export default function StatsCard({ title, value, icon, subtitle, accent }) {
  // accent lets individual cards have a slightly different shade
  const bg = accent
    ? `linear-gradient(135deg, ${accent} 0%, #1a6b63 100%)`
    : "linear-gradient(135deg, #2a9d8f 0%, #1a6b63 100%)";

  return (
    <div className="ims-stat-card" style={{ background: bg }}>
      {/* Watermark icon */}
      {icon && (
        <div className="ims-stat-card__watermark">
          <i className={`fas ${icon}`} />
        </div>
      )}
      <div className="ims-stat-card__body">
        <p className="ims-stat-card__label">{title}</p>
        <h2 className="ims-stat-card__value">
          {value != null ? value.toLocaleString() : "—"}
          {subtitle?.includes("+") ? "" : ""}
        </h2>
        {subtitle && <p className="ims-stat-card__sub">{subtitle}</p>}
      </div>
    </div>
  );
}
