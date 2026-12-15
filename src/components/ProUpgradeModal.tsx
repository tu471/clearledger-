import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Crown,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Mail,
  Palette,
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

type ModalStep = 'overview' | 'checkout' | 'activated';

const VALID_DEMO_KEYS = new Set(['PRO2026', 'CLEARLEDGER2026']);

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
  const [licenseKey, setLicenseKey] = useState('');
  const [trialEmail, setTrialEmail] = useState(freelancerEmail);
  const [billingEmail, setBillingEmail] = useState(freelancerEmail);
  const [activationError, setActivationError] = useState<string | null>(null);
  const [trialError, setTrialError] = useState<string | null>(null);
  const [activationSource, setActivationSource] = useState<'license' | 'checkout' | 'trial'>('license');

  const remainingTrialPdfs = Math.max(0, MAX_FREE_PRO_PDFS - proDownloadsUsed);
  const trialExhausted = proDownloadsUsed >= MAX_FREE_PRO_PDFS && proMode !== 'unlimited';

  useEffect(() => {
    if (isOpen) {
      setStep('overview');
      setActivationError(null);
      setTrialError(null);
      setTrialEmail((prev) => prev || freelancerEmail);
      setBillingEmail((prev) => prev || freelancerEmail);
    }
  }, [isOpen, freelancerEmail]);

  if (!isOpen) return null;

  const activateUnlimited = (source: 'license' | 'checkout') => {
    setActivationError(null);
    setActivationSource(source);
    onUnlockUnlimitedPro();
    setStep('activated');
  };

  const handleTrialUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (trialExhausted) return;
    const cleaned = trialEmail.trim();
    if (!cleaned || !cleaned.includes('@')) {
      setTrialError('Enter a valid email address to unlock your 2 free Pro PDFs.');
      return;
    }
    setTrialError(null);
    setActivationSource('trial');
    onUnlockTrialPro(cleaned);
    setStep('activated');
  };

  const handleLicenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = licenseKey.trim().toUpperCase();
    if (!normalized) {
      setActivationError('Enter your license key or use the demo key PRO2026 below.');
      return;
    }
    if (VALID_DEMO_KEYS.has(normalized) || /^CL-PRO-[A-Z0-9]{4,}$/.test(normalized)) {
      activateUnlimited('license');
    } else {
      setActivationError('License key not recognized. Evaluators can test with PRO2026.');
    }
  };

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!billingEmail.trim() || !billingEmail.includes('@')) {
      setActivationError('Please enter a valid billing email to continue.');
      return;
    }
    activateUnlimited('checkout');
  };

  const handleApplyDemoKey = () => {
    setLicenseKey('PRO2026');
    setActivationError(null);
    activateUnlimited('license');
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
                : step === 'checkout'
                  ? 'Upgrade & Activate Pro'
                  : activationSource === 'trial'
                    ? 'Early-Bird Pro Preview Unlocked'
                    : 'ClearLedger Pro Activated'}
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
                  onClick={() => setStep('checkout')}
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
            </div>
          </>
        )}

        {step === 'checkout' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setStep('overview');
                setActivationError(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to Pro benefits</span>
            </button>

            <div className="p-3.5 rounded-xl bg-black/45 border border-[#E5B85B]/35 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-white">ClearLedger Pro Plan</div>
                <div className="text-[11px] text-slate-300/80">
                  Unlimited white-label PDFs · Custom logo · Cancel anytime
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-lg font-semibold silk-gold-text tabular-nums">$9</div>
                <div className="text-[10px] text-slate-400">/month</div>
              </div>
            </div>

            {activationError && (
              <div className="px-3.5 py-2.5 rounded-xl bg-amber-950/60 border border-amber-400/45 text-xs text-amber-100">
                {activationError}
              </div>
            )}

            {/* License Key Activation */}
            <form
              onSubmit={handleLicenseSubmit}
              className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.12] space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="pro-license-key"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FDE68A]"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#E5B85B]" aria-hidden="true" />
                  <span>Activate with License Key</span>
                </label>
              </div>

              <div className="flex gap-2">
                <input
                  id="pro-license-key"
                  type="text"
                  value={licenseKey}
                  onChange={(e) => {
                    setLicenseKey(e.target.value);
                    if (activationError) setActivationError(null);
                  }}
                  placeholder="Enter key (e.g. PRO2026)"
                  className="silk-glass-input flex-1 px-3 py-2 rounded-lg text-xs font-mono uppercase tracking-wider"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Activate
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span>Evaluating ClearLedger Pro?</span>
                <button
                  type="button"
                  onClick={handleApplyDemoKey}
                  className="text-amber-300/90 hover:text-amber-200 underline underline-offset-2 font-mono cursor-pointer"
                >
                  Test with Demo Key: PRO2026
                </button>
              </div>
            </form>

            <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.2em] text-slate-500">
              <div className="h-px flex-1 bg-white/10" />
              <span>or</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            {/* Direct $9/mo Checkout */}
            <form
              onSubmit={handleCheckoutSubmit}
              className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.12] space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                  <Lock className="w-3.5 h-3.5 text-[#5EE6AF]" aria-hidden="true" />
                  <span>Monthly Checkout ($9/mo)</span>
                </span>
                <span className="text-[10px] text-slate-400">Unlimited Pro PDFs</span>
              </div>

              <div>
                <label htmlFor="pro-billing-email" className="block text-[11px] text-slate-300 mb-1">
                  Receipt &amp; License Email
                </label>
                <input
                  id="pro-billing-email"
                  type="email"
                  value={billingEmail}
                  onChange={(e) => {
                    setBillingEmail(e.target.value);
                    if (activationError) setActivationError(null);
                  }}
                  placeholder="you@studio.co"
                  className="silk-glass-input w-full px-3 py-2 rounded-lg text-xs"
                />
              </div>

              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#D97706] to-[#B45309] hover:from-[#F59E0B] hover:to-[#D97706] text-white text-xs font-semibold rounded-xl transition-all cursor-pointer shadow-[0_8px_22px_rgba(217,119,6,0.28)]"
              >
                <span>Complete $9/mo Checkout</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </form>
          </div>
        )}

        {step === 'activated' && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-emerald-950/60 border border-emerald-400/40 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#5EE6AF] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-white">
                  {activationSource === 'trial'
                    ? `Free Trial: ${remainingTrialPdfs} of ${MAX_FREE_PRO_PDFS} Pro PDFs left`
                    : activationSource === 'license'
                      ? 'License Key PRO2026 Verified'
                      : 'ClearLedger Pro Unlocked'}
                </div>
                <p className="text-xs text-emerald-100/80 leading-relaxed">
                  {activationSource === 'trial'
                    ? 'Your Early-Bird Pro Preview is unlocked. Customize your logo, accent color, and export up to 2 watermark-free Pro PDFs.'
                    : 'Unlimited custom brand logos, studio accent palettes, and watermark-free PDF exports are now enabled in Invoice Studio.'}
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


