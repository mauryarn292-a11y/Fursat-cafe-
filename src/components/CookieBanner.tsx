import { useEffect, useState } from "react";
import { Cookie, ShieldCheck, X } from "lucide-react";
import { PolicyId } from "../lib/policies";

export interface CookieConsent {
  essential: true;
  preferences: boolean;
  thirdPartyMedia: boolean;
  updatedAt: string;
}

const STORAGE_KEY = "fursat_cafe_cookie_consent_v1";

export function readStoredConsent(): CookieConsent | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookieConsent>;
    if (
      typeof parsed.preferences === "boolean" &&
      typeof parsed.thirdPartyMedia === "boolean"
    ) {
      return {
        essential: true,
        preferences: parsed.preferences,
        thirdPartyMedia: parsed.thirdPartyMedia,
        updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredConsent(consent: CookieConsent): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(consent));
  } catch {
    // Ignore storage quota or private mode errors gracefully
  }
}

interface CookieBannerProps {
  visible: boolean;
  consent: CookieConsent | null;
  settingsOpen: boolean;
  onSaveConsent: (consent: CookieConsent) => void;
  onOpenSettings: () => void;
  onCloseSettings: () => void;
  onOpenPolicy: (id: PolicyId) => void;
}

export function CookieBanner({
  visible,
  consent,
  settingsOpen,
  onSaveConsent,
  onOpenSettings,
  onCloseSettings,
  onOpenPolicy,
}: CookieBannerProps) {
  const [preferences, setPreferences] = useState(consent?.preferences ?? true);
  const [thirdPartyMedia, setThirdPartyMedia] = useState(
    consent?.thirdPartyMedia ?? true,
  );

  useEffect(() => {
    if (settingsOpen) {
      setPreferences(consent?.preferences ?? true);
      setThirdPartyMedia(consent?.thirdPartyMedia ?? true);
    }
  }, [settingsOpen, consent]);

  const commit = (prefs: boolean, media: boolean) => {
    onSaveConsent({
      essential: true,
      preferences: prefs,
      thirdPartyMedia: media,
      updatedAt: new Date().toISOString(),
    });
    onCloseSettings();
  };

  if (settingsOpen) {
    return (
      <div
        className="fixed inset-0 z-[75] flex items-center justify-center p-4"
        style={{ backgroundColor: "rgba(31, 21, 15, 0.62)" }}
        onClick={onCloseSettings}
        role="dialog"
        aria-modal="true"
        aria-label="Cookie Preferences"
      >
        <div
          className="relative w-full max-w-lg rounded-2xl p-6 shadow-2xl"
          style={{
            backgroundColor: "#F2ECE4",
            color: "#2F2219",
            border: "1px solid rgba(47, 34, 25, 0.16)",
            maxHeight: "88vh",
            overflowY: "auto",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onCloseSettings}
            aria-label="Close cookie preferences"
            className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full border border-[#2F2219]/20 hover:bg-[#2F2219] hover:text-[#F2ECE4] transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>

          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8B5E3C] mb-1.5">
            <Cookie size={13} /> Cookie Settings
          </p>
          <h2 className="font-[Fraunces] text-2xl sm:text-3xl font-extrabold text-[#3B2719] leading-tight mb-2">
            Manage Your Cookies
          </h2>
          <p className="text-xs sm:text-sm text-[#2F2219]/75 mb-5 leading-relaxed">
            Choose which optional cookies and third-party embeds are allowed on Fursat Café. You can change these choices anytime from the footer.
          </p>

          <div className="space-y-3 mb-6">
            {/* Essential */}
            <div className="rounded-xl border border-[#2F2219]/12 bg-[#FAF6F1] p-4 flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 font-semibold text-sm text-[#3B2719]">
                  <ShieldCheck size={14} className="text-[#8B5E3C]" /> Essential Storage
                </div>
                <p className="text-xs text-[#2F2219]/70 mt-1 leading-relaxed">
                  Required for menu browsing, your temporary order bag, and saving your cookie consent choice.
                </p>
              </div>
              <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-[#8B5E3C] pt-0.5">
                Always On
              </span>
            </div>

            {/* Preferences */}
            <label className="rounded-xl border border-[#2F2219]/12 bg-[#FAF6F1] p-4 flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <div className="font-semibold text-sm text-[#3B2719]">
                  Preferences &amp; Experience
                </div>
                <p className="text-xs text-[#2F2219]/70 mt-1 leading-relaxed">
                  Remembers small site preferences so your browsing feels consistent across visits.
                </p>
              </div>
              <input
                type="checkbox"
                checked={preferences}
                onChange={(e) => setPreferences(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#8B5E3C] shrink-0 cursor-pointer"
              />
            </label>

            {/* Third-party media */}
            <label className="rounded-xl border border-[#2F2219]/12 bg-[#FAF6F1] p-4 flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <div className="font-semibold text-sm text-[#3B2719]">
                  Third-Party Media (Instagram Reel)
                </div>
                <p className="text-xs text-[#2F2219]/70 mt-1 leading-relaxed">
                  Allows loading the embedded Instagram Reel player from instagram.com. Turning this off shows a direct link button instead.
                </p>
              </div>
              <input
                type="checkbox"
                checked={thirdPartyMedia}
                onChange={(e) => setThirdPartyMedia(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#8B5E3C] shrink-0 cursor-pointer"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onOpenPolicy("cookies")}
              className="text-xs font-semibold text-[#3B2719] underline underline-offset-4 hover:opacity-75 cursor-pointer"
            >
              Read Cookie Policy
            </button>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => commit(false, false)}
                className="cta-outline"
              >
                Reject Optional
              </button>
              <button
                type="button"
                onClick={() => commit(preferences, thirdPartyMedia)}
                className="cta-mocha"
              >
                Save Choices
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Show compact bottom-left banner until the visitor picks their preference
  if (!visible || consent !== null) return null;

  return (
    <aside
      role="region"
      aria-label="Cookie consent notice"
      className="fixed bottom-20 sm:bottom-5 left-4 sm:left-5 z-[54] w-[min(410px,calc(100vw-2rem))] rounded-2xl p-4 sm:p-5 shadow-2xl border"
      style={{
        backgroundColor: "#2F2219",
        color: "#F2ECE4",
        borderColor: "rgba(201, 162, 126, 0.35)",
      }}
    >
      <div className="flex items-start gap-3">
        <span
          className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5"
          style={{ backgroundColor: "#8B5E3C", color: "#F2ECE4" }}
        >
          <Cookie size={15} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-[Fraunces] text-base font-extrabold leading-tight">
            Cookies &amp; Privacy
          </h3>
          <p className="text-[12px] leading-relaxed text-[#F2ECE4]/82 mt-1">
            We use essential storage for your order bag and optional cookies for our Instagram Reel embed. Read our{" "}
            <button
              type="button"
              onClick={() => onOpenPolicy("cookies")}
              className="underline underline-offset-2 text-[#E4C6A6] hover:text-white cursor-pointer"
            >
              Cookie Policy
            </button>{" "}
            &amp;{" "}
            <button
              type="button"
              onClick={() => onOpenPolicy("privacy")}
              className="underline underline-offset-2 text-[#E4C6A6] hover:text-white cursor-pointer"
            >
              Privacy Policy
            </button>
            .
          </p>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => commit(true, true)}
              className="rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer transition-opacity hover:opacity-90"
              style={{ backgroundColor: "#C9A27E", color: "#2F2219" }}
            >
              Accept All
            </button>
            <button
              type="button"
              onClick={() => commit(false, false)}
              className="rounded-full px-3.5 py-1.5 text-xs font-semibold border border-[#F2ECE4]/30 text-[#F2ECE4] cursor-pointer hover:bg-white/10 transition-colors"
            >
              Reject Optional
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-2 py-1.5 text-xs font-semibold text-[#E4C6A6] underline underline-offset-4 hover:text-white cursor-pointer"
            >
              Customize
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
