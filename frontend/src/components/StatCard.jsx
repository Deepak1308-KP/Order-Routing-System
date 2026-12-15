import "./StatCard.css";

export default function StatCard({
  label,
  value,
  subtitle,
  icon: Icon,
  accent = "navy",
  loading = false,
}) {
  return (
    <div className="stat-card">
      <div className="stat-card-header">
        <span className="stat-card-label">{label}</span>
        <div className={`stat-card-icon stat-card-icon-${accent}`}>
          {Icon && <Icon size={18} />}
        </div>
      </div>
      <div className="stat-card-body">
        {loading ? (
          <div className="stat-skeleton" />
        ) : (
          <div className="stat-card-value">{value}</div>
        )}
        {subtitle && <div className="stat-card-subtitle">{subtitle}</div>}
      </div>
    </div>
  );
}
