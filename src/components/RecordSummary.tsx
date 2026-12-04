interface RecordSummaryProps {
  total: number;
  active: number;
  noun: string;
}

export default function RecordSummary({ total, active, noun }: RecordSummaryProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 whitespace-nowrap text-xs text-slate-500">
      <span>Total: <strong className="text-slate-800">{total}</strong> {noun}</span>
      <span className="text-slate-300">|</span>
      <span>Aktif: <strong className="text-emerald-600">{active}</strong></span>
      <span className="text-slate-300">|</span>
      <span>Nonaktif: <strong className="text-rose-600">{total - active}</strong></span>
    </div>
  );
}
