/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';

/**
 * Pure-JS Byte-mode QR Code matrix generator (QR Version 4-L, 33x33 modules).
 * Encodes up to 78 UTF-8 bytes directly from the SKYBUDGET booking verification payload.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(dataBytes, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Array(dataBytes.length + ecLen).fill(0);
  for (let i = 0; i < dataBytes.length; i++) res[i] = dataBytes[i];
  for (let i = 0; i < dataBytes.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(dataBytes.length);
}

const V4_SIZE = 33;
const V4_DATA_CODEWORDS = 80;
const V4_EC_CODEWORDS = 20;

function encodeBytesV4L(text) {
  const bytes = new TextEncoder().encode(text).slice(0, 78);
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = V4_DATA_CODEWORDS * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    codewords.push(byte);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (codewords.length < V4_DATA_CODEWORDS) {
    codewords.push(padBytes[padIdx % 2]);
    padIdx++;
  }

  const ec = rsRemainder(codewords, V4_EC_CODEWORDS);
  const allCodewords = [...codewords, ...ec];
  const allBits = [];
  for (const cw of allCodewords) {
    for (let b = 7; b >= 0; b--) {
      allBits.push((cw >>> b) & 1);
    }
  }
  for (let i = 0; i < 7; i++) allBits.push(0);
  return allBits;
}

export function createQrMatrixV4(text) {
  const size = V4_SIZE;
  const grid = Array.from({ length: size }, () => new Array(size).fill(0));
  const reserved = Array.from({ length: size }, () => new Array(size).fill(false));

  const setModule = (r, c, val, lock = true) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    grid[r][c] = val ? 1 : 0;
    if (lock) reserved[r][c] = true;
  };

  const placeFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const inSeparator = dr === -1 || dr === 7 || dc === -1 || dc === 7;
        const onOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const onInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setModule(r, c, !inSeparator && (onOuter || onInner), true);
      }
    }
  };

  const placeAlignment = (centerR, centerC) => {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const isDark = Math.max(Math.abs(dr), Math.abs(dc)) === 2 || (dr === 0 && dc === 0);
        setModule(centerR + dr, centerC + dc, isDark, true);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);
  placeAlignment(26, 26);

  for (let i = 8; i < size - 8; i++) {
    setModule(6, i, i % 2 === 0, true);
    setModule(i, 6, i % 2 === 0, true);
  }

  setModule(size - 8, 8, true, true);

  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = true;
    if (i < 7) reserved[size - 1 - i][8] = true;
  }

  const bitStream = encodeBytesV4L(text);
  let bitIdx = 0;
  let goingUp = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = goingUp ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!reserved[r][c]) {
          const rawBit = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
          const masked = ((r + c) % 2 === 0 ? 1 : 0) ^ rawBit;
          grid[r][c] = masked;
        }
      }
    }
    goingUp = !goingUp;
  }

  const formatStr = '111011111000100';
  for (let i = 0; i < 15; i++) {
    const bit = formatStr[i] === '1';
    if (i < 6) {
      setModule(8, i, bit, true);
    } else if (i < 8) {
      setModule(8, i + 1, bit, true);
    } else {
      setModule(8, size - 15 + i, bit, true);
    }

    if (i < 8) {
      setModule(size - 1 - i, 8, bit, true);
    } else if (i < 9) {
      setModule(15 - i, 8, bit, true);
    } else {
      setModule(14 - i, 8, bit, true);
    }
  }

  return grid;
}

export default function BookingQrCode({
  value,
  bookingStatus = 'Pending Payment',
  paymentStatus = 'Not Paid',
  isPaymentVerified = false,
  qrMode = 'booking_ref', // 'booking_ref' | 'upi_payment'
  size = 152,
}) {
  const matrix = useMemo(() => createQrMatrixV4(String(value || 'SKYBUDGET-RECORD')), [value]);
  const dim = matrix.length;
  const quiet = 2;
  const viewSize = dim + quiet * 2;

  let labelText = 'BOOKING REFERENCE QR · PAYMENT PENDING';
  let labelTone = 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]';

  if (qrMode === 'upi_payment') {
    labelText = 'CONFIGURED MERCHANT UPI QR · DEMO VERIFICATION ONLY';
    labelTone = 'bg-[#EFF6FF] border-[#BFDBFE] text-[#142B4A]';
  } else if (isPaymentVerified && bookingStatus === 'Confirmed') {
    labelText = 'VERIFIED BOOKING REFERENCE QR';
    labelTone = 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]';
  } else if (paymentStatus === 'Paid') {
    labelText = 'BOOKING REFERENCE QR · DEMO PAID';
    labelTone = 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]';
  } else if (paymentStatus === 'Failed' || bookingStatus === 'Payment Failed') {
    labelText = 'BOOKING REFERENCE QR · PAYMENT FAILED';
    labelTone = 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]';
  } else if (bookingStatus === 'Cancelled') {
    labelText = 'BOOKING CANCELLED · INACTIVE RECORD';
    labelTone = 'bg-[#F1F5F9] border-[#CBD5E1] text-[#475569]';
  }

  return (
    <div className="inline-flex flex-col items-center">
      <div className="p-2.5 bg-[#FFFFFF] rounded-xl border border-[#E2E8F0] shadow-xs">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${viewSize} ${viewSize}`}
          role="img"
          aria-label={`SKYBUDGET Reference QR Code for ${value}`}
          shapeRendering="crispEdges"
        >
          <rect x="0" y="0" width={viewSize} height={viewSize} fill="#FFFFFF" />
          {matrix.map((row, r) =>
            row.map((cell, c) =>
              cell ? (
                <rect
                  key={`${r}-${c}`}
                  x={c + quiet}
                  y={r + quiet}
                  width="1"
                  height="1"
                  fill="#142B4A"
                />
              ) : null
            )
          )}
        </svg>
      </div>
      <span
        className={`mt-2 px-2.5 py-0.5 rounded border text-[10px] font-bold tracking-wide uppercase text-center ${labelTone}`}
      >
        {labelText}
      </span>
    </div>
  );
}
