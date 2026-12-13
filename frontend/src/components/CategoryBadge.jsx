// Full class names (not built dynamically) so Tailwind can see them.
const STYLES = {
  concert: "bg-violet-500/15 text-violet-300",
  conference: "bg-sky-500/15 text-sky-300",
  sports: "bg-emerald-500/15 text-emerald-300",
  theatre: "bg-rose-500/15 text-rose-300",
};

export default function CategoryBadge({ category }) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STYLES[category] ?? "bg-slate-500/15 text-slate-300"}`}
    >
      {category}
    </span>
  );
}
