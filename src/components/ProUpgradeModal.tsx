import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  Crown,
  Image as ImageIcon,
  Loader2,
  Mail,
  Palette,
  Receipt,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { MAX_FREE_PRO_PDFS } from '../types/invoice';
import { ProMembershipGlassCard } from './GoldVaultCard';

interface ProUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUnlockTrialPro: (email: string) => void;
  onUnlockUnlimitedPro: () => void;
  isProEnabled: boolean;
  proMode: 'trial' | 'unlimited';
  proDownloadsUsed: number;
  freelancerName: string;
  freelancerEmail?: string;
}

type ModalStep =
  | 'overview'
  | 'waitlist'
  | 'waitlist_confirmed'
  | 'trial_activated'
  | 'vip_activated';

const WAITLIST_STORAGE_KEY = 'clearledger_pro_waitlist';
const OWNER_VIP_CODE = 'TULSI2026';

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  isOpen,
  onClose,
  onUnlockTrialPro,
  onUnlockUnlimitedPro,
  isProEnabled,
  proMode,
  proDownloadsUsed,
  freelancerName,
  freelancerEmail = '',
}) => {
  const [step, setStep] = useState<ModalStep>('overview');
  const [trialEmail, setTrialEmail] = useState(freelancerEmail);
  const [waitlistEmail, setWaitlistEmail] = useState(freelancerEmail);
  const [waitlistError, setWaitlistError] = useState<string | null>(null);
  const [trialError, setTrialError] = useState<string | null>(null);
  const [isSubmittingWaitlist, setIsSubmittingWaitlist] = useState(false);
  const [showVipInput, setShowVipInput] = useState(false);
  const [vipKey, setVipKey] = useState('');
  const [vipError, setVipError] = useState<string | null>(null);

  const remainingTrialPdfs = Math.max(0, MAX_FREE_PRO_PDFS - proDownloadsUsed);
  const trialExhausted = proDownloadsUsed >= MAX_FREE_PRO_PDFS && proMode !== 'unlimited';

  useEffect(() => {
    if (isOpen) {
      setStep('overview');
      setWaitlistError(null);
      setTrialError(null);
      setIsSubmittingWaitlist(false);
      setShowVipInput(false);
      setVipKey('');
      setVipError(null);
      setTrialEmail((prev) => prev || freelancerEmail);
      setWaitlistEmail((prev) => prev || freelancerEmail);
    }
  }, [isOpen, freelancerEmail]);

  if (!isOpen) return null;

  const handleTrialUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (trialExhausted) return;
    const cleaned = trialEmail.trim();
    if (!cleaned || !cleaned.includes('@')) {
      setTrialError('Enter a valid email address to unlock your 2 free Pro PDFs.');
      return;
    }
    setTrialError(null);
    onUnlockTrialPro(cleaned);
    setStep('trial_activated');
  };

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = waitlistEmail.trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setWaitlistError('Please enter a valid email address to receive your private Pro checkout link.');
      return;
    }

    setWaitlistError(null);
    setIsSubmittingWaitlist(true);

    try {
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          access_key: 'cfd9b6a8-9b68-4927-80c4-0ef062085d96',
          subject: 'New ClearLedger Pro Early-Bird Lead!',
          email: cleaned,
        }),
      });

      const result = (await response.json()) as { success?: boolean; message?: string };
      if (!response.ok || !result.success) {
        setWaitlistError(
          result.message || 'Could not submit your email right now. Please try again.'
        );
        return;
      }

      try {
        const existingRaw = window.localStorage.getItem(WAITLIST_STORAGE_KEY);
        const existingList: string[] = existingRaw ? JSON.parse(existingRaw) : [];
        if (!existingList.includes(cleaned.toLowerCase())) {
          existingList.push(cleaned.toLowerCase());
          window.localStorage.setItem(WAITLIST_STORAGE_KEY, JSON.stringify(existingList));
        }
      } catch {
        // Ignore storage errors
      }

      setStep('waitlist_confirmed');
    } catch {
      setWaitlistError('Network error while submitting. Please check your connection and try again.');
    } finally {
      setIsSubmittingWaitlist(false);
    }
  };

  const handleVipSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = vipKey.trim().toUpperCase();
    if (normalized === OWNER_VIP_CODE) {
      setVipError(null);
      onUnlockUnlimitedPro();
      setStep('vip_activated');
    } else {
      setVipError('Invalid VIP key.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-modal-title"
    >
      <div className="silk-glass-card rounded-2xl max-w-md w-full p-6 sm:p-7 space-y-5 max-h-[92vh] overflow-y-auto relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] left-12 w-32 h-[2px] rim-glint-top"
        />

        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FBBF24]">
              <Crown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>CLEARLEDGER PRO · $9/MO</span>
            </div>
            <h3 id="pro-modal-title" className="text-xl font-bold glass-text">
              {step === 'overview'
                ? 'White-Label Your Client Invoices'
                : step === 'waitlist'
                  ? 'Get Early-Bird Pro Access (50% Off — $4.50/mo)'
                  : step === 'waitlist_confirmed'
                    ? 'Priority Pro List Confirmed'
                    : step === 'vip_activated'
                      ? 'Owner VIP Access Unlocked'
                      : 'Early-Bird Pro Preview Unlocked'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Pro upgrade modal"
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {step === 'overview' && (
          <>
            {trialExhausted && (
              <div className="px-4 py-3 rounded-xl bg-amber-950/75 border border-amber-400/55 text-xs text-amber-100 leading-relaxed font-medium">
                You&apos;ve used your 2 free Pro PDFs! Upgrade to ClearLedger Pro ($9/mo) for unlimited white-label invoices.
              </div>
            )}

            <ProMembershipGlassCard freelancerName={freelancerName} />

            <p className="text-sm glass-text-muted leading-relaxed">
              Present an agency-grade billing experience to enterprise clients while keeping your 1099 tax set-asides automated.
            </p>

            <div className="bg-white/[0.03] border border-white/[0.1] rounded-xl p-4 space-y-3 backdrop-blur-md">
              <div className="flex items-start gap-3">
                <Receipt className="w-4 h-4 text-[#5EE6AF] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold glass-text">
                    Unlimited Tax Write-Offs &amp; Schedule C Export
                  </div>
                  <div className="text-xs glass-text-muted">
                    Log unlimited plain-English deductions with live 2026 IRS tax savings &amp; 1-click Schedule C PDF/CSV reports.
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <CreditCard className="w-4 h-4 text-[#5EE6AF] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold glass-text">
                    1-Click Payment Link &amp; Late-Fee Chaser
                  </div>
                  <div className="text-xs glass-text-muted">
                    Embed Stripe/PayPal/Zelle/Venmo payment boxes &amp; generate custom overdue client follow-up emails.
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <ImageIcon className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold glass-text">Custom Brand Logo</div>
                  <div className="text-xs glass-text-muted">
                    Upload your LLC mark or generate a crisp monogram badge at the top of every PDF.
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Palette className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold glass-text">Custom Accent Palettes</div>
                  <div className="text-xs glass-text-muted">
                    Match your studio branding with Forest Emerald, Midnight Navy, Charcoal, or Gold.
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Shield className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold glass-text">Remove ClearLedger Watermark</div>
                  <div className="text-xs glass-text-muted">
                    Export 100% white-labeled A4 PDFs with zero third-party branding in the footer.
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 pt-1">
              {isProEnabled && proMode === 'unlimited' ? (
                <button
                  type="button"
                  onClick={() => {
                    onUnlockUnlimitedPro();
                    onClose();
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-semibold rounded-xl transition-all cursor-pointer"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Pro Active — Open Invoice Studio</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStep('waitlist')}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer shadow-[0_8px_22px_rgba(217,119,6,0.28)]"
                >
                  <span>Upgrade to Pro — $9/mo →</span>
                </button>
              )}

              {/* Early-Bird Free 2-PDF Preview via Email */}
              {!trialExhausted && !(isProEnabled && proMode === 'unlimited') && (
                isProEnabled && proMode === 'trial' ? (
                  <div className="px-3.5 py-2.5 rounded-xl bg-emerald-950/55 border border-emerald-400/35 flex items-center justify-between gap-2 text-xs text-emerald-100">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Sparkles className="w-3.5 h-3.5 text-[#5EE6AF]" aria-hidden="true" />
                      <span>
                        Free Trial: {remainingTrialPdfs} of {MAX_FREE_PRO_PDFS} Pro PDFs left
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={onClose}
                      className="text-[#6EE7B7] font-semibold underline underline-offset-2 cursor-pointer"
                    >
                      Use Now
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleTrialUnlockSubmit}
                    className="p-3.5 rounded-xl bg-white/[0.03] border border-emerald-400/25 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="early-bird-trial-email"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6EE7B7]"
                      >
                        <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Early-Bird Pro Preview</span>
                      </label>
                      <span className="text-[11px] font-medium text-emerald-200/80">
                        {remainingTrialPdfs} of {MAX_FREE_PRO_PDFS} Pro PDFs free
                      </span>
                    </div>

                    {trialError && (
                      <p className="text-[11px] text-amber-300">{trialError}</p>
                    )}

                    <div className="flex gap-2">
                      <input
                        id="early-bird-trial-email"
                        type="email"
                        value={trialEmail}
                        onChange={(e) => {
                          setTrialEmail(e.target.value);
                          if (trialError) setTrialError(null);
                        }}
                        placeholder="Enter email for 2 free Pro PDFs"
                        className="silk-glass-input flex-1 px-3 py-1.5 rounded-lg text-xs"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 bg-emerald-600/80 hover:bg-emerald-600 border border-emerald-400/40 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Try 2 PDFs Free
                      </button>
                    </div>
                  </form>
                )
              )}

              <button
                type="button"
                onClick={onClose}
                className="w-full px-4 py-2 text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                Continue with Free Plan
              </button>

              {!(isProEnabled && proMode === 'unlimited') && (
                <div className="pt-2 border-t border-white/[0.08] text-center space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowVipInput((prev) => !prev);
                      setVipError(null);
                    }}
                    className="text-[11px] text-slate-400/75 hover:text-amber-300 transition-colors cursor-pointer"
                  >
                    Have a VIP key?
                  </button>

                  {showVipInput && (
                    <form onSubmit={handleVipSubmit} className="space-y-2 text-left">
                      <div className="flex gap-2">
                        <input
                          type="password"
                          aria-label="VIP key"
                          value={vipKey}
                          onChange={(e) => {
                            setVipKey(e.target.value);
                            if (vipError) setVipError(null);
                          }}
                          placeholder="Enter VIP key"
                          className="silk-glass-input flex-1 px-3 py-1.5 rounded-lg text-xs font-mono tracking-wider"
                        />
                        <button
                          type="submit"
                          className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/45 text-amber-200 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Unlock
                        </button>
                      </div>
                      {vipError && (
                        <p className="text-[11px] text-amber-300">{vipError}</p>
                      )}
                    </form>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {step === 'waitlist' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setStep('overview');
                setWaitlistError(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to Pro benefits</span>
            </button>

            <div className="p-4 rounded-xl bg-black/45 border border-[#E5B85B]/40 flex items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5EE6AF] uppercase tracking-wider">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  <span>50% Off Launch Offer</span>
                </div>
                <div className="text-sm font-semibold text-white mt-0.5">
                  Early-Bird Pro Access
                </div>
                <div className="text-[11px] text-slate-300/80">
                  Unlimited white-label PDFs · Custom logo · Cancel anytime
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[11px] text-slate-400 line-through tabular-nums">$9/mo</div>
                <div className="text-lg font-semibold silk-gold-text tabular-nums">$4.50</div>
                <div className="text-[10px] text-slate-300/80">/month</div>
              </div>
            </div>

            {waitlistError && (
              <div className="px-3.5 py-2.5 rounded-xl bg-amber-950/60 border border-amber-400/45 text-xs text-amber-100">
                {waitlistError}
              </div>
            )}

            <form
              onSubmit={handleWaitlistSubmit}
              className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.12] space-y-3.5"
            >
              <div>
                <label
                  htmlFor="priority-pro-email"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FDE68A] mb-2"
                >
                  <Mail className="w-3.5 h-3.5 text-[#E5B85B]" aria-hidden="true" />
                  <span>Priority Pro Checkout Invite</span>
                </label>
                <input
                  id="priority-pro-email"
                  type="email"
                  value={waitlistEmail}
                  onChange={(e) => {
                    setWaitlistEmail(e.target.value);
                    if (waitlistError) setWaitlistError(null);
                  }}
                  placeholder="Enter your email to get your Pro checkout link..."
                  className="silk-glass-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmittingWaitlist}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#D97706] to-[#B45309] hover:from-[#F59E0B] hover:to-[#D97706] disabled:opacity-70 text-white text-sm font-semibold rounded-xl transition-all cursor-pointer shadow-[0_8px_22px_rgba(217,119,6,0.28)]"
              >
                {isSubmittingWaitlist ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <span>Join Priority Pro List →</span>
                )}
              </button>

              <p className="text-[11px] text-slate-400 leading-relaxed text-center">
                Lock in 50% off ($4.50/mo) for life. No charge today.
              </p>
            </form>
          </div>
        )}

        {step === 'waitlist_confirmed' && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-emerald-950/60 border border-emerald-400/40 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#5EE6AF] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-white">
                  You&apos;re on the list! We&apos;ll send your private Pro checkout link shortly.
                </div>
                <p className="text-xs text-emerald-100/80 leading-relaxed">
                  Reserved for <span className="font-mono text-white">{waitlistEmail.trim()}</span> at the Early-Bird 50% off rate ($4.50/mo).
                </p>
              </div>
            </div>

            <ProMembershipGlassCard freelancerName={freelancerName} />

            <button
              type="button"
              onClick={onClose}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-semibold rounded-xl transition-all cursor-pointer"
            >
              <span>Return to ClearLedger</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {step === 'trial_activated' && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-emerald-950/60 border border-emerald-400/40 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#5EE6AF] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-white">
                  Free Trial: {remainingTrialPdfs} of {MAX_FREE_PRO_PDFS} Pro PDFs left
                </div>
                <p className="text-xs text-emerald-100/80 leading-relaxed">
                  Your Early-Bird Pro Preview is unlocked. Customize your logo, accent color, and export up to 2 watermark-free Pro PDFs.
                </p>
              </div>
            </div>

            <ProMembershipGlassCard freelancerName={freelancerName} />

            <button
              type="button"
              onClick={onClose}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-semibold rounded-xl transition-all cursor-pointer"
            >
              <span>Customize My Invoice Now</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {step === 'vip_activated' && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-emerald-950/60 border border-emerald-400/40 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#5EE6AF] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-white">
                  All Pro Features Unlocked
                </div>
                <p className="text-xs text-emerald-100/80 leading-relaxed">
                  Unlimited custom logo upload, brand accent palettes, and watermark-free A4 PDF exports are active and saved for this browser.
                </p>
              </div>
            </div>

            <ProMembershipGlassCard freelancerName={freelancerName} />

            <button
              type="button"
              onClick={onClose}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-semibold rounded-xl transition-all cursor-pointer"
            >
              <span>Customize My Invoice Now</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};



