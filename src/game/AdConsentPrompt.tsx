import React from 'react';
import { Shield } from 'lucide-react';
import { AD_PARTNERS, setAdConsent } from '../adConsent';
import { shouldAskAdConsent } from '../ads';

/**
 * Asked once when ads are on, before any ad loads. Both answers have the same weight and look:
 * there is no default, no pre-ticked box and no way round it except answering.
 */
export const AdConsentPrompt = () => {
  const [open, setOpen] = React.useState(() => shouldAskAdConsent());
  // Focus the dialog, not a button, so neither answer looks pre-selected
  const dialog = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { if (open) dialog.current?.focus(); }, [open]);
  if (!open) return null;
  const answer = (yes: boolean) => { setAdConsent(yes); setOpen(false); };
  return (
    <div className="fixed inset-0 z-[400] bg-scrim/40 flex items-end sm:items-center justify-center p-3 sm:p-6">
      <div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ad-consent-title"
        aria-describedby="ad-consent-body"
        className="w-full max-w-sm bg-surface border border-line rounded-panel p-5 nx-float focus:outline-none"
      >
        <div className="w-11 h-11 rounded-btn bg-mint-soft text-mint-ink flex items-center justify-center mb-3">
          <Shield className="w-5 h-5" aria-hidden="true" />
        </div>
        <h2 id="ad-consent-title" className="font-display text-[22px] font-extrabold text-ink leading-tight">Ads in Block Forge</h2>
        <div id="ad-consent-body" className="mt-2 text-[15px] text-ink leading-relaxed space-y-2">
          <p>Block Forge is free and shows ads, never in the middle of a move.</p>
          <p>
            May our ad partners ({AD_PARTNERS}) use data from this device, such as your advertising ID,
            to show ads that suit you?
          </p>
          <p className="text-ink-muted text-[14px]">
            If you say no, you still see ads, but they are not personalised. You can change this any time in
            Settings, under Progress and privacy.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-4">
          <button
            type="button"
            onClick={() => answer(false)}
            className="min-h-[52px] rounded-btn bg-surface border-[1.5px] border-ink font-display font-bold text-[15px] text-ink hover:bg-surface-soft transition-colors"
          >
            No, thanks
          </button>
          <button
            type="button"
            onClick={() => answer(true)}
            className="min-h-[52px] rounded-btn bg-surface border-[1.5px] border-ink font-display font-bold text-[15px] text-ink hover:bg-surface-soft transition-colors"
          >
            Yes, personalise
          </button>
        </div>
        <a href="/privacy.html" className="mt-3 min-h-[44px] flex items-center justify-center text-[14px] font-semibold text-ink underline">
          Privacy policy
        </a>
      </div>
    </div>
  );
};
