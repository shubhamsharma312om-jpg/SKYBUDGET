/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  onClick,
  type = 'button',
  disabled = false,
  className = '',
  icon: Icon
}) {
  let baseStyles = 'inline-flex items-center justify-center font-medium transition-colors rounded-lg focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-55 disabled:cursor-not-allowed';
  
  let variantStyles = {
    primary: 'bg-[#2675F5] hover:bg-[#1d61d1] text-white focus:ring-[#2675F5]',
    secondary: 'bg-[#E6ECF3] hover:bg-[#d8e2ee] text-[#172B45] focus:ring-[#CBD5E1]',
    outline: 'border border-[#E6ECF3] bg-white hover:bg-[#F4F7FB] text-[#172B45] focus:ring-[#2675F5]',
    danger: 'bg-[#E05252] hover:bg-[#c94444] text-white focus:ring-[#E05252]',
    success: 'bg-[#16A36A] hover:bg-[#138e5c] text-white focus:ring-[#16A36A]'
  };

  let sizeStyles = {
    sm: 'text-xs px-3 py-1.5 gap-1.5',
    md: 'text-sm px-4 py-2 gap-2',
    lg: 'text-base px-5 py-2.5 gap-2.5'
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
    >
      {Icon && <Icon className={size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-5 h-5' : 'w-4 h-4'} />}
      {children}
    </button>
  );
}
