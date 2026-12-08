import React, { useState } from 'react';
import { Phone, Mail, Copy, Check } from 'lucide-react';

const EMAIL = 'mahaveerdecorworld@gmail.com';

/**
 * Shown when the enquiry could not be delivered to the store (network down,
 * SDK blocked, origin not allowed). Never pretend it was sent: hand the
 * visitor a one-tap way to reach the trade desk with the same details.
 */
export const EnquiryFallback: React.FC<{ text: string; onRetry: () => void }> = ({ text, onRetry }) => {
  const [copied, setCopied] = useState(false);
  const mailto = `mailto:${EMAIL}?subject=${encodeURIComponent('Product enquiry from mantralamstudio.in')}&body=${encodeURIComponent(text)}`;

  return (
    <div className="flex flex-col gap-5 py-2" role="alert">
      <div>
        <p className="eyebrow text-brand">Not sent yet</p>
        <h2 className="section-title mt-2">We couldn’t reach our enquiry desk.</h2>
        <p className="lede mt-2">
          Your details are ready below. Send them by email or call us and we’ll take it from there.
        </p>
      </div>
      <pre className="whitespace-pre-wrap text-xs leading-relaxed bg-stone border border-line p-4 max-h-48 overflow-auto font-sans">{text}</pre>
      <div className="flex flex-wrap gap-2">
        <a href={mailto} className="btn btn--dark"><Mail className="w-4 h-4" /> Email the enquiry</a>
        <a href="tel:+919845236513" className="btn btn--ghost"><Phone className="w-4 h-4" /> Call 98452 36513</a>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {})}
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? 'Copied' : 'Copy details'}
        </button>
      </div>
      <button type="button" onClick={onRetry} className="self-start text-sm underline underline-offset-4 text-mute hover:text-ink">
        Try sending again
      </button>
    </div>
  );
};
