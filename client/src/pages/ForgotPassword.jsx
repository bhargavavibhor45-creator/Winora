import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { Button, Input, Card, ErrorText, SuccessText } from "../components/ui.jsx";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const data = await api.post("/auth/forgot-password", { email });
      let note = data.message;
      if (data.emailConfigured === false) {
        note += " (Email is not configured on this server, so no message was actually sent.)";
      }
      setMessage(note);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md pt-10">
      <Card title="Forgot your password?">
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm text-slate-600">
            Enter your email and we'll send a link to reset your password.
          </p>
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <SuccessText>{message}</SuccessText>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Sending..." : "Send reset link"}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          Remembered it?{" "}
          <Link to="/login" className="text-indigo-600 hover:underline">
            Back to log in
          </Link>
        </p>
      </Card>
    </div>
  );
}
