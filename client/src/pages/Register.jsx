import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { Button, Input, ErrorText } from "../components/ui.jsx";
import AuthShell from "../components/AuthShell.jsx";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  function update(key) {
    return (e) => setForm({ ...form, [key]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await register(form.name, form.email, form.password);
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Join Winora to organize and follow tournaments."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-brand-600 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="Name" value={form.name} onChange={update("name")} required />
        <Input label="Email" type="email" value={form.email} onChange={update("email")} required />
        <Input label="Password" type="password" value={form.password} onChange={update("password")} minLength={6} required />
        <ErrorText>{error}</ErrorText>
        <p className="rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700">
          The first registered account becomes the admin. Later sign-ups join as viewers.
        </p>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Creating..." : "Sign up"}
        </Button>
      </form>
    </AuthShell>
  );
}
