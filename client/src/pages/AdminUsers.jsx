import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../api.js";
import {
  Card,
  Button,
  Select,
  Badge,
  Spinner,
  Empty,
  ErrorText,
} from "../components/ui.jsx";

const ROLES = ["admin", "organizer", "viewer"];

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  async function load() {
    setError(null);
    try {
      const [u, r] = await Promise.all([
        api.get("/auth/users"),
        api.get("/auth/organizer-requests"),
      ]);
      setUsers(u.users);
      setRequests(r.users);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function changeRole(userId, role) {
    setError(null);
    try {
      await api.put(`/auth/users/${userId}/role`, { role });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function decideRequest(userId, decision) {
    setError(null);
    try {
      await api.put(`/auth/organizer-requests/${userId}`, { decision });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-800">User management</h1>
      <ErrorText>{error}</ErrorText>

      <Card title={`Pending organizer requests (${requests.length})`}>
        {requests.length === 0 ? (
          <Empty>No pending requests.</Empty>
        ) : (
          <ul className="divide-y divide-slate-100">
            {requests.map((u) => (
              <li key={u._id} className="flex items-center justify-between py-3">
                <div>
                  <div className="text-sm font-medium text-slate-800">{u.name}</div>
                  <div className="text-xs text-slate-500">{u.email}</div>
                </div>
                <div className="flex gap-2">
                  <Button onClick={() => decideRequest(u._id, "approve")}>Approve</Button>
                  <Button variant="secondary" onClick={() => decideRequest(u._id, "reject")}>
                    Reject
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={`All users (${users.length})`}>
        <ul className="divide-y divide-slate-100">
          {users.map((u) => {
            const isMe = String(u._id) === String(me._id);
            return (
              <li key={u._id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-slate-800">
                    {u.name} {isMe && <span className="text-xs text-slate-400">(you)</span>}
                  </div>
                  <div className="truncate text-xs text-slate-500">{u.email}</div>
                </div>
                <div className="flex items-center gap-3">
                  {u.organizerRequest === "pending" && <Badge color="amber">requested</Badge>}
                  <div className="w-36">
                    <Select
                      value={u.role}
                      disabled={isMe}
                      onChange={(e) => changeRole(u._id, e.target.value)}
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
