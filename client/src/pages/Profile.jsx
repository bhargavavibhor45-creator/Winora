import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../api.js";
import {
  Button,
  Input,
  Textarea,
  Card,
  Badge,
  ErrorText,
  SuccessText,
} from "../components/ui.jsx";

export default function Profile() {
  const { user, updateProfile, refreshUser } = useAuth();

  // Profile form state.
  const [name, setName] = useState(user?.name || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || "");
  const [profileMsg, setProfileMsg] = useState(null);
  const [profileErr, setProfileErr] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Password form state.
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwMsg, setPwMsg] = useState(null);
  const [pwErr, setPwErr] = useState(null);
  const [savingPw, setSavingPw] = useState(false);

  // Organizer request state.
  const [reqErr, setReqErr] = useState(null);
  const [requesting, setRequesting] = useState(false);

  async function handleProfile(e) {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);
    setSavingProfile(true);
    try {
      await updateProfile({ name, bio, avatarUrl });
      setProfileMsg("Profile updated.");
    } catch (err) {
      setProfileErr(err.message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePassword(e) {
    e.preventDefault();
    setPwMsg(null);
    setPwErr(null);
    setSavingPw(true);
    try {
      await api.put("/auth/password", { currentPassword, newPassword });
      setPwMsg("Password changed.");
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      setPwErr(err.message);
    } finally {
      setSavingPw(false);
    }
  }

  async function handleOrganizerRequest() {
    setReqErr(null);
    setRequesting(true);
    try {
      await api.post("/auth/request-organizer");
      await refreshUser();
    } catch (err) {
      setReqErr(err.message);
    } finally {
      setRequesting(false);
    }
  }

  if (!user) return null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        {user.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt={user.name}
            className="h-16 w-16 rounded-full object-cover ring-1 ring-slate-200"
          />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-100 text-2xl font-bold text-indigo-700">
            {user.name?.[0]?.toUpperCase() || "?"}
          </div>
        )}
        <div>
          <h1 className="text-xl font-semibold text-slate-800">{user.name}</h1>
          <div className="mt-1 flex items-center gap-2 text-sm text-slate-500">
            {user.email}
            <Badge color="indigo">{user.role}</Badge>
          </div>
        </div>
      </div>

      <Card title="Edit profile">
        <form onSubmit={handleProfile} className="space-y-4">
          <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} required />
          <Input
            label="Avatar URL"
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
            placeholder="https://..."
          />
          <Textarea
            label="Bio"
            rows={3}
            maxLength={500}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="A short bio (max 500 characters)"
          />
          <SuccessText>{profileMsg}</SuccessText>
          <ErrorText>{profileErr}</ErrorText>
          <Button type="submit" disabled={savingProfile}>
            {savingProfile ? "Saving..." : "Save profile"}
          </Button>
        </form>
      </Card>

      <Card title="Change password">
        <form onSubmit={handlePassword} className="space-y-4">
          <Input
            label="Current password"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
          <Input
            label="New password"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <SuccessText>{pwMsg}</SuccessText>
          <ErrorText>{pwErr}</ErrorText>
          <Button type="submit" disabled={savingPw}>
            {savingPw ? "Updating..." : "Update password"}
          </Button>
        </form>
      </Card>

      {user.role === "viewer" && (
        <Card title="Become an organizer">
          {user.organizerRequest === "pending" ? (
            <p className="text-sm text-slate-600">
              Your request is <Badge color="amber">pending</Badge> admin approval.
            </p>
          ) : user.organizerRequest === "rejected" ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-600">
                Your previous request was <Badge color="red">rejected</Badge>. You can request again.
              </p>
              <ErrorText>{reqErr}</ErrorText>
              <Button onClick={handleOrganizerRequest} disabled={requesting}>
                {requesting ? "Requesting..." : "Request again"}
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-slate-600">
                Organizers can create and manage their own tournaments. Request the role and an
                admin will review it.
              </p>
              <ErrorText>{reqErr}</ErrorText>
              <Button onClick={handleOrganizerRequest} disabled={requesting}>
                {requesting ? "Requesting..." : "Request organizer role"}
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
