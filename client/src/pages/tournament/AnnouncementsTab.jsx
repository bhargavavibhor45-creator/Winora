import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { Button, Card, Input, Empty, Spinner, ErrorText } from "../../components/ui.jsx";

export default function AnnouncementsTab({ tournament, canManage }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ title: "", body: "", notifyEmail: "" });
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  async function load() {
    const data = await api.get(`/announcements/tournament/${tournament._id}`);
    setItems(data.announcements);
    setLoading(false);
  }

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [tournament._id]);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const data = await api.post("/announcements", { ...form, tournament: tournament._id });
      setForm({ title: "", body: "", notifyEmail: "" });
      if (form.notifyEmail) {
        setNotice(
          data.email?.sent
            ? "Announcement posted and email sent."
            : "Announcement posted. Email is not configured on the server, so no email was sent."
        );
      }
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      {canManage && (
        <Card title="Post announcement">
          <form onSubmit={submit} className="space-y-3">
            <Input label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            <Input label="Message" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            <Input label="Notify email (optional)" type="email" value={form.notifyEmail} onChange={(e) => setForm({ ...form, notifyEmail: e.target.value })} />
            <ErrorText>{error}</ErrorText>
            {notice && <p className="rounded-lg bg-indigo-50 px-3 py-2 text-sm text-indigo-700">{notice}</p>}
            <Button type="submit">Post</Button>
          </form>
        </Card>
      )}

      {items.length === 0 ? (
        <Empty>No announcements yet.</Empty>
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <Card key={a._id}>
              <h3 className="font-semibold text-slate-800">{a.title}</h3>
              {a.body && <p className="mt-1 text-sm text-slate-600">{a.body}</p>}
              <p className="mt-2 text-xs text-slate-400">
                {new Date(a.createdAt).toLocaleString()}
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
