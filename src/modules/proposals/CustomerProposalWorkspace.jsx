/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Download,
  Mail,
  Sparkles,
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  AlertCircle,
} from 'lucide-react';
import {
  Button,
  Badge,
  Input,
  Select,
  Textarea,
  Notification,
} from '../../design-system';
import { formatDate } from '../../shared/utilities/formatters';
import {
  createEventProposal,
  fetchEventProposals,
  updateEventProposal,
} from '../../services/proposalsService';
import {
  DEFAULT_PROPOSAL_TERMS,
  PROPOSAL_STATUS_OPTIONS,
  PROPOSAL_TEMPLATES,
  buildDefaultPersonalMessage,
  buildGmailComposeUrl,
  formatProposalInr,
  getDefaultValidUntilDate,
} from './proposalTemplates';
import {
  buildProposalViewModel,
  downloadProposalPdf,
} from './proposalPdfGenerator';
import CustomerProposalPreview from './CustomerProposalPreview';

function getInitialCustomer(event, linkedBooking) {
  const metaContact = event?.planner_metadata?.customer_contact || {};
  const firstPax =
    Array.isArray(event?.passengers) && event.passengers.length > 0
      ? event.passengers[0]
      : Array.isArray(linkedBooking?.passenger_details) &&
        linkedBooking.passenger_details.length > 0
      ? linkedBooking.passenger_details[0]
      : null;

  return {
    name:
      metaContact.organizer_name ||
      linkedBooking?.organizer_name ||
      event?.organizer_name ||
      firstPax?.full_name ||
      'Valued Client',
    email:
      metaContact.organizer_email ||
      linkedBooking?.organizer_email ||
      firstPax?.email ||
      '',
    phone:
      metaContact.organizer_phone ||
      linkedBooking?.organizer_phone ||
      firstPax?.phone ||
      '',
  };
}

