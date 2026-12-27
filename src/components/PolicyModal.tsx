import { ShieldCheck, X } from "lucide-react";
import { CAFE_INFO } from "../lib/constants";
import { POLICIES, POLICY_BY_ID, PolicyId } from "../lib/policies";

interface PolicyModalProps {
  activePolicy: PolicyId | null;
  onSelectPolicy: (id: PolicyId) => void;
  onOpenCookieSettings: () => void;
  onClose: () => void;
}

export function PolicyModal({
  activePolicy,
  onSelectPolicy,
  onOpenCookieSettings,
  onClose,
}: PolicyModalProps) {
  if (!activePolicy) return null;
  const doc = POLICY_BY_ID[activePolicy];

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(31, 21, 15, 0.62)" }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${doc.title} — ${CAFE_INFO.name}`}
    >
      <div
        className="relative w-full max-w-2xl rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: "#F2ECE4",
          color: "#2F2219",
          border: "1px solid rgba(47, 34, 25, 0.16)",
          maxHeight: "88vh",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div
          className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b"
          style={{ borderColor: "rgba(47, 34, 25, 0.12)" }}
        >
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8B5E3C] mb-1.5">
              <ShieldCheck size={13} /> {CAFE_INFO.name} · Legal &amp; Policies
            </p>
            <h2 className="font-[Fraunces] text-2xl sm:text-3xl font-extrabold text-[#3B2719] leading-tight">
              {doc.title}
            </h2>
            <p className="text-xs text-[#2F2219]/60 mt-1">Last updated: {doc.updatedAt}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close policy modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#2F2219]/20 hover:bg-[#2F2219] hover:text-[#F2ECE4] transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Policy tabs */}
        <div
          className="flex flex-wrap gap-1.5 px-6 py-3 border-b bg-[#EAE1D5]/65"
          style={{ borderColor: "rgba(47, 34, 25, 0.1)" }}
          role="tablist"
          aria-label="Switch policy document"
        >
          {POLICIES.map((p) => {
            const active = p.id === activePolicy;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectPolicy(p.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#2F2219] text-[#F2ECE4]"
                    : "bg-[#F8F3EC] text-[#2F2219] border border-[#2F2219]/15 hover:bg-[#E1D5C6]"
                }`}
              >
                {p.shortTitle}
              </button>
            );
          })}
        </div>

        {/* Document body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-sm leading-relaxed">
          <p className="text-[#2F2219]/85">{doc.intro}</p>

          {doc.sections.map((sec) => (
            <section key={sec.heading} className="space-y-2">
              <h3 className="font-[Fraunces] text-lg font-extrabold text-[#3B2719]">
                {sec.heading}
              </h3>
              {sec.body.map((para, idx) => (
                <p key={idx} className="text-[#2F2219]/80">
                  {para}
                </p>
              ))}
            </section>
          ))}
        </div>

        {/* Footer actions */}
        <div
          className="px-6 py-4 border-t flex flex-wrap items-center justify-between gap-3 bg-[#EAE1D5]"
          style={{ borderColor: "rgba(47, 34, 25, 0.12)" }}
        >
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenCookieSettings();
            }}
            className="text-xs font-semibold text-[#3B2719] underline underline-offset-4 hover:opacity-75 cursor-pointer"
          >
            Manage Cookie Preferences
          </button>
          <button type="button" onClick={onClose} className="cta-mocha">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
