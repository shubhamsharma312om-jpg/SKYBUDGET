/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Plane, PanelLeftClose, PanelLeftOpen, Pin, X } from 'lucide-react';
import { NAVIGATION_SECTIONS } from './navigation';
import { Tooltip } from '../design-system';

function SidebarContent({
  collapsed,
  isHoverPreview = false,
  onNavigate,
  onToggleCollapse,
  onCloseMobile,
  isMobile,
}) {
  return (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#10233E] via-[#142B4A] to-[#0D1C32] text-white select-none">
      {/* Brand Header */}
      <div
        className={`h-[64px] flex items-center border-b border-white/10 shrink-0 ${
          collapsed && !isMobile ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <NavLink
          to="/"
          onClick={onNavigate}
          className={`flex items-center min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EFF6FF] rounded-xl ${
            collapsed && !isMobile ? 'justify-center p-1' : 'gap-3'
          }`}
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] border border-white/20 shadow-[0_4px_12px_rgba(37,99,235,0.45)] flex items-center justify-center text-white shrink-0">
            <Plane className="w-5 h-5" aria-hidden="true" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <span className="block font-bold text-base tracking-wide text-white leading-tight truncate">
                SKYBUDGET
              </span>
              <span className="block text-[11px] text-[#BAE6FD]/85 font-medium truncate">
                Intelligent Travel Platform
              </span>
            </div>
          )}
        </NavLink>

        {isMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Navigation Sections */}
      <nav
        aria-label="Primary navigation"
        className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-5 space-y-5"
      >
        {NAVIGATION_SECTIONS.map((section) => (
          <div key={section.title} className="space-y-1">
            {(!collapsed || isMobile) && (
              <h4 className="px-3 text-[10px] font-semibold tracking-wider text-[#FCD34D]/80 uppercase mb-1.5 whitespace-nowrap">
                {section.title}
              </h4>
            )}
            {section.items.map((item) => {
              const NavIcon = item.icon;
              const linkElement = (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `group relative flex items-center rounded-xl text-sm font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EFF6FF] ${
                      collapsed && !isMobile
                        ? 'justify-center w-11 h-10 mx-auto'
                        : 'gap-3 px-3 py-2.5 w-full'
                    } ${
                      isActive
                        ? 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white border border-[#60A5FA]/35 shadow-[0_4px_14px_-2px_rgba(37,99,235,0.5)]'
                        : 'text-white/75 border border-transparent hover:bg-white/10 hover:text-white hover:border-white/10 hover:translate-x-0.5 motion-reduce:hover:translate-x-0'
                    }`
                  }
                >
                  <NavIcon
                    className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-105"
                    aria-hidden="true"
                  />
                  {(!collapsed || isMobile) && (
                    <span className="truncate whitespace-nowrap">{item.name}</span>
                  )}
                </NavLink>
              );

              if (collapsed && !isMobile) {
                return (
                  <Tooltip
                    key={item.path}
                    content={item.name}
                    position="right"
                    className="w-full justify-center"
                  >
                    {linkElement}
                  </Tooltip>
                );
              }

              return linkElement;
            })}
          </div>
        ))}
      </nav>

      {/* Desktop Collapse / Pin Toggle */}
      {!isMobile && (
        <div className="p-3 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={
              collapsed
                ? isHoverPreview
                  ? 'Pin sidebar open'
                  : 'Expand sidebar'
                : 'Collapse sidebar'
            }
            className={`w-full flex items-center rounded-xl py-2 text-xs font-medium text-white/80 hover:text-white hover:bg-white/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer ${
              collapsed && !isHoverPreview ? 'justify-center px-2' : 'justify-between px-3'
            }`}
          >
            {(!collapsed || isHoverPreview) && (
              <span className="whitespace-nowrap">
                {isHoverPreview ? 'Pin sidebar open' : 'Collapse sidebar'}
              </span>
            )}
            {isHoverPreview ? (
              <Pin className="w-4 h-4 shrink-0 text-[#FCD34D]" aria-hidden="true" />
            ) : collapsed ? (
              <PanelLeftOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>
      )}
    </div>
  );
}

export default function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  const [hoverExpanded, setHoverExpanded] = useState(false);
  const [focusExpanded, setFocusExpanded] = useState(false);
  const hoverLeaveTimerRef = useRef(null);

  useEffect(() => {
    if (!collapsed) {
      setHoverExpanded(false);
      setFocusExpanded(false);
    }
  }, [collapsed]);

  useEffect(() => {
    return () => {
      if (hoverLeaveTimerRef.current) {
        clearTimeout(hoverLeaveTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const handleMouseEnter = () => {
    if (hoverLeaveTimerRef.current) {
      clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
    if (collapsed) {
      setHoverExpanded(true);
    }
  };

  const handleMouseLeave = () => {
    if (hoverLeaveTimerRef.current) {
      clearTimeout(hoverLeaveTimerRef.current);
    }
    hoverLeaveTimerRef.current = setTimeout(() => {
      setHoverExpanded(false);
    }, 90);
  };

  const handleFocusCapture = () => {
    if (collapsed) {
      setFocusExpanded(true);
    }
  };

  const handleBlurCapture = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setFocusExpanded(false);
    }
  };

  const isHoverPreview = collapsed && (hoverExpanded || focusExpanded);
  const effectiveCollapsed = collapsed && !isHoverPreview;

  return (
    <>
      {/* Desktop & Tablet Collapsible Sidebar with Flicker-Free Hover Overlay Expansion */}
      <aside
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onFocusCapture={handleFocusCapture}
        onBlurCapture={handleBlurCapture}
        className={`hidden lg:flex flex-col fixed inset-y-0 left-0 border-r transition-all duration-200 ease-out motion-reduce:transition-none ${
          effectiveCollapsed ? 'w-[76px] z-30 border-[#1A355B]' : 'w-[250px]'
        } ${
          isHoverPreview
            ? 'z-40 border-[#38BDF8]/35 shadow-[0_20px_50px_rgba(9,20,38,0.45)]'
            : 'z-30 border-[#1A355B]'
        }`}
      >
        <SidebarContent
          collapsed={effectiveCollapsed}
          isHoverPreview={isHoverPreview}
          onToggleCollapse={onToggleCollapse}
          isMobile={false}
        />
      </aside>

      {/* Mobile & Tablet Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation drawer"
        >
          <div
            className="fixed inset-0 bg-[#142B4A]/55 backdrop-blur-[1px] transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[260px] max-w-[85vw] h-full z-10 shadow-2xl">
            <SidebarContent
              collapsed={false}
              isMobile={true}
              onNavigate={onCloseMobile}
              onCloseMobile={onCloseMobile}
            />
          </aside>
        </div>
      )}
    </>
  );
}
