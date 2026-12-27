import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  CheckCircle2,
  ClipboardList,
  LogOut,
  MailCheck,
  ShieldCheck,
  X,
} from "lucide-react";
import { CAFE_INFO } from "../lib/constants";
import { BLUEPRINT_LIMITS } from "../lib/firebase";
import { formatAuthError, useAuth } from "./AuthContext";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenOrders: (mode: "mine" | "admin") => void;
  onSuccessToast: (msg: string) => void;
}

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthModal({
  isOpen,
  onClose,
  onOpenOrders,
  onSuccessToast,
}: AuthModalProps) {
  const {
    user,
    profile,
    isAdmin,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerification,
    refreshUser,
    updateProfileDetails,
    logout,
  } = useAuth();

  const [tab, setTab] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [savedAddress, setSavedAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setInfo(null);
      setPhone(profile?.phone ?? "");
      setSavedAddress(profile?.savedAddress ?? "");
      setName(profile?.displayName ?? user?.displayName ?? "");
    }
  }, [isOpen, profile, user]);

  if (!isOpen) return null;

  const handleGoogle = async () => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await signInWithGoogle();
      onSuccessToast("Signed in with Google!");
      onClose();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (tab === "login") {
        await signInWithEmail(email, password);
        onSuccessToast("Welcome back!");
        onClose();
      } else {
        if (!name.trim()) {
          setError("Please enter your full name.");
          setBusy(false);
          return;
        }
        await signUpWithEmail(name, email, password);
        setInfo(
          "Account created! We sent a verification link to your email. Please verify it before placing an online order.",
        );
        onSuccessToast("Verification email sent!");
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const cleanPhone = phone.trim();
    if (cleanPhone && !BLUEPRINT_LIMITS.phoneRegex.test(cleanPhone)) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    setBusy(true);
    try {
      await updateProfileDetails({
        displayName: name.trim() || user?.displayName || "Guest",
        phone: cleanPhone,
        savedAddress: savedAddress.trim(),
      });
      setInfo("Profile details saved.");
      onSuccessToast("Profile updated");
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    setBusy(true);
    setError(null);
    try {
      await resendVerification();
      setInfo("Verification email sent again. Check your inbox or spam folder.");
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    setBusy(true);
    setError(null);
    try {
      await refreshUser();
      setInfo("Status refreshed.");
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    try {
      await logout();
      onSuccessToast("Signed out");
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[72] flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(31, 21, 15, 0.62)" }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={user ? "Your Account" : "Login or Sign Up"}
    >
      <div
        className="relative w-full max-w-md rounded-2xl p-6 sm:p-7 shadow-2xl"
        style={{
          backgroundColor: "#F2ECE4",
          color: "#2F2219",
          border: "1px solid rgba(47, 34, 25, 0.16)",
          maxHeight: "90vh",
          overflowY: "auto",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close account modal"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full border border-[#2F2219]/20 hover:bg-[#2F2219] hover:text-[#F2ECE4] transition-colors cursor-pointer"
        >
          <X size={16} />
        </button>

        {user ? (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8B5E3C] mb-2">
              {CAFE_INFO.name} Account
            </p>
            <div className="flex items-center gap-3.5 mb-5">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName ?? "Profile"}
                  className="w-12 h-12 rounded-full object-cover border border-[#2F2219]/15"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-[#2F2219] text-[#F2ECE4] flex items-center justify-center font-[Fraunces] text-lg font-extrabold">
                  {(user.displayName ?? user.email ?? "U").charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h3 className="font-[Fraunces] text-2xl font-extrabold text-[#3B2719] leading-tight truncate">
                  {profile?.displayName || user.displayName || "Guest"}
                </h3>
                <div className="flex items-center gap-1.5 text-xs text-[#2F2219]/70 truncate">
                  <span className="truncate">{user.email}</span>
                  {user.emailVerified && (
                    <CheckCircle2 size={13} className="text-emerald-700 shrink-0" />
                  )}
                </div>
              </div>
            </div>

            {!user.emailVerified && (
              <div className="rounded-xl border border-[#B37A48]/40 bg-[#FBF2E6] p-3.5 mb-4 text-xs leading-relaxed">
                <div className="font-semibold text-[#6A401B] inline-flex items-center gap-1.5 mb-1">
                  <MailCheck size={14} /> Verify your email to order online
                </div>
                <p className="text-[#6A401B]/85 mb-2.5">
                  Click the link we sent to your inbox, then tap &ldquo;I&rsquo;ve Verified&rdquo;.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRefreshVerification}
                    className="rounded-full bg-[#2F2219] text-[#F2ECE4] px-3 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    I&rsquo;ve Verified
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleResendVerification}
                    className="rounded-full border border-[#2F2219]/25 px-3 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Resend Email
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenOrders("mine");
                }}
                className="cta-mocha inline-flex items-center justify-center gap-2"
              >
                <ClipboardList size={14} /> My Orders
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOrders("admin");
                  }}
                  className="cta-outline inline-flex items-center justify-center gap-2"
                >
                  <ShieldCheck size={14} /> Café Admin
                </button>
              )}
            </div>

            {user.emailVerified && (
              <form
                onSubmit={handleSaveProfile}
                className="space-y-3 pt-4 border-t border-[#2F2219]/12 mb-5"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8B5E3C]">
                  Saved Delivery Details
                </p>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.maxNameLen}
                  placeholder="Full name"
                  className="w-full rounded-xl border border-[#2F2219]/20 bg-white/80 px-3.5 py-2.5 text-sm outline-none focus:border-[#8B5E3C]"
                />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.maxPhoneLen}
                  placeholder="Mobile number (e.g. 9876543210)"
                  className="w-full rounded-xl border border-[#2F2219]/20 bg-white/80 px-3.5 py-2.5 text-sm outline-none focus:border-[#8B5E3C]"
                />
                <textarea
                  value={savedAddress}
                  onChange={(e) => setSavedAddress(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.maxAddressLen}
                  rows={2}
                  placeholder="Default delivery address in Raebareli"
                  className="w-full rounded-xl border border-[#2F2219]/20 bg-white/80 px-3.5 py-2 text-sm outline-none focus:border-[#8B5E3C] resize-none"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="cta-outline w-full disabled:opacity-50"
                >
                  Save Details
                </button>
              </form>
            )}

            {error && (
              <div className="mb-3 rounded-xl bg-[#FBECE8] border border-[#9E4632]/30 px-3.5 py-2 text-xs text-[#7A2E1D]">
                {error}
              </div>
            )}
            {info && (
              <div className="mb-3 rounded-xl bg-emerald-50 border border-emerald-700/25 px-3.5 py-2 text-xs text-emerald-900">
                {info}
              </div>
            )}

            <button
              type="button"
              onClick={handleLogout}
              disabled={busy}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7A2E1D] hover:underline cursor-pointer"
            >
              <LogOut size={13} /> Sign Out
            </button>
          </div>
        ) : (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8B5E3C] mb-1.5">
              {CAFE_INFO.name} · Online Ordering
            </p>
            <h3 className="font-[Fraunces] text-3xl font-extrabold text-[#3B2719] leading-tight mb-4">
              {tab === "login" ? "Welcome Back" : "Create Account"}
            </h3>

            {/* Google Sign-In */}
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="w-full h-11 rounded-full bg-white border border-[#2F2219]/20 px-4 flex items-center justify-center gap-2.5 text-sm font-semibold text-[#2F2219] hover:bg-[#FAF6F1] shadow-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              <GoogleGlyph />
              Continue with Google
            </button>

            <div className="flex items-center gap-3 my-4 text-[11px] uppercase tracking-wider text-[#2F2219]/50">
              <span className="h-px flex-1 bg-[#2F2219]/12" />
              <span>or with email</span>
              <span className="h-px flex-1 bg-[#2F2219]/12" />
            </div>

            {/* Tabs */}
            <div className="flex rounded-full bg-[#E6DDD1] p-1 mb-4">
              {(["login", "signup"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTab(t);
                    setError(null);
                    setInfo(null);
                  }}
                  className={`flex-1 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    tab === t ? "bg-[#2F2219] text-[#F2ECE4]" : "text-[#2F2219]/75"
                  }`}
                >
                  {t === "login" ? "Login" : "Sign Up"}
                </button>
              ))}
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3">
              {tab === "signup" && (
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.maxNameLen}
                  placeholder="Full name"
                  className="w-full rounded-xl border border-[#2F2219]/20 bg-white/85 px-4 py-2.5 text-sm outline-none focus:border-[#8B5E3C]"
                />
              )}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.maxEmailLen}
                placeholder="Email address"
                className="w-full rounded-xl border border-[#2F2219]/20 bg-white/85 px-4 py-2.5 text-sm outline-none focus:border-[#8B5E3C]"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 characters)"
                className="w-full rounded-xl border border-[#2F2219]/20 bg-white/85 px-4 py-2.5 text-sm outline-none focus:border-[#8B5E3C]"
              />

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FBECE8] border border-[#9E4632]/30 px-3.5 py-2 text-xs text-[#7A2E1D] leading-snug"
                >
                  {error}
                </div>
              )}
              {info && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-700/25 px-3.5 py-2 text-xs text-emerald-900 leading-snug">
                  {info}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="cta-mocha w-full h-11 disabled:opacity-50"
              >
                {busy
                  ? "Please wait…"
                  : tab === "login"
                    ? "Login to Order"
                    : "Create Account"}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
