/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useId } from 'react';
import { Search } from 'lucide-react';

const BASE_INPUT_CLASSES =
  'w-full rounded-lg border bg-[#FFFFFF] text-sm text-[#172033] placeholder-[#64748B]/70 transition-colors duration-150 focus:outline-none focus:ring-2 disabled:bg-[#F6F8FC] disabled:text-[#64748B] disabled:cursor-not-allowed';

const NORMAL_BORDER_CLASSES =
  'border-[#E2E8F0] hover:border-[#CBD5E1] focus:border-[#2563EB] focus:ring-[#2563EB]/20';

const ERROR_BORDER_CLASSES =
  'border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20';

export function FieldLabel({ htmlFor, label, required }) {
  if (!label) return null;
  return (
    <label
      htmlFor={htmlFor}
      className="block text-xs font-semibold text-[#172033] mb-1.5"
    >
      {label}
      {required && (
        <span className="text-[#DC2626] ml-0.5" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}

export function FieldFeedback({ id, error, helperText }) {
  if (error) {
    return (
      <p id={id} role="alert" className="mt-1.5 text-xs text-[#DC2626] font-medium">
        {error}
      </p>
    );
  }
  if (helperText) {
    return (
      <p id={id} className="mt-1.5 text-xs text-[#64748B]">
        {helperText}
      </p>
    );
  }
  return null;
}

export default function Input({
  id,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  error,
  helperText,
  required = false,
  disabled = false,
  icon: LeftIcon,
  rightElement,
  size = 'md',
  className = '',
  inputClassName = '',
  ...rest
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const feedbackId = `${inputId}-feedback`;
  const isSearch = type === 'search';
  const LeadingIcon = LeftIcon || (isSearch ? Search : null);
  const sizePadding = size === 'sm' ? 'py-1.5 text-xs' : size === 'lg' ? 'py-2.5 text-sm' : 'py-2 text-sm';

  return (
    <div className={`w-full ${className}`}>
      <FieldLabel htmlFor={inputId} label={label} required={required} />
      <div className="relative">
        {LeadingIcon && (
          <LeadingIcon
            className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
        )}
        <input
          id={inputId}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error || helperText ? feedbackId : undefined}
          className={`${BASE_INPUT_CLASSES} ${
            error ? ERROR_BORDER_CLASSES : NORMAL_BORDER_CLASSES
          } ${sizePadding} ${LeadingIcon ? 'pl-9' : 'px-3'} ${
            rightElement ? 'pr-10' : 'pr-3'
          } ${inputClassName}`}
          {...rest}
        />
        {rightElement && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center">
            {rightElement}
          </div>
        )}
      </div>
      <FieldFeedback id={feedbackId} error={error} helperText={helperText} />
    </div>
  );
}

export function Select({
  id,
  label,
  value,
  onChange,
  options = [],
  placeholder,
  error,
  helperText,
  required = false,
  disabled = false,
  size = 'md',
  className = '',
  selectClassName = '',
  children,
  ...rest
}) {
  const generatedId = useId();
  const selectId = id || generatedId;
  const feedbackId = `${selectId}-feedback`;
  const sizePadding = size === 'sm' ? 'py-1.5 text-xs' : size === 'lg' ? 'py-2.5 text-sm' : 'py-2 text-sm';

  return (
    <div className={`w-full ${className}`}>
      <FieldLabel htmlFor={selectId} label={label} required={required} />
      <select
        id={selectId}
        value={value}
        onChange={onChange}
        required={required}
        disabled={disabled}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error || helperText ? feedbackId : undefined}
        className={`${BASE_INPUT_CLASSES} ${
          error ? ERROR_BORDER_CLASSES : NORMAL_BORDER_CLASSES
        } ${sizePadding} px-3 ${selectClassName}`}
        {...rest}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {children ||
          options.map((opt) => {
            const optValue = typeof opt === 'object' ? opt.value : opt;
            const optLabel = typeof opt === 'object' ? opt.label : opt;
            const optDisabled = typeof opt === 'object' ? Boolean(opt.disabled) : false;
            return (
              <option key={String(optValue)} value={optValue} disabled={optDisabled}>
                {optLabel}
              </option>
            );
          })}
      </select>
      <FieldFeedback id={feedbackId} error={error} helperText={helperText} />
    </div>
  );
}

export function Textarea({
  id,
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
  error,
  helperText,
  required = false,
  disabled = false,
  className = '',
  textareaClassName = '',
  ...rest
}) {
  const generatedId = useId();
  const textareaId = id || generatedId;
  const feedbackId = `${textareaId}-feedback`;

  return (
    <div className={`w-full ${className}`}>
      <FieldLabel htmlFor={textareaId} label={label} required={required} />
      <textarea
        id={textareaId}
        rows={rows}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error || helperText ? feedbackId : undefined}
        className={`${BASE_INPUT_CLASSES} ${
          error ? ERROR_BORDER_CLASSES : NORMAL_BORDER_CLASSES
        } px-3 py-2 ${textareaClassName}`}
        {...rest}
      />
      <FieldFeedback id={feedbackId} error={error} helperText={helperText} />
    </div>
  );
}
