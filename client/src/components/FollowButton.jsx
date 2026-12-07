import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Button } from "./ui.jsx";

// Toggles following a tournament to subscribe to its in-app notifications.
export default function FollowButton({ tournamentId }) {
  const [following, setFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get(`/notifications/follow/${tournamentId}`)
      .then((d) => active && setFollowing(d.following))
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [tournamentId]);

  async function toggle() {
    setBusy(true);
    try {
      if (following) {
        await api.del(`/notifications/follow/${tournamentId}`);
        setFollowing(false);
      } else {
        await api.post(`/notifications/follow/${tournamentId}`);
        setFollowing(true);
      }
    } catch {
      // Ignore; button state stays as-is on failure.
    } finally {
      setBusy(false);
    }
  }

  if (loading) return null;

  return (
    <Button variant={following ? "secondary" : "primary"} onClick={toggle} disabled={busy}>
      {following ? "Following ✓" : "Follow"}
    </Button>
  );
}
