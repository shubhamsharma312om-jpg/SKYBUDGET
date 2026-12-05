/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Modal, Button, Input, Select, Notification } from '../../../../design-system';
import { createPassenger, updatePassenger } from '../../../../services/travelApiService';
import {
  AIRLINE_OPTIONS,
  CLASS_OPTIONS,
  GENDER_OPTIONS,
  validatePassengerForm,
} from './passengerUtils';

function emptyForm() {
  return {
    full_name: '',
    email: '',
    phone: '',
    gender: '',
    date_of_birth: '',
    preferred_airline: '',
    preferred_class: '',
  };
}

function toInputDate(val) {
  if (!val) return '';
  return String(val).slice(0, 10);
}

export default function PassengerFormModal({
  isOpen,
  onClose,
  initialPassenger = null,
  onSaved,
}) {
  const isEdit = Boolean(initialPassenger?.id);
  const [form, setForm] = useState(emptyForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setFieldErrors({});
    setSubmitError('');
    if (initialPassenger) {
      setForm({
        full_name: initialPassenger.full_name || '',
        email: initialPassenger.email || '',
        phone: initialPassenger.phone || '',
        gender: initialPassenger.gender || '',
        date_of_birth: toInputDate(initialPassenger.date_of_birth),
        preferred_airline: initialPassenger.preferred_airline || '',
        preferred_class: initialPassenger.preferred_class || '',
      });
    } else {
      setForm(emptyForm());
    }
  }, [isOpen, initialPassenger]);

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    const errors = validatePassengerForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const payload = {
      full_name: form.full_name.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      gender: form.gender || null,
      date_of_birth: form.date_of_birth || null,
      preferred_airline: form.preferred_airline || null,
      preferred_class: form.preferred_class || null,
    };

    setSubmitting(true);
    try {
      const saved = isEdit
        ? await updatePassenger(initialPassenger.id, payload)
        : await createPassenger(payload);
      onSaved?.(
        saved,
        isEdit
          ? `Passenger ${saved.passenger_code} (${saved.full_name}) updated in TiDB.`
          : `Passenger ${saved.passenger_code} (${saved.full_name}) registered in TiDB.`
      );
      onClose();
    } catch (err) {
      setSubmitError(err?.message || 'Unable to save passenger record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit Passenger — ${initialPassenger?.passenger_code}` : 'Add New Passenger'}
      subtitle={
        isEdit
          ? 'Update passenger profile, contact info, and flight preferences'
          : 'Only Full Name is required. A unique Passenger ID is automatically generated.'
      }
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {submitError && (
          <Notification variant="error" title="Could not save passenger" message={submitError} />
        )}

        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
            Personal & Contact Details
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Full Name"
              required
              value={form.full_name}
              error={fieldErrors.full_name}
              onChange={(e) => handleFieldChange('full_name', e.target.value)}
              placeholder="e.g. Aarav Mehta"
              className="sm:col-span-2"
            />
            <Input
              label="Email (Optional)"
              type="email"
              value={form.email}
              error={fieldErrors.email}
              onChange={(e) => handleFieldChange('email', e.target.value)}
              placeholder="name@example.com"
            />
            <Input
              label="Phone (Optional)"
              value={form.phone}
              error={fieldErrors.phone}
              onChange={(e) => handleFieldChange('phone', e.target.value)}
              placeholder="+91 98XXXXXXXX"
            />
            <Select
              label="Gender (Optional)"
              value={form.gender}
              onChange={(e) => handleFieldChange('gender', e.target.value)}
              options={GENDER_OPTIONS}
            />
            <Input
              label="Date of Birth (Optional)"
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              value={form.date_of_birth}
              error={fieldErrors.date_of_birth}
              onChange={(e) => handleFieldChange('date_of_birth', e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
            Travel Preferences (Optional)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Preferred Airline"
              value={form.preferred_airline}
              onChange={(e) => handleFieldChange('preferred_airline', e.target.value)}
              options={AIRLINE_OPTIONS}
            />
            <Select
              label="Preferred Class"
              value={form.preferred_class}
              onChange={(e) => handleFieldChange('preferred_class', e.target.value)}
              options={CLASS_OPTIONS}
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-[#E2E8F0]">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={submitting}>
            {isEdit ? 'Save Changes' : 'Register Passenger'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
