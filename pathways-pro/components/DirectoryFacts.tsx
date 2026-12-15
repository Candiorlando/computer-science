export function DirectoryFacts({ rows }: { rows: [string, string | undefined][] }) {
  const visible = rows.filter(([, value]) => value);
  if (!visible.length) return null;
  return (
    <dl className="mt-3 text-sm text-ink/70 grid sm:grid-cols-2 gap-x-4 gap-y-1">
      {visible.map(([label, value]) => (
        <div key={label}><span className="text-ink/50">{label}:</span> {value}</div>
      ))}
    </dl>
  );
}
