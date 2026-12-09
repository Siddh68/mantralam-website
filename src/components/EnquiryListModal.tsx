import React, { useState } from 'react';
import type { Product } from '../types';
import { EnquiryFallback } from './EnquiryFallback';
import { submitAeonzapEnquiry, type EnquirySubmissionResult } from '../lib/aeonzap';

interface EnquiryListModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: Product[];
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
}

export const EnquiryListModal: React.FC<EnquiryListModalProps> = ({
  isOpen,
  onClose,
  items,
  onRemoveItem,
  onClearAll,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [submissionResult, setSubmissionResult] = useState<EnquirySubmissionResult | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');

    try {
      const result = await submitAeonzapEnquiry({
        customer_name: name,
        customer_phone: phone,
        customer_email: email || undefined,
        project_location: city || undefined,
        message: notes || 'Consolidated multi-material schedule enquiry.',
        items: items.map((i) => ({
          id: i.id,
          name: i.name,
          design_code: i.design_code,
          category: i.category,
        })),
        lead_type: 'multi_specification',
      });

      setSubmissionResult(result);
      setStatus(result.ok ? 'success' : 'error');
    } catch (err) {
      console.error('Batch enquiry dispatch error:', err);
      setStatus('error');
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70"
      onClick={onClose}
    >
      <div 
        className="relative w-full max-w-2xl max-h-[92dvh] bg-white border border-neutral-200 rounded-lg shadow-2xl p-6 sm:p-10 text-neutral-900 overflow-y-auto flex flex-col justify-between"
        onClick={(e) => e.stopPropagation()}
      >
        <button 
          onClick={onClose}
          type="button"
          aria-label="Close modal"
          className="absolute top-4 right-4 p-2 text-neutral-500 hover:text-neutral-900 transition-colors"
        >
          <span className="text-base font-semibold">✕</span>
        </button>

        {status === 'error' && submissionResult ? (
          <EnquiryFallback text={submissionResult.fallbackText} onRetry={() => setStatus('idle')} />
        ) : status === 'success' && submissionResult ? (
          /* Consolidated Aeonzap Schedule Confirmation */
          <div className="flex flex-col gap-6 py-4">
            <div className="border-b border-neutral-200 pb-4">
              <span className="text-xs uppercase tracking-wider text-emerald-700 font-semibold block mb-1">
                Aeonzap Specification Schedule - Transmitted
              </span>
              <h2 className="text-2xl font-bold text-neutral-900">
                Thank you — we have your list.
              </h2>
              <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
                Your list of {items.length} materials is with Mahaveer Decor World. We’ll get back to you during business hours.
              </p>
            </div>

            <div className="p-5 bg-neutral-50 border border-neutral-200 rounded text-xs flex flex-col gap-3">
              <div className="flex justify-between items-baseline border-b border-neutral-200 pb-2">
                <span className="text-neutral-500 uppercase text-xs">Schedule Reference</span>
                <span className="font-bold text-neutral-900 text-sm font-mono">{submissionResult.referenceId}</span>
              </div>
              <div className="flex justify-between items-baseline border-b border-neutral-200 pb-2">
                <span className="text-neutral-500 uppercase text-xs">Client / Firm</span>
                <span className="text-neutral-900">{name} ({phone})</span>
              </div>
              <div className="flex justify-between items-baseline border-b border-neutral-200 pb-2">
                <span className="text-neutral-500 uppercase text-xs">Specified Items</span>
                <span className="text-neutral-900 font-semibold">{items.length} materials catalogued</span>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-neutral-500 uppercase text-xs">Engine Status</span>
                <span className="text-emerald-700 font-semibold uppercase">Logged to Commercial Pipeline</span>
              </div>
            </div>

            <div className="max-h-40 overflow-y-auto border border-neutral-200 rounded p-3 bg-white">
              <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold block mb-2">
                Included Specimen Codes
              </span>
              <ul className="text-xs flex flex-col gap-1 text-neutral-800">
                {items.map((it, idx) => (
                  <li key={it.id} className="flex justify-between py-0.5 border-b border-neutral-100 last:border-0">
                    <span>{idx + 1}. {it.design_code} - {it.name}</span>
                    <span className="text-neutral-500">{it.category}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 px-4 border border-neutral-300 text-neutral-800 text-xs font-semibold tracking-wider uppercase rounded hover:bg-neutral-50 transition-colors"
              >
                Print Schedule
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  onClose();
                }}
                className="flex-1 py-2.5 px-4 bg-neutral-900 text-white text-xs font-semibold tracking-wider uppercase rounded hover:bg-neutral-800 transition-colors"
              >
                Clear & Return to Catalog
              </button>
            </div>
          </div>
        ) : (
          /* Specification Schedule List & Form */
          <div className="flex flex-col gap-6">
            <div className="border-b border-neutral-200 pb-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
              <div>
                <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold block mb-1">
                  Specification Schedule
                </span>
                <h2 className="text-2xl font-bold text-neutral-900">
                  Consolidated Material Enquiry
                </h2>
              </div>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAll}
                  className="text-xs uppercase tracking-wider text-neutral-600 hover:text-neutral-900 hover:underline self-start font-medium"
                >
                  Clear All ({items.length})
                </button>
              )}
            </div>

            {items.length === 0 ? (
              <div className="p-8 text-center bg-neutral-50 border border-neutral-200 rounded">
                <p className="text-base text-neutral-900 font-medium">
                  Your Specification Schedule is empty.
                </p>
                <p className="text-xs text-neutral-600 mt-1">
                  Browse our architectural surface collection and click &quot;Enquire&quot; to queue swatches into a consolidated quotation.
                </p>
              </div>
            ) : (
              <>
                {/* Material list */}
                <div className="flex flex-col gap-2 max-h-52 overflow-y-auto pr-1">
                  {items.map((item) => (
                    <div 
                      key={item.id}
                      className="p-3 bg-neutral-50 border border-neutral-200 rounded flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.primary_image && (
                          <div className="w-12 h-12 bg-white rounded shrink-0 overflow-hidden border border-neutral-200">
                            <img referrerPolicy="no-referrer" src={item.primary_image} alt={item.name} className="w-full h-full object-cover" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-2">
                            <span className="text-xs font-bold text-neutral-900">{item.design_code}</span>
                            <span className="text-xs uppercase text-neutral-500 truncate">{item.category}</span>
                          </div>
                          <p className="text-xs text-neutral-700 truncate font-medium">{item.name}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        className="text-xs text-neutral-500 hover:text-neutral-900 px-2 py-1 transition-colors"
                        title="Remove from schedule"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>

                {/* Form to submit via Aeonzap Engine */}
                <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 pt-2 border-t border-neutral-200">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                        Architect / Client Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Rahul Mehta"
                        className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                        Contact Phone / WhatsApp *
                      </label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98450 12345"
                        className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                        Firm Email (For Official BOM PDF)
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="specification@studio.in"
                        className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                        Project Site Location
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="e.g. Bengaluru, Koramangala"
                        className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                      Project Notes / Special Core Requirements
                    </label>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Add thickness variations, matching edge-band quantity, or target handover dates..."
                      className="w-full px-3.5 py-2 bg-neutral-50 border border-neutral-300 rounded text-xs text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none resize-none leading-relaxed"
                    />
                  </div>

                  <div className="pt-2 flex items-center justify-between">
                    <span className="text-xs text-neutral-500">
                      Sent securely to Mahaveer Decor World
                    </span>
                    <button
                      type="submit"
                      disabled={status === 'submitting'}
                      className="py-3 px-6 bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold tracking-wider uppercase rounded transition-colors disabled:opacity-50"
                    >
                      {status === 'submitting' ? 'Submitting Schedule...' : `Submit Schedule (${items.length} Materials)`}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
