'use client';
export default function Error({ reset }) {
  return (
    <div className="panel" role="alert">
      <h2>Something went wrong</h2>
      <p className="sub">The page could not be loaded. If it persists, check that the database is reachable.</p>
      <button className="btn" onClick={reset}>Try again</button>
    </div>
  );
}
