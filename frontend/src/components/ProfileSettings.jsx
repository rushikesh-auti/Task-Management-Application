import { useState } from "react";
import { changePassword, updateProfile } from "../services/authService";

const passwordByteLength = (value) => new TextEncoder().encode(value).length;

function ProfileSettings({ user, onProfileUpdated, onPasswordChanged, onSessionExpired }) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setProfileError("");
    setProfileSuccess("");

    const profile = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
    };
    if (
      !profile.name ||
      profile.name.length > 100 ||
      !profile.email ||
      profile.email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)
    ) {
      setProfileError("Enter a name and a valid email address within the allowed lengths.");
      return;
    }

    setIsSavingProfile(true);
    try {
      const result = await updateProfile(profile);
      onProfileUpdated(result.user);
      setName(result.user.name);
      setEmail(result.user.email);
      setProfileSuccess("Profile updated successfully.");
    } catch (error) {
      if (error.status === 401) {
        onSessionExpired();
        return;
      }
      setProfileError(error.message || "Your profile could not be updated.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    setPasswordError("");

    const newPasswordBytes = passwordByteLength(newPassword);
    if (newPasswordBytes < 8 || newPasswordBytes > 72) {
      setPasswordError("New password must be 8-72 bytes.");
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError("New password must be different from the current password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password confirmation does not match.");
      return;
    }

    setIsChangingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      await onPasswordChanged();
    } catch (error) {
      if (error.status === 401) {
        onSessionExpired();
        return;
      }
      setPasswordError(error.message || "Your password could not be changed.");
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <section
      aria-label="Account settings"
      className="mb-8 grid gap-4 lg:grid-cols-2"
      id="account-settings-panel"
    >
      <form
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        onSubmit={handleProfileSubmit}
      >
        <h2 className="text-lg font-semibold text-slate-900">Profile</h2>
        <div className="mt-4 space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            Name
            <input
              autoComplete="name"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              maxLength={100}
              onChange={(event) => setName(event.target.value)}
              required
              value={name}
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Email
            <input
              autoComplete="email"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              maxLength={254}
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>
        </div>
        {profileError && (
          <p className="mt-4 text-sm text-red-600" role="alert">
            {profileError}
          </p>
        )}
        {profileSuccess && (
          <p className="mt-4 text-sm text-emerald-700" role="status">
            {profileSuccess}
          </p>
        )}
        <button
          className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isSavingProfile}
          type="submit"
        >
          {isSavingProfile ? "Saving..." : "Save profile"}
        </button>
      </form>

      <form
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        onSubmit={handlePasswordSubmit}
      >
        <h2 className="text-lg font-semibold text-slate-900">Change password</h2>
        <p className="mt-1 text-sm text-slate-600">
          Use 8-72 UTF-8 bytes. You will need to sign in again after changing it.
        </p>
        <div className="mt-4 space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            Current password
            <input
              autoComplete="current-password"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
              type="password"
              value={currentPassword}
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            New password
            <input
              autoComplete="new-password"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              onChange={(event) => setNewPassword(event.target.value)}
              required
              type="password"
              value={newPassword}
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Confirm new password
            <input
              autoComplete="new-password"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              type="password"
              value={confirmPassword}
            />
          </label>
        </div>
        {passwordError && (
          <p className="mt-4 text-sm text-red-600" role="alert">
            {passwordError}
          </p>
        )}
        <button
          className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isChangingPassword}
          type="submit"
        >
          {isChangingPassword ? "Changing..." : "Change password"}
        </button>
      </form>
    </section>
  );
}

export default ProfileSettings;
