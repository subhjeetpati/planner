/** Stands in for a screen until its stage is built. */
export function Later({ title, stage }: { title: string; stage: number }) {
  return (
    <div className="page">
      <h1>{title}</h1>
      <p className="muted">This screen comes in stage {stage}.</p>
    </div>
  );
}