export default function CustomerProposalWorkspace({
  event,
  linkedBooking = null,
  initialProposals = null,
  onProposalCreated,
  onProposalUpdated,
  onOpenEventsDirectory,
  onResetWorkflow,
}) {
  const effectivePaymentStatus =
    event?.payment_status ||
    linkedBooking?.payment_status ||
    'Not Paid';
  const isPaidLocked = effectivePaymentStatus === 'Paid' || effectivePaymentStatus === 'Verified Paid';
  const isFailedLocked = effectivePaymentStatus === 'Failed';

  const initialCustomer = useMemo(
    () => getInitialCustomer(event, linkedBooking),
    [event, linkedBooking]
  );

  const [proposals, setProposals] = useState(() =>
    Array.isArray(initialProposals)
      ? initialProposals
      : Array.isArray(event?.proposals)
      ? event.proposals
      : []
  );
  const [selectedProposalId, setSelectedProposalId] = useState('');
  const [loadingProposals, setLoadingProposals] = useState(false);

  const [templateKey, setTemplateKey] = useState('EXECUTIVE');
  const [customerName, setCustomerName] = useState(initialCustomer.name);
  const [customerEmail, setCustomerEmail] = useState(initialCustomer.email);
  const [customerPhone, setCustomerPhone] = useState(initialCustomer.phone);
  const [validUntil, setValidUntil] = useState(() =>
    getDefaultValidUntilDate(event?.departure_date)
  );
  const [proposalStatus, setProposalStatus] = useState('Proposal Generated');
  const [personalMessage, setPersonalMessage] = useState(() =>
    buildDefaultPersonalMessage({
      customerName: initialCustomer.name,
      eventName: event?.event_name,
      sourceCity: event?.source_city,
      destinationCity: event?.destination_city,
      departureDate: event?.departure_date,
      passengerCount: event?.passenger_count || 1,
    })
  );
  const [termsText, setTermsText] = useState(DEFAULT_PROPOSAL_TERMS);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [emailInstruction, setEmailInstruction] = useState(null);

  useEffect(() => {
    if (!event?.id) return;
    let active = true;
    const loadHistory = async () => {
      setLoadingProposals(true);
      try {
        const list = await fetchEventProposals(event.id);
        if (!active) return;
        const arr = Array.isArray(list) ? list : [];
        setProposals(arr);
        if (arr.length > 0) {
          const latest = arr[0];
          setSelectedProposalId(String(latest.id));
          setTemplateKey(latest.template_key || 'EXECUTIVE');
          setCustomerName(latest.customer_name || initialCustomer.name);
          setCustomerEmail(latest.customer_email || initialCustomer.email);
          setCustomerPhone(latest.customer_phone || initialCustomer.phone);
          setValidUntil(latest.valid_until || getDefaultValidUntilDate(event?.departure_date));
          setProposalStatus(
            latest.proposal_status === 'Awaiting Customer Confirmation'
              ? 'Awaiting Customer Confirmation'
              : 'Proposal Generated'
          );
          if (latest.personal_message) setPersonalMessage(latest.personal_message);
          if (latest.terms_and_conditions) setTermsText(latest.terms_and_conditions);
        }
      } catch {
        // Keep passed initialProposals if offline or fallback
      } finally {
        if (active) setLoadingProposals(false);
      }
    };
    loadHistory();
    return () => {
      active = false;
    };
  }, [event?.id, event?.departure_date, initialCustomer.name, initialCustomer.email, initialCustomer.phone]);

  const activeSavedProposal = useMemo(() => {
    if (!proposals.length) return null;
    return proposals.find((p) => String(p.id) === String(selectedProposalId)) || proposals[0];
  }, [proposals, selectedProposalId]);

  const handleSelectSavedProposal = (pid) => {
    setSelectedProposalId(pid);
    const match = proposals.find((p) => String(p.id) === String(pid));
    if (match) {
      setTemplateKey(match.template_key || 'EXECUTIVE');
      setCustomerName(match.customer_name || initialCustomer.name);
      setCustomerEmail(match.customer_email || '');
      setCustomerPhone(match.customer_phone || '');
      setValidUntil(match.valid_until || '');
      setPersonalMessage(match.personal_message || '');
      setTermsText(match.terms_and_conditions || DEFAULT_PROPOSAL_TERMS);
      setProposalStatus(
        match.proposal_status === 'Awaiting Customer Confirmation'
          ? 'Awaiting Customer Confirmation'
          : 'Proposal Generated'
      );
    }
  };

  const mergedEventContext = useMemo(
    () => ({
      ...(event || {}),
      linked_booking: linkedBooking || event?.linked_booking || null,
    }),
    [event, linkedBooking]
  );

  const formOverrides = useMemo(
    () => ({
      template_key: templateKey,
      customer_name: customerName,
      customer_email: customerEmail,
      customer_phone: customerPhone,
      valid_until: validUntil,
      personal_message: personalMessage,
      terms_and_conditions: termsText,
      proposal_status: isPaidLocked ? 'Confirmed / Paid' : proposalStatus,
    }),
    [
      templateKey,
      customerName,
      customerEmail,
      customerPhone,
      validUntil,
      personalMessage,
      termsText,
      proposalStatus,
      isPaidLocked,
    ]
  );

  const handleGenerateProposal = async () => {
    if (!event?.id || saving || isPaidLocked || isFailedLocked) return;
    if (!customerName.trim()) {
      setFeedback({
        variant: 'error',
        title: 'Customer Name Required',
        message: 'Enter the customer or recipient name before generating the proposal.',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    setEmailInstruction(null);
    try {
      const created = await createEventProposal(event.id, {
        template_key: templateKey,
        customer_name: customerName.trim(),
        customer_email: customerEmail.trim() || null,
        customer_phone: customerPhone.trim() || null,
        personal_message: personalMessage.trim() || null,
        valid_until: validUntil || null,
        terms_and_conditions: termsText.trim() || null,
        proposal_status: proposalStatus,
      });

      const nextList = [created, ...proposals];
      setProposals(nextList);
      setSelectedProposalId(String(created.id));
      setFeedback({
        variant: 'success',
        title: `Proposal ${created.proposal_ref} Generated (V${created.version})`,
        message: `Saved in TiDB under Event ${event.event_code}. Payment remains Not Paid — no receipt generated yet.`,
      });
      onProposalCreated?.(created, nextList);
    } catch (err) {
      setFeedback({
        variant: 'error',
        title: 'Unable to Generate Proposal',
        message: err?.message || 'Failed to save Customer Proposal in TiDB.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = () => {
    setFeedback(null);
    try {
      const { filename } = downloadProposalPdf(
        activeSavedProposal,
        mergedEventContext,
        activeSavedProposal ? null : formOverrides
      );
      setFeedback({
        variant: 'success',
        title: 'Proposal PDF Downloaded',
        message: `${filename} has been generated and downloaded (${templateKey.replace('_', ' ')} theme).`,
      });
    } catch (err) {
      setFeedback({
        variant: 'error',
        title: 'PDF Export Error',
        message: err?.message || 'Unable to build Proposal PDF.',
      });
    }
  };

  const handleDownloadWithCurrentEdits = () => {
    setFeedback(null);
    try {
      const { filename } = downloadProposalPdf(
        activeSavedProposal,
        mergedEventContext,
        formOverrides
      );
      return filename;
    } catch (err) {
      setFeedback({
        variant: 'error',
        title: 'PDF Export Error',
        message: err?.message || 'Unable to build Proposal PDF.',
      });
      return null;
    }
  };

  const handleSendViaEmail = async () => {
    setFeedback(null);
    setEmailInstruction(null);

    const emailClean = customerEmail.trim();
    if (!emailClean || !emailClean.includes('@') || !emailClean.split('@')[1]?.includes('.')) {
      setFeedback({
        variant: 'error',
        title: 'Customer Email Required',
        message: 'Enter a valid Customer Email address before opening Gmail Compose.',
      });
      return;
    }

    // 1. Auto-save a proposal version first if none exists yet and event is Not Paid
    let proposalToSend = activeSavedProposal;
    if (!proposalToSend && !isPaidLocked && !isFailedLocked && event?.id) {
      try {
        setSaving(true);
        const created = await createEventProposal(event.id, {
          template_key: templateKey,
          customer_name: customerName.trim() || initialCustomer.name,
          customer_email: emailClean,
          customer_phone: customerPhone.trim() || null,
          personal_message: personalMessage.trim() || null,
          valid_until: validUntil || null,
          terms_and_conditions: termsText.trim() || null,
          proposal_status: 'Awaiting Customer Confirmation',
        });
        proposalToSend = created;
        setProposals((prev) => [created, ...prev]);
        setSelectedProposalId(String(created.id));
        setProposalStatus('Awaiting Customer Confirmation');
        onProposalCreated?.(created, [created, ...proposals]);
      } catch (err) {
        setFeedback({
          variant: 'error',
          title: 'Could Not Save Proposal Before Email',
          message: err?.message || 'Failed to save proposal record.',
        });
        setSaving(false);
        return;
      } finally {
        setSaving(false);
      }
    } else if (
      proposalToSend &&
      !isPaidLocked &&
      proposalToSend.proposal_status !== 'Awaiting Customer Confirmation'
    ) {
      try {
        const updated = await updateEventProposal(event.id, proposalToSend.id, {
          proposal_status: 'Awaiting Customer Confirmation',
          customer_email: emailClean,
        });
        proposalToSend = updated;
        setProposals((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        setProposalStatus('Awaiting Customer Confirmation');
        onProposalUpdated?.(updated);
      } catch {
        // Non-blocking status sync
      }
    }

    // 2. Download the formatted PDF locally so event manager can attach it cleanly
    const { filename, viewModel } = downloadProposalPdf(
      proposalToSend,
      mergedEventContext,
      proposalToSend ? null : formOverrides
    );

    // 3. Open Gmail Compose in new tab pre-populated cleanly
    const gmailUrl = buildGmailComposeUrl({
      customerEmail: emailClean,
      customerName: customerName.trim() || viewModel.customer.name,
      proposalRef: viewModel.proposalRef,
      eventName: viewModel.event.eventName,
      sourceCity: viewModel.event.sourceCity,
      destinationCity: viewModel.event.destinationCity,
      departureDate: viewModel.event.departureDate,
      passengerCount: viewModel.event.passengerCount,
      airline: viewModel.flight.airline,
      flightNumber: viewModel.flight.flightNumber,
      quotedTotalInr: viewModel.fare.quotedTotal,
      validUntil: viewModel.validUntil,
      personalMessage,
    });
    window.open(gmailUrl, '_blank', 'noopener,noreferrer');

    setEmailInstruction({
      filename,
      email: emailClean,
      gmailUrl,
      proposalRef: viewModel.proposalRef,
    });
  };

  if (!event) return null;

  const liveVm = buildProposalViewModel(
    activeSavedProposal,
    mergedEventContext,
    isPaidLocked ? null : formOverrides
  );

  return (
    <div className="space-y-5">
      {/* Top Status Banner */}
      <div className="rounded-xl border border-[#CBD5E1] bg-gradient-to-r from-[#142B4A] via-[#1E3A5F] to-[#1D4ED8] text-[#FFFFFF] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="neutral" size="sm">
              {event.event_code}
            </Badge>
            <Badge variant={isPaidLocked ? 'success' : 'warning'} size="sm">
              Payment: {effectivePaymentStatus}
            </Badge>
            <Badge variant="info" size="sm">
              {activeSavedProposal
                ? `${activeSavedProposal.proposal_ref} · ${activeSavedProposal.proposal_status}`
                : 'Ready to Generate Proposal'}
            </Badge>
          </div>
          <h3 className="text-base font-extrabold">
            Customer Proposal Generator — {event.event_name}
          </h3>
          <p className="text-xs text-[#BFDBFE]">
            {event.source_city} → {event.destination_city} ·{' '}
            {formatDate(event.departure_date)} · {event.passenger_count} Passenger(s) · Quoted:{' '}
            <strong className="text-[#FFFFFF]">
              {formatProposalInr(liveVm.fare.quotedTotal)}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {typeof onOpenEventsDirectory === 'function' && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onOpenEventsDirectory}
            >
              Open Events Module
            </Button>
          )}
          {typeof onResetWorkflow === 'function' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="bg-[#FFFFFF] text-[#142B4A] border-[#FFFFFF]"
              onClick={onResetWorkflow}
            >
              Plan Another
            </Button>
          )}
        </div>
      </div>

      {isPaidLocked && (
        <Notification
          variant="info"
          title="Historical Proposal Archive (Event Already Settled / Paid)"
          message="Payment for this event is already Paid. Existing proposals remain preserved for historical reference, while official financial documents should use the Payment Receipt in Events or My Bookings."
        />
      )}

      {isFailedLocked && (
        <Notification
          variant="error"
          title="Payment Failed Status"
          message="Proposals cannot be generated for events with Payment Failed status."
        />
      )}

      {feedback && (
        <Notification
          variant={feedback.variant}
          title={feedback.title}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      {emailInstruction && (
        <div className="rounded-xl border border-[#2563EB]/30 bg-[#EFF6FF] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#1E3A8A]">
          <div className="space-y-1">
            <p className="font-bold flex items-center gap-1.5 text-sm">
              <CheckCircle2 className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
              PDF Downloaded &amp; Gmail Compose Opened
            </p>
            <p>
              Downloaded <strong>{emailInstruction.filename}</strong> to your computer and opened a
              pre-filled email to <strong>{emailInstruction.email}</strong>. Because Gmail web compose
              cannot auto-attach local files via URL, please attach the downloaded PDF in Gmail before
              clicking Send.
            </p>
          </div>
          <a
            href={emailInstruction.gmailUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2563EB] text-[#FFFFFF] font-semibold shrink-0 hover:bg-[#1D4ED8] transition-colors"
          >
            Re-open Gmail
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Controls & Proposal Configuration */}
        <div className="xl:col-span-5 space-y-4 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4">
          {/* Proposal Version History Selector */}
          {proposals.length > 0 && (
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#142B4A]">
                <span className="inline-flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  Saved Proposal Versions ({proposals.length})
                </span>
                {loadingProposals && <Clock className="w-3.5 h-3.5 text-[#64748B]" />}
              </div>
              <Select
                value={selectedProposalId}
                onChange={(e) => handleSelectSavedProposal(e.target.value)}
                options={proposals.map((p) => ({
                  value: String(p.id),
                  label: `${p.proposal_ref} (v${p.version}) · ${p.template_key.replace('_', ' ')} · ${p.proposal_status}`,
                }))}
              />
            </div>
          )}

          {/* 3 Visual Proposal Templates */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#142B4A]">
              Choose Proposal Template
            </label>
            <div className="grid grid-cols-1 gap-2">
              {PROPOSAL_TEMPLATES.map((tpl) => {
                const selected = templateKey === tpl.key;
                return (
                  <button
                    key={tpl.key}
                    type="button"
                    disabled={isPaidLocked}
                    onClick={() => setTemplateKey(tpl.key)}
                    className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer flex items-center gap-3 ${
                      selected
                        ? 'border-[#2563EB] bg-[#EFF6FF]/60 ring-2 ring-[#2563EB]/20'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F8FAFC]'
                    } ${isPaidLocked ? 'opacity-60 cursor-not-allowed' : ''}`}
                  >
                    <div
                      className={`w-12 h-10 rounded-lg bg-gradient-to-br ${tpl.previewAccent} shrink-0 border border-[#FFFFFF]/30 shadow-xs`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#142B4A]">
                          {tpl.label}
                        </span>
                        {selected && (
                          <Badge variant="info" size="sm">
                            Selected
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-[#64748B] truncate">{tpl.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Customer Contact Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Customer / Recipient Name"
              required
              disabled={isPaidLocked}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Recipient Full Name"
            />
            <Input
              label="Customer Email (For Gmail)"
              type="email"
              disabled={isPaidLocked}
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="client@company.com"
            />
            <Input
              label="Customer Phone"
              disabled={isPaidLocked}
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="+91 ..."
            />
            <Input
              label="Proposal Valid Until"
              type="date"
              disabled={isPaidLocked}
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
            />
          </div>

          {!isPaidLocked && (
            <Select
              label="Proposal Tracking Status"
              value={proposalStatus}
              onChange={(e) => setProposalStatus(e.target.value)}
              options={PROPOSAL_STATUS_OPTIONS}
            />
          )}

          <Textarea
            label="Personal Message"
            rows={4}
            disabled={isPaidLocked}
            value={personalMessage}
            onChange={(e) => setPersonalMessage(e.target.value)}
            placeholder="Write a personalized note to the customer..."
          />

          <Textarea
            label="Terms & Conditions"
            rows={3}
            disabled={isPaidLocked}
            value={termsText}
            onChange={(e) => setTermsText(e.target.value)}
          />

          {/* Action Buttons */}
          <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0]">
            {!isPaidLocked && !isFailedLocked && (
              <Button
                type="button"
                variant="primary"
                size="lg"
                fullWidth
                icon={Sparkles}
                loading={saving}
                onClick={handleGenerateProposal}
              >
                {proposals.length > 0
                  ? `GENERATE CUSTOMER PROPOSAL (V${proposals.length + 1})`
                  : 'GENERATE CUSTOMER PROPOSAL'}
              </Button>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Button
                type="button"
                variant="secondary"
                size="md"
                icon={Download}
                onClick={
                  activeSavedProposal ? handleDownloadPdf : handleDownloadWithCurrentEdits
                }
              >
                Download Proposal PDF
              </Button>
              <Button
                type="button"
                variant="outline"
                size="md"
                icon={Mail}
                disabled={isFailedLocked}
                onClick={handleSendViaEmail}
              >
                Send via Email (Gmail)
              </Button>
            </div>

            {!activeSavedProposal && !isPaidLocked && (
              <p className="text-[11px] text-[#64748B] flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#D97706]" aria-hidden="true" />
                <span>
                  Click <strong>GENERATE CUSTOMER PROPOSAL</strong> to archive an immutable snapshot in TiDB Events history. You can still preview or download PDF anytime.
                </span>
              </p>
            )}
          </div>
        </div>

        {/* Right: Interactive Live Multi-Page Proposal Preview */}
        <div className="xl:col-span-7">
          <CustomerProposalPreview
            proposal={activeSavedProposal}
            event={mergedEventContext}
            formOverrides={isPaidLocked ? null : formOverrides}
          />
        </div>
      </div>
    </div>
  );
}
