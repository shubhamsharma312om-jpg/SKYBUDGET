/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const GENDER_OPTIONS = [
  { value: '', label: 'Prefer not to specify' },
  { value: 'Female', label: 'Female' },
  { value: 'Male', label: 'Male' },
  { value: 'Non-binary', label: 'Non-binary' },
  { value: 'Other', label: 'Other' },
];

export const AIRLINE_OPTIONS = [
  { value: '', label: 'No Preference' },
  { value: 'Vistara', label: 'Vistara' },
  { value: 'Indigo', label: 'IndiGo' },
  { value: 'Air_India', label: 'Air India' },
  { value: 'AirAsia', label: 'AirAsia' },
  { value: 'SpiceJet', label: 'SpiceJet' },
  { value: 'GO_FIRST', label: 'GO FIRST' },
];

export const CLASS_OPTIONS = [
  { value: '', label: 'Any Class' },
  { value: 'Economy', label: 'Economy' },
  { value: 'Business', label: 'Business' },
];

export const PARTICIPATION_FILTER_OPTIONS = [
  { value: '', label: 'All Participation' },
  { value: 'assigned', label: 'Assigned to Events' },
  { value: 'unassigned', label: 'Unassigned' },
  { value: 'individual', label: 'Individual Travellers' },
  { value: 'group', label: 'Group Event Participants' },
];

export function formatAirlineLabel(code) {
  if (!code) return 'No Preference';
  const match = AIRLINE_OPTIONS.find((opt) => opt.value === code);
  return match ? match.label : code;
}

export function getEventStatusVariant(status) {
  const normalized = String(status || 'Planned').trim().toLowerCase();
  switch (normalized) {
    case 'confirmed':
      return 'success';
    case 'ongoing':
      return 'warning';
    case 'completed':
      return 'neutral';
    case 'cancelled':
      return 'error';
    case 'planned':
    case 'upcoming':
    default:
      return 'info';
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS_RE = /^[+\d\s().-]+$/;

export function validatePassengerForm(form) {
  const errors = {};
  const fullName = String(form.full_name || '').trim();
  if (!fullName) {
    errors.full_name = 'Full name is required.';
  } else if (fullName.length > 150) {
    errors.full_name = 'Full name cannot exceed 150 characters.';
  }

  const email = String(form.email || '').trim();
  if (email && !EMAIL_RE.test(email)) {
    errors.email = 'Enter a valid email address (e.g. name@example.com).';
  }

  const phone = String(form.phone || '').trim();
  if (phone) {
    const digitsOnly = phone.replace(/\D/g, '');
    if (!PHONE_CHARS_RE.test(phone) || digitsOnly.length < 7 || digitsOnly.length > 15) {
      errors.phone = 'Phone number must contain 7 to 15 digits.';
    }
  }

  const dob = String(form.date_of_birth || '').trim();
  if (dob) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
      errors.date_of_birth = 'Date of birth must be YYYY-MM-DD.';
    } else {
      const parsed = new Date(`${dob}T00:00:00Z`);
      const todayIso = new Date().toISOString().slice(0, 10);
      if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== dob) {
        errors.date_of_birth = 'Enter a valid calendar date.';
      } else if (dob > todayIso) {
        errors.date_of_birth = 'Date of birth cannot be in the future.';
      } else if (dob < '1900-01-01') {
        errors.date_of_birth = 'Date of birth must be on or after 1900-01-01.';
      }
    }
  }

  return errors;
}
