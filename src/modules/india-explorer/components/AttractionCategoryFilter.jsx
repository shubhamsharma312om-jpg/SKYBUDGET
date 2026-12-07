/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Search, Layers, X } from 'lucide-react';
import { Button } from '../../../design-system';
import { ATTRACTION_CATEGORIES } from '../data/attractionCategories';

export default function AttractionCategoryFilter({
  cityName = 'City',
  selectedCategory,
  onSelectCategory,
  categoryCounts = {},
  totalCount = 0,
  searchQuery = '',
  onSearchQueryChange,
  onLiveGoogleSearch,
  liveSearching = false,
  isLiveSearchResult = false,
  onClearSearch,
}) {
  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim() && typeof onLiveGoogleSearch === 'function') {
      onLiveGoogleSearch(searchQuery.trim());
    }
  };

  return (
    <div className="rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] p-4 space-y-4 shadow-xs">
      {/* Search Bar */}
      <form
        onSubmit={handleFormSubmit}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
      >
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange?.(e.target.value)}
            placeholder={`Filter loaded ${cityName} attractions or search Google Places...`}
            aria-label="Search attractions"
            className="w-full h-10 pl-9 pr-9 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm text-[#172033] placeholder:text-[#94A3B8] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
          />
          {(searchQuery || isLiveSearchResult) && (
            <button
              type="button"
              onClick={onClearSearch}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#64748B] hover:text-[#172033] hover:bg-[#E2E8F0]/60 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <Button
          type="submit"
          variant="primary"
          size="md"
          icon={Search}
          loading={liveSearching}
          disabled={!searchQuery.trim()}
        >
          Search Google Places
        </Button>
      </form>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onSelectCategory?.('all')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
            selectedCategory === 'all'
              ? 'bg-[#142B4A] text-[#FFFFFF] border-[#142B4A] shadow-xs'
              : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:bg-[#FFFFFF] hover:border-[#94A3B8]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" aria-hidden="true" />
          <span>All Categories</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
              selectedCategory === 'all'
                ? 'bg-[#FFFFFF]/20 text-[#FFFFFF]'
                : 'bg-[#E2E8F0] text-[#142B4A]'
            }`}
          >
            {totalCount}
          </span>
        </button>

        {ATTRACTION_CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const active = selectedCategory === cat.id;
          const count = categoryCounts[cat.id] ?? 0;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory?.(cat.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                active
                  ? 'text-[#FFFFFF] shadow-xs'
                  : 'bg-[#FFFFFF] text-[#334155] border-[#E2E8F0] hover:border-[#94A3B8]'
              }`}
              style={
                active
                  ? { backgroundColor: cat.accentHex, borderColor: cat.accentHex }
                  : undefined
              }
            >
              <Icon
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: active ? '#FFFFFF' : cat.accentHex }}
                aria-hidden="true"
              />
              <span>{cat.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                  active ? 'bg-[#FFFFFF]/25 text-[#FFFFFF]' : 'bg-[#F1F5F9] text-[#475569]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
