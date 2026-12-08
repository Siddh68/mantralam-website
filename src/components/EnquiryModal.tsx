import React, { useState } from 'react';
import type { Product } from '../types';
import { EnquiryFallback } from './EnquiryFallback';
import { submitAeonzapEnquiry, type EnquirySubmissionResult } from '../lib/aeonzap';
import { hasPrice } from '../lib/price';

interface EnquiryModalProps {
  product: Product | null;
  onClose: () => void;
}

export const EnquiryModal: React.FC<EnquiryModalProps> = ({ product, onClose }) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [submissionResult, setSubmissionResult] = useState<EnquirySubmissionResult | null>(null);

  if (!product) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');

    try {
      const result = await submitAeonzapEnquiry({
        customer_name: name,
        customer_phone: phone,
        customer_email: email || undefined,
        product_id: product.id,
        product_slug: product.slug,
        product_code: product.design_code,
        product_name: product.name,
        project_location: city || undefined,
        message: `${hasPrice(product) ? '' : 'Request: price (no price listed on website)\n'}${quantity ? `Estimated Quantity: ${quantity}\n` : ''}${notes ? `Notes: ${notes}` : ''}`,
        lead_type: 'single_product',
      });

      setSubmissionResult(result);
      setStatus(result.ok ? 'success' : 'error');
    } catch (err) {
      console.error('Enquiry dispatch error:', err);
      setStatus('error');
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70"
      onClick={onClose}
    >
      <div 
        className="relative w-full max-w-xl bg-white border border-neutral-200 rounded-lg shadow-2xl p-6 sm:p-10 text-neutral-900 max-h-[92dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button 
          onClick={onClose}
          type="button"
          aria-label="Close form"
          className="absolute top-4 right-4 p-2 text-neutral-500 hover:text-neutral-900 transition-colors"
        >
          <span className="text-base font-semibold">✕</span>
        </button>

        {status === 'error' && submissionResult ? (
          <EnquiryFallback text={submissionResult.fallbackText} onRetry={() => setStatus('idle')} />
        ) : status === 'success' && submissionResult ? (
          /* Aeonzap Specification Lead Confirmation */
          <div className="flex flex-col gap-6 py-4">
            <div className="border-b border-neutral-200 pb-4">
              <span className="text-xs uppercase tracking-wider text-emerald-700 font-semibold block mb-1">
                Enquiry received
              </span>
              <h2 className="text-2xl font-bold text-neutral-900">
                Thank you — we have your enquiry.
              </h2>
              <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
                Our team at Mahaveer Decor World will get back to you during business hours (Mon–Sat, 9:30 am – 7:30 pm).
              </p>
            </div>

            {/* Official Lead Record Ticket */}
            <div className="p-5 bg-neutral-50 border border-neutral-200 rounded text-xs flex flex-col gap-3">
              <div className="flex justify-between items-baseline border-b border-neutral-200 pb-2">
                <span className="text-neutral-500 uppercase text-xs">Lead Reference ID</span>
                <span className="font-bold text-neutral-900 text-sm font-mono">{submissionResult.referenceId}</span>
              </div>
              <div className="flex justify-between items-baseline border-b border-neutral-200 pb-2">
                <span className="text-neutral-500 uppercase text-xs">Material</span>
                <span className="text-neutral-900 font-semibold">{product.design_code}, {product.name}</span>
              </div>
              <div className="flex justify-between items-baseline border-b border-neutral-200 pb-2">
                <span className="text-neutral-500 uppercase text-xs">Registered Contact</span>
                <span className="text-neutral-900">{phone}</span>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-neutral-500 uppercase text-xs">Status</span>
                <span className="text-emerald-700 font-semibold uppercase">Pending Commercial Review</span>
              </div>
            </div>

            <p className="text-xs text-neutral-600 leading-relaxed">
              Our trade manager will review lot availability, thickness grades, and architectural contractor pricing, then reach out to you directly.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 px-4 border border-neutral-300 text-neutral-800 text-xs font-semibold tracking-wider uppercase rounded hover:bg-neutral-50 transition-colors"
              >
                Print Specification Sheet
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 px-4 bg-neutral-900 text-white text-xs font-semibold tracking-wider uppercase rounded hover:bg-neutral-800 transition-colors"
              >
                Return to Gallery
              </button>
            </div>
          </div>
        ) : (
          /* Specification Submission Form */
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div>
              <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold block mb-1">
                Specification Desk
              </span>
              <h2 className="text-2xl font-bold text-neutral-900">
                Request Architectural Specification
              </h2>
              <p className="text-xs text-neutral-600 mt-1">
                Material: <strong className="font-semibold text-neutral-900">{product.design_code}, {product.name}</strong>
              </p>
            </div>

            <div className="flex flex-col gap-3.5">
              <div>
                <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                  Full Name / Architectural Practice *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Priya Sharma or Studio Form"
                  className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                    Contact Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                    Firm Email (For Formal Quotation)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="architect@studio.in"
                    className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                    Project Location / City
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Bengaluru (Indiranagar)"
                    className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                    Estimated Volume / Sheets
                  </label>
                  <input
                    type="text"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="e.g. 15 sheets (or 1 sample piece)"
                    className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                  Project Notes & Delivery Requirements
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Mention site timelines, core substrate requirements (BWP plywood/MDF), or matching edge-band strips..."
                  className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none resize-none leading-relaxed"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-neutral-200 flex items-center justify-between">
              <span className="text-xs text-neutral-500">
                Sent securely to Mahaveer Decor World
              </span>
              <button
                type="submit"
                disabled={status === 'submitting'}
                className="py-3 px-6 bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold tracking-wider uppercase rounded transition-colors disabled:opacity-50"
              >
                {status === 'submitting' ? 'Transmitting Specification...' : 'Transmit Enquiry'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
