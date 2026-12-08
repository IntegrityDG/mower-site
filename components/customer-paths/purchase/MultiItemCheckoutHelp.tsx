/** Keep the nearest Continue available without making any add-on selection mandatory. */
export default function MultiItemCheckoutHelp({ onContinue, canContinue }: {
  onContinue?: () => void;
  canContinue?: boolean;
}) {
  return <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
    <p className="text-sm font-bold text-emerald-950">Select all you want, then click Continue.</p>
    {onContinue && <button type="button" onClick={onContinue} disabled={!canContinue}
      className="min-h-11 rounded-lg bg-emerald-700 px-4 py-2 font-bold text-white disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600">
      Continue
    </button>}
  </div>;
}
