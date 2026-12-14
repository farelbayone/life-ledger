export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuat halaman">
      <div className="skeleton" style={{ height: 44, width: 280 }} />
      <div className="stat-grid">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 128 }} />)}</div>
      <div className="skeleton" style={{ height: 240 }} />
    </div>
  );
}
