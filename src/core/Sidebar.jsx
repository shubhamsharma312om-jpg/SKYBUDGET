/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { Plane, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { NAVIGATION_SECTIONS } from './navigation';
import { Tooltip } from '../design-system';

function SidebarContent({ collapsed, onNavigate, onToggleCollapse, onCloseMobile, isMobile }) {
  return (
    <div className="flex flex-col h-full bg-[#142B4A] text-white select-none">
      {/* Brand Header */}
      <div
        className={`h-[64px] flex items-center border-b border-white/10 shrink-0 ${
          collapsed && !isMobile ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <NavLink
          to="/"
          onClick={onNavigate}
          className={`flex items-center min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EFF6FF] rounded-lg ${
            collapsed && !isMobile ? 'justify-center p-1' : 'gap-3'
          }`}
        >
          <div className="w-9 h-9 rounded-lg bg-[#2563EB] flex items-center justify-center text-white shrink-0">
            <Plane className="w-5 h-5" aria-hidden="true" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <span className="block font-bold text-base tracking-wide text-white leading-tight truncate">
                SKYBUDGET
              </span>
              <span className="block text-[11px] text-[#EFF6FF]/75 font-medium truncate">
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
              <h4 className="px-3 text-[10px] font-semibold tracking-wider text-white/50 uppercase mb-1.5">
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
                    `group flex items-center rounded-lg text-sm font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EFF6FF] ${
                      collapsed && !isMobile
                        ? 'justify-center w-11 h-10 mx-auto'
                        : 'gap-3 px-3 py-2.5 w-full'
                    } ${
                      isActive
                        ? 'bg-[#2563EB] text-white shadow-xs'
                        : 'text-white/75 hover:bg-white/10 hover:text-white hover:translate-x-0.5 motion-reduce:hover:translate-x-0'
                    }`
                  }
                >
                  <NavIcon className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-105" aria-hidden="true" />
                  {(!collapsed || isMobile) && <span className="truncate">{item.name}</span>}
                </NavLink>
              );

              if (collapsed && !isMobile) {
                return (
                  <Tooltip key={item.path} content={item.name} position="right" className="w-full justify-center">
                    {linkElement}
                  </Tooltip>
                );
              }

              return linkElement;
            })}
          </div>
        ))}
      </nav>

      {/* Desktop Collapse Toggle */}
      {!isMobile && (
        <div className="p-3 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`w-full flex items-center rounded-lg py-2 text-xs font-medium text-white/75 hover:text-white hover:bg-white/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer ${
              collapsed ? 'justify-center px-2' : 'justify-between px-3'
            }`}
          >
            {!collapsed && <span>Collapse sidebar</span>}
            {collapsed ? (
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

  return (
    <>
      {/* Desktop & Tablet Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 border-r border-[#142B4A] transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-[250px]'
        }`}
      >
        <SidebarContent
          collapsed={collapsed}
          onToggleCollapse={onToggleCollapse}
          isMobile={false}
        />
      </aside>

      {/* Mobile & Tablet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Navigation drawer">
          <div
            className="fixed inset-0 bg-[#142B4A]/50 transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[260px] max-w-[85vw] h-full z-10 shadow-xl">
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
