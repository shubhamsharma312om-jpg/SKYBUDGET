/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Plane, ShieldCheck, User } from 'lucide-react';
import { NAVIGATION_SECTIONS } from './navigation';

export default function MainLayout() {
  return (
    <div className="min-h-screen bg-[#F4F7FB] flex text-[#172B45] font-['Inter',sans-serif]">
      {/* Fixed Sidebar */}
      <aside className="w-[250px] bg-[#07172B] text-white flex flex-col fixed inset-y-0 z-30 border-r border-[#0B1F3A]">
        {/* App Logo & Header */}
        <div className="h-[64px] px-6 flex items-center space-x-3 border-b border-white/10">
          <div className="w-9 h-9 rounded-lg bg-[#2675F5] flex items-center justify-center text-white shadow-md">
            <Plane className="w-5 h-5" />
          </div>
          <div>
            <span className="font-extrabold text-lg tracking-wider text-white">SKYBUDGET</span>
            <span className="block text-[10px] text-[#62B5F9] font-medium tracking-wide">Intelligent Airfare & Events</span>
          </div>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto px-4 py-6 space-y-6">
          {NAVIGATION_SECTIONS.map((section, idx) => (
            <div key={idx} className="space-y-1">
              <h4 className="px-3 text-[10px] font-bold tracking-wider text-[#718096] uppercase mb-2">
                {section.title}
              </h4>
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === '/'}
                    className={({ isActive }) =>
                      `flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#2675F5] text-white shadow-sm'
                          : 'text-[#CBD5E1] hover:bg-white/5 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    <span className="truncate">{item.name}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-white/10 bg-[#0B1F3A]/50">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-full bg-[#2675F5] text-white font-bold flex items-center justify-center text-xs">
              SH
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-semibold text-white truncate">Shubham Sharma</p>
              <p className="text-[10px] text-[#62B5F9] truncate">Master Project Owner</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 pl-[250px] flex flex-col min-w-0">
        {/* Header */}
        <header className="h-[64px] bg-white border-b border-[#E6ECF3] px-8 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center space-x-3">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-[#2675F5]/10 text-[#2675F5]">
              Domestic India Mode (INR)
            </span>
            <span className="text-xs text-[#718096] hidden sm:inline">
              DEL, BOM, BLR, CCU, HYD, MAA Hubs
            </span>
          </div>

          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2 text-xs text-[#172B45] font-medium bg-[#F4F7FB] px-3 py-1.5 rounded-lg border border-[#E6ECF3]">
              <ShieldCheck className="w-4 h-4 text-[#16A36A]" />
              <span>Model: CatBoost Aviation v2.1</span>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
