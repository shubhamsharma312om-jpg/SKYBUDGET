/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Menu,
  Search,
  Bell,
  UserCircle2,
  ChevronRight,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Clock,
  Settings,
  Calculator,
  Check,
  CheckCheck,
  ArrowRight,
} from 'lucide-react';
import { NAVIGATION_SECTIONS } from './navigation';
import { Badge, Tooltip } from '../design-system';
import {
  NOTIFICATIONS_UPDATED_EVENT,
  fetchNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../services/notificationsService';

export default function TopNav({
  routeMeta,
  onOpenMobileMenu,
  modelStatus,
  onRecheckModel,
}) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeResultIdx, setActiveResultIdx] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const [recentNotifications, setRecentNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifLoading, setNotifLoading] = useState(false);

  const searchContainerRef = useRef(null);
  const notifContainerRef = useRef(null);
  const profileContainerRef = useRef(null);

  const loadNotificationsPreview = useCallback(async (forceRefresh = false) => {
    setNotifLoading(true);
    try {
      const res = await fetchNotifications({ limit: 5, sort: 'newest' }, { forceRefresh });
      setRecentNotifications(Array.isArray(res?.notifications) ? res.notifications : []);
      setUnreadCount(Number(res?.summary?.unread || 0));
    } catch {
      // Keep previous preview quietly if backend is unreachable
    } finally {
      setNotifLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotificationsPreview(false);
    const onUpdated = () => {
      loadNotificationsPreview(true);
    };
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdated);
  }, [loadNotificationsPreview]);

  const searchableRoutes = useMemo(
    () =>
      NAVIGATION_SECTIONS.flatMap((section) =>
        section.items.map((item) => ({
          ...item,
          sectionTitle: section.title,
        }))
      ),
    []
  );

  const filteredRoutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return searchableRoutes;
    return searchableRoutes.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.sectionTitle.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.path.toLowerCase().includes(q)
    );
  }, [searchQuery, searchableRoutes]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (profileContainerRef.current && !profileContainerRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSelectRoute = (path) => {
    setSearchQuery('');
    setSearchFocused(false);
    setActiveResultIdx(0);
    navigate(path);
  };

  const handleSearchKeyDown = (e) => {
    if (!searchFocused || filteredRoutes.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveResultIdx((prev) => (prev + 1) % filteredRoutes.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveResultIdx((prev) => (prev - 1 + filteredRoutes.length) % filteredRoutes.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredRoutes[activeResultIdx] || filteredRoutes[0];
      if (target) handleSelectRoute(target.path);
    }
  };

  const handleQuickMarkRead = async (e, id) => {
    e.stopPropagation();
    try {
      await markNotificationRead(id);
    } catch {
      // Handled silently in preview
    }
  };

  const handleQuickMarkAllRead = async () => {
    if (unreadCount === 0) return;
    try {
      await markAllNotificationsRead();
    } catch {
      // Handled silently in preview
    }
  };

  return (
    <header className="h-[64px] bg-[#FCFBF8]/92 backdrop-blur-md border-b border-[#DFD8CA] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20 shadow-[0_1px_4px_rgba(20,43,74,0.04)] no-print">
      {/* Left: Mobile toggle + Page Title & Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-1 rounded-lg text-[#172033] hover:bg-[#F6F8FC] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1 text-[11px] text-[#64748B]">
            {routeMeta.breadcrumbs.map((crumb, idx) => {
              const isLast = idx === routeMeta.breadcrumbs.length - 1;
              return (
                <React.Fragment key={`${crumb.label}-${idx}`}>
                  {idx > 0 && <ChevronRight className="w-3 h-3 text-[#64748B]/70 shrink-0" aria-hidden="true" />}
                  {crumb.path && !isLast ? (
                    <Link
                      to={crumb.path}
                      className="hover:text-[#2563EB] transition-colors truncate"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className={isLast ? 'text-[#172033] font-medium truncate' : 'truncate'}>
                      {crumb.label}
                    </span>
                  )}
                </React.Fragment>
              );
            })}
          </nav>
          <p className="text-sm sm:text-base font-semibold text-[#172033] truncate leading-tight">
            {routeMeta.title}
          </p>
        </div>
      </div>

      {/* Right: Functional Route Search, Live Notifications Dropdown, Session Menu */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Quick Navigation Search */}
        <div ref={searchContainerRef} className="relative hidden md:block w-60 lg:w-72">
          <Search
            className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setActiveResultIdx(0);
              setSearchFocused(true);
            }}
            onFocus={() => setSearchFocused(true)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Jump to module..."
            aria-label="Search platform modules"
            aria-expanded={searchFocused}
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-xl border border-[#DFD8CA] bg-[#FFFFFF]/90 text-[#142B4A] placeholder-[#64748B] focus:bg-[#FFFFFF] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 transition-all"
          />

          {searchFocused && (
            <div
              role="listbox"
              aria-label="Module search results"
              className="absolute right-0 mt-1.5 w-full rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_4px_12px_rgba(20,43,74,0.08)] py-1.5 z-40 max-h-72 overflow-y-auto"
            >
              {filteredRoutes.length > 0 ? (
                filteredRoutes.map((item, idx) => {
                  const ItemIcon = item.icon;
                  const isActive = idx === activeResultIdx;
                  return (
                    <button
                      key={item.path}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onClick={() => handleSelectRoute(item.path)}
                      className={`w-full px-3 py-2 text-left flex items-center gap-2.5 text-sm transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#EFF6FF] text-[#2563EB]'
                          : 'text-[#172033] hover:bg-[#F6F8FC]'
                      }`}
                    >
                      <ItemIcon className="w-4 h-4 shrink-0 text-[#64748B]" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium truncate leading-tight">{item.name}</p>
                        <p className="text-[11px] text-[#64748B] truncate">{item.sectionTitle}</p>
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="px-3 py-3 text-xs text-[#64748B] text-center">
                  No matching modules found.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Notifications & System Status Dropdown */}
        <div ref={notifContainerRef} className="relative">
          <Tooltip content="Notifications & alerts" position="bottom">
            <button
              type="button"
              onClick={() => {
                const nextOpen = !notifOpen;
                setNotifOpen(nextOpen);
                setProfileOpen(false);
                if (nextOpen) loadNotificationsPreview();
              }}
              aria-label={`Notifications (${unreadCount} unread)`}
              aria-expanded={notifOpen}
              className="relative p-2 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] text-[#172033] hover:bg-[#F6F8FC] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {unreadCount > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#2563EB] text-white text-[10px] font-bold flex items-center justify-center shadow"
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              ) : (
                <span
                  aria-hidden="true"
                  className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${
                    modelStatus.status === 'connected'
                      ? 'bg-[#16A34A]'
                      : modelStatus.status === 'connecting'
                      ? 'bg-[#D97706]'
                      : 'bg-[#DC2626]'
                  }`}
                />
              )}
            </button>
          </Tooltip>

          {notifOpen && (
            <div
              role="region"
              aria-label="Notifications dropdown"
              className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_8px_24px_rgba(20,43,74,0.12)] z-40 overflow-hidden sb-panel-enter"
            >
              <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between gap-2 bg-[#F8FAFC]">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#172033] uppercase tracking-wider">
                    Notifications
                  </span>
                  {unreadCount > 0 && (
                    <Badge variant="info" size="sm">
                      {unreadCount} unread
                    </Badge>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleQuickMarkAllRead}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:underline cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mark all read</span>
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-[#E2E8F0]">
                {notifLoading && recentNotifications.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-[#64748B]">
                    Checking notifications...
                  </div>
                ) : recentNotifications.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-[#64748B]">
                    No active alerts right now.
                  </div>
                ) : (
                  recentNotifications.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/notifications');
                      }}
                      className={`px-4 py-3 flex items-start justify-between gap-2.5 hover:bg-[#F8FAFC] transition-colors cursor-pointer ${
                        item.is_read ? 'bg-[#FFFFFF]' : 'bg-[#EFF6FF]/40'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                            item.is_read ? 'bg-transparent' : 'bg-[#2563EB]'
                          }`}
                        />
                        <div className="min-w-0">
                          <p
                            className={`text-xs leading-snug truncate ${
                              item.is_read ? 'font-medium text-[#172033]' : 'font-semibold text-[#172033]'
                            }`}
                          >
                            {item.title}
                          </p>
                          <p className="text-[11px] text-[#64748B] mt-0.5 line-clamp-2">
                            {item.message}
                          </p>
                        </div>
                      </div>
                      {!item.is_read && (
                        <button
                          type="button"
                          onClick={(e) => handleQuickMarkRead(e, item.id)}
                          aria-label={`Mark ${item.notification_code} as read`}
                          title="Mark as read"
                          className="p-1 rounded-md text-[#2563EB] hover:bg-[#EFF6FF] shrink-0 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Footer: Notifications Centre link + Live Model Status */}
              <div className="px-4 py-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-[#64748B] truncate">
                    {modelStatus.status === 'connected' && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" aria-hidden="true" />
                    )}
                    {modelStatus.status === 'connecting' && (
                      <Clock className="w-3.5 h-3.5 text-[#D97706] shrink-0 animate-spin" aria-hidden="true" />
                    )}
                    {modelStatus.status === 'unavailable' && (
                      <AlertCircle className="w-3.5 h-3.5 text-[#DC2626] shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">{modelStatus.label}</span>
                  </span>
                  <button
                    type="button"
                    onClick={onRecheckModel}
                    className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    <span>Recheck</span>
                  </button>
                </div>

                <div className="flex items-center justify-between pt-1.5 border-t border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      navigate('/notifications');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    <span>Notifications Centre</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      navigate('/settings');
                    }}
                    className="text-xs font-medium text-[#64748B] hover:text-[#172033] cursor-pointer"
                  >
                    Settings
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Workspace Session / Profile Menu (no authentication configured) */}
        <div ref={profileContainerRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            aria-label="Workspace session menu"
            aria-expanded={profileOpen}
            className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F6F8FC] text-sm font-medium text-[#172033] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] transition-colors cursor-pointer"
          >
            <UserCircle2 className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
            <span className="hidden sm:inline text-xs font-semibold text-[#172033]">
              Workspace
            </span>
          </button>

          {profileOpen && (
            <div
              role="menu"
              aria-label="Workspace menu"
              className="absolute right-0 mt-2 w-60 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_4px_12px_rgba(20,43,74,0.08)] py-2 z-40 sb-panel-enter"
            >
              <div className="px-3.5 py-2 border-b border-[#E2E8F0]">
                <p className="text-xs font-semibold text-[#172033]">Local Workspace Session</p>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  Authentication not configured
                </p>
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/fare-estimator');
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#172033] hover:bg-[#EFF6FF] hover:text-[#2563EB] flex items-center gap-2 cursor-pointer"
              >
                <Calculator className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>AI Fare Estimator</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/notifications');
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#172033] hover:bg-[#EFF6FF] hover:text-[#2563EB] flex items-center gap-2 cursor-pointer"
              >
                <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Notifications Centre</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/settings');
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#172033] hover:bg-[#EFF6FF] hover:text-[#2563EB] flex items-center gap-2 cursor-pointer"
              >
                <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>System Settings</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
