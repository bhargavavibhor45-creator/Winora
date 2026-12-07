import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { api, setToken } from "../api.js";
import { Button, Input, Card, ErrorText } from "../components/ui.jsx";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { setUser } = useAuth();

  const token = params.get("token") || "";
  const emailFromLink = params.get("email") || "";

  const [email, setEmail] = useState(emailFromLink);
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const data = await api.post("/auth/reset-password", {
        email,
        token,
        newPassword,
      });
      // Reset returns a fresh token and logs the user in.
      setToken(data.token);
      setUser(data.user);
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md pt-10">
      <Card title="Reset your password">
        {!token ? (
          <div className="space-y-3">
            <ErrorText>This reset link is missing its token. Request a new one.</ErrorText>
            <Link to="/forgot-password" className="text-indigo-600 hover:underline">
              Request a new reset link
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              label="New password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <ErrorText>{error}</ErrorText>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Resetting..." : "Reset password"}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
