import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { Card, Empty, Spinner, Button, Badge } from "../components/ui.jsx";

const TYPE_LABEL = {
  "match.goal": "Goal",
  "match.result": "Result",
  announcement: "Announcement",
};

export default function Notifications() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    const data = await api.get("/notifications");
    setItems(data.notifications);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function markRead(id) {
    await api.put(`/notifications/${id}/read`);
    await load();
  }

  async function markAll() {
    await api.put("/notifications/read-all");
    await load();
  }

  if (loading) return <Spinner />;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-800">Notifications</h1>
        {items.some((n) => !n.read) && (
          <Button variant="secondary" onClick={markAll}>
            Mark all read
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <Empty>No notifications yet. Follow a tournament to get updates.</Empty>
      ) : (
        <div className="space-y-2">
          {items.map((n) => (
            <Card key={n._id} className={n.read ? "opacity-60" : ""}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge color="indigo">{TYPE_LABEL[n.type] || n.type}</Badge>
                    {!n.read && <span className="h-2 w-2 rounded-full bg-indigo-500" />}
                  </div>
                  <div className="mt-1 text-sm font-medium text-slate-800">{n.title}</div>
                  {n.body && <div className="text-sm text-slate-600">{n.body}</div>}
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                    <time>{new Date(n.createdAt).toLocaleString()}</time>
                    {n.tournament && (
                      <Link
                        to={`/tournaments/${n.tournament._id || n.tournament}`}
                        className="text-indigo-600 hover:underline"
                      >
                        {n.tournament.name || "View tournament"}
                      </Link>
                    )}
                  </div>
                </div>
                {!n.read && (
                  <button
                    onClick={() => markRead(n._id)}
                    className="shrink-0 text-xs text-indigo-600 hover:underline"
                  >
                    Mark read
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
