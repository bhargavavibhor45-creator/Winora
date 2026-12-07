import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Card, Badge, Spinner, Empty, Button, ErrorText } from "../components/ui.jsx";

function formatAction(action) {
  return action.replace(/[._]/g, " ");
}

export default function AuditLog() {
  const [entries, setEntries] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const limit = 50;

  async function load(p = page) {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get(`/audit?page=${p}&limit=${limit}`);
      setEntries(data.entries);
      setTotal(data.total);
      setPage(data.page);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pages = Math.max(Math.ceil(total / limit), 1);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-800">Audit log</h1>
      <ErrorText>{error}</ErrorText>

      <Card title={`Activity (${total})`}>
        {loading ? (
          <Spinner />
        ) : entries.length === 0 ? (
          <Empty>No activity recorded yet.</Empty>
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {entries.map((e) => (
                <li key={e._id} className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge color="indigo">{formatAction(e.action)}</Badge>
                      {e.resourceType && (
                        <span className="text-xs text-slate-400">{e.resourceType}</span>
                      )}
                    </div>
                    <div className="mt-1 text-sm text-slate-700">
                      {e.actor?.name || e.actorName || "Unknown"}
                      {e.actor?.email && (
                        <span className="text-xs text-slate-400"> ({e.actor.email})</span>
                      )}
                    </div>
                    {e.meta && Object.keys(e.meta).length > 0 && (
                      <pre className="mt-1 overflow-x-auto rounded bg-slate-50 px-2 py-1 text-xs text-slate-500">
                        {JSON.stringify(e.meta)}
                      </pre>
                    )}
                  </div>
                  <time className="shrink-0 text-xs text-slate-400">
                    {new Date(e.createdAt).toLocaleString()}
                  </time>
                </li>
              ))}
            </ul>

            {pages > 1 && (
              <div className="mt-4 flex items-center justify-between">
                <Button
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => load(page - 1)}
                >
                  Previous
                </Button>
                <span className="text-sm text-slate-500">
                  Page {page} of {pages}
                </span>
                <Button
                  variant="secondary"
                  disabled={page >= pages}
                  onClick={() => load(page + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
