import React, { useState } from 'react';
import { EnquiryFallback } from './EnquiryFallback';
import { submitAeonzapEnquiry, type EnquirySubmissionResult } from '../lib/aeonzap';

export const ContactSection: React.FC = () => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [firmName, setFirmName] = useState('');
  const [requirement, setRequirement] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<EnquirySubmissionResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const res = await submitAeonzapEnquiry({
        customer_name: `${name}${firmName ? ` (${firmName})` : ''}`,
        customer_phone: phone,
        customer_email: email || undefined,
        message: requirement || 'Trade sample catalogue and commercial price list requested.',
        lead_type: 'trade_general',
      });
      setSubmissionResult(res);
    } catch (err) {
      console.error('Contact lead submission notice:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contact" className="py-16 sm:py-24 border-b border-neutral-200 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="max-w-2xl mb-12 sm:mb-16">
          <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold block mb-2">
            Commercial Desk and Warehousing
          </span>
          <h2 className="text-2xl sm:text-3xl md:text-4xl text-neutral-900 font-bold tracking-tight">
            Trade Specification & Location
          </h2>
          <p className="text-sm text-neutral-600 mt-3 leading-relaxed">
            Direct your architectural material inquiries, sample requests, lot reservations, and volume trade quotations to our Bengaluru warehouse.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14">
          
          {/* Left Column: Direct Warehouse & Corporate Identification */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="bg-neutral-50 p-6 sm:p-8 border border-neutral-200 rounded-md shadow-sm flex flex-col gap-6">
              
              <div>
                <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold block mb-1">
                  Established 1998, Bengaluru
                </span>
                <h3 className="text-xl font-bold text-neutral-900">
                  Mahaveer Decor World
                </h3>
                <p className="text-xs text-neutral-600 mt-0.5">
                  Proprietor: <strong className="text-neutral-900 font-semibold">Nikesh Jain</strong>
                </p>
              </div>

              {/* Address Block */}
              <div className="pt-4 border-t border-neutral-200">
                <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold block mb-1">
                  Godown and Logistics Address
                </span>
                <p className="text-xs text-neutral-700 leading-relaxed">
                  No. 18/1, Godown No. 2, Sunder Industrial Estate, New Timber Yard Layout, Mysore Road, Urban, Sudhama Nagar, Bengaluru, Karnataka, India - 560026
                </p>
                <a
                  href="https://maps.app.goo.gl/bGc3YFm2K21M5ajb8"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block text-xs text-neutral-900 font-semibold hover:underline mt-2 tracking-wide"
                >
                  View on Google Maps
                </a>
              </div>

              {/* Phone & Communications */}
              <div className="pt-4 border-t border-neutral-200">
                <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold block mb-1">
                  Trade Inquiries and Telephones
                </span>
                <div className="flex flex-col gap-1 text-xs text-neutral-900">
                  <a href="tel:9845236513" className="hover:text-neutral-600 transition-colors">
                    +91 98452 36513 (Nikesh Jain)
                  </a>
                  <a href="tel:9448142216" className="hover:text-neutral-600 transition-colors">
                    +91 94481 42216 (Trade Desk)
                  </a>
                </div>
              </div>

              {/* Official Emails */}
              <div className="pt-4 border-t border-neutral-200">
                <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold block mb-1">
                  Official Trade Correspondence
                </span>
                <div className="flex flex-col gap-1 text-xs text-neutral-900">
                  <a href="mailto:mahaveerdecorworld@gmail.com" className="hover:text-neutral-600 transition-colors">
                    mahaveerdecorworld@gmail.com
                  </a>
                  <a href="mailto:royaloutletdecor@gmail.com" className="hover:text-neutral-600 transition-colors">
                    royaloutletdecor@gmail.com
                  </a>
                </div>
              </div>

              {/* Warehouse Hours */}
              <div className="pt-4 border-t border-neutral-200 text-xs text-neutral-600">
                <span>Working Hours: </span>
                <span className="text-neutral-900 font-medium">Monday - Saturday: 09:30 AM - 07:30 PM</span>
              </div>
            </div>
          </div>

          {/* Right Column: Official Aeonzap Lead & Specification Dispatch Form */}
          <div className="lg:col-span-7">
            <div className="bg-white p-6 sm:p-8 border border-neutral-200 rounded-md shadow-sm">
              {submissionResult && !submissionResult.ok ? (
                <EnquiryFallback text={submissionResult.fallbackText} onRetry={() => setSubmissionResult(null)} />
              ) : submissionResult ? (
                <div className="flex flex-col gap-5 py-4">
                  <div className="border-b border-neutral-200 pb-4">
                    <span className="text-xs uppercase tracking-wider text-emerald-700 font-semibold block mb-1">
                      Enquiry received
                    </span>
                    <h3 className="text-2xl font-bold text-neutral-900">
                      Enquiry Successfully Received
                    </h3>
                    <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
                      Mahaveer Decor World has your request and will get back to you during business hours (Mon–Sat, 9:30 am – 7:30 pm).
                    </p>
                  </div>

                  <div className="p-4 bg-neutral-50 border border-neutral-200 rounded text-xs flex flex-col gap-2">
                    <div className="flex justify-between items-baseline">
                      <span className="text-neutral-500 uppercase text-xs">Reference Number</span>
                      <span className="font-bold text-neutral-900">{submissionResult.referenceId}</span>
                    </div>
                    <div className="flex justify-between items-baseline">
                      <span className="text-neutral-500 uppercase text-xs">Recorded Contact</span>
                      <span className="text-neutral-900">{phone}</span>
                    </div>
                    <div className="flex justify-between items-baseline">
                      <span className="text-neutral-500 uppercase text-xs">Transmission Status</span>
                      <span className="text-emerald-700 font-semibold uppercase">Logged to Aeonzap CRM</span>
                    </div>
                  </div>

                  <p className="text-xs text-neutral-600 leading-relaxed">
                    Our wholesale representative will inspect inventory lots at the Sunder Industrial Estate warehouse and respond promptly.
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      setSubmissionResult(null);
                      setName('');
                      setPhone('');
                      setEmail('');
                      setFirmName('');
                      setRequirement('');
                    }}
                    className="self-start py-2.5 px-5 bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold uppercase tracking-wider rounded transition-colors"
                  >
                    Submit Another Request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                  <div>
                    <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold block mb-1">
                      Direct Trade Portal
                    </span>
                    <h3 className="text-xl sm:text-2xl font-bold text-neutral-900">
                      Dispatch Trade Inquiry or Sample Request
                    </h3>
                    <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
                      Submit project requirements for architectural volume pricing, sample swatches, or technical datasheets.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-2">
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                        Contact Person Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Vikram Rao"
                        className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                        Architectural Practice / Firm Name
                      </label>
                      <input
                        type="text"
                        value={firmName}
                        onChange={(e) => setFirmName(e.target.value)}
                        placeholder="e.g. Rao Architecture Studio"
                        className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                        Telephone / WhatsApp *
                      </label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98450 00000"
                        className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                        Official Work Email
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="vikram@studiomail.com"
                        className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-wider text-neutral-600 font-medium mb-1">
                      Material Specification Details / Estimated Quantity *
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={requirement}
                      onChange={(e) => setRequirement(e.target.value)}
                      placeholder="Specify material codes (e.g. Mantra Lam ML-8356, Mystic 3D MN-33, Rattanex Cane Webbing), thickness grades, and approximate project volume..."
                      className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-300 rounded text-xs text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none resize-none leading-relaxed"
                    />
                  </div>

                  <div className="pt-2 border-t border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-xs text-neutral-500">
                      Direct transmission to Mahaveer Decor World trade CRM
                    </span>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="py-3 px-6 bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold uppercase tracking-wider rounded transition-colors disabled:opacity-50"
                    >
                      {submitting ? 'Transmitting...' : 'Dispatch Trade Enquiry'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

        </div>

      </div>
    </section>
  );
};
