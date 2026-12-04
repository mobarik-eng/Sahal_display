import React, { useState } from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Boxes,
  Award,
  Tags,
  Truck,
  Users,
  UserCog,
  CreditCard,
  Receipt,
  Settings,
  Bell,
  LogOut,
  Menu,
  X,
  BarChart3,
  History,
  CheckCheck,
  AlertTriangle,
  Cpu,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDateTime } from '../utils/format.js';

export function Layout({ activePage, onNavigate, children }) {
  const {
    user,
    settings,
    logout,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAuth();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const isAdmin = user?.role === 'admin';

  const adminMenu = [
    { id: 'admin-dashboard', label: 'Bogga Hore', icon: LayoutDashboard },
    { id: 'pos', label: 'Iibka & POS', icon: ShoppingCart },
    { id: 'sales-history', label: 'Taariikhda Iibka', icon: History },
    { id: 'products', label: 'Alaabta', icon: Package },
    { id: 'stock', label: 'Kaydka', icon: Boxes },
    { id: 'brands', label: 'Shirkadaha (Brands)', icon: Award },
    { id: 'categories', label: 'Qaybaha', icon: Tags },
    { id: 'suppliers', label: 'Alaab-qeybiyeyaasha', icon: Truck },
    { id: 'customers', label: 'Macaamiisha', icon: Users },
    { id: 'debts', label: 'Deymaha', icon: CreditCard },
    { id: 'expenses', label: 'Kharashaadka', icon: Receipt },
    { id: 'employees', label: 'Shaqaalaha', icon: UserCog },
    { id: 'settings', label: 'Dejinta', icon: Settings },
  ];

  const sellerMenu = [
    { id: 'pos', label: 'Iibka & POS', icon: ShoppingCart },
    { id: 'seller-reports', label: 'Warbixinta Iibka', icon: BarChart3 },
    { id: 'sales-history', label: 'Taariikhda Iibka', icon: History },
  ];

  const menu = isAdmin ? adminMenu : sellerMenu;
  const activeTitle = menu.find((m) => m.id === activePage)?.label || 'Bogga Hore';

  const handleSelectPage = (id) => {
    onNavigate(id);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-100/80 text-slate-900">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 flex flex-col bg-gradient-to-b from-red-950 via-red-950 to-neutral-950 text-slate-100 transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5 border-b border-red-900/60">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white shadow-md shadow-red-950/50">
              <Cpu className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-bold text-white truncate">
                {settings?.shop_name || 'SAHAN DISPLAY AND ALL ACCIESORS'}
              </h1>
              <p className="text-[11px] text-red-200/80">Nidaamka POS &amp; Maamulka</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-red-200 hover:bg-red-900/60 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {menu.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectPage(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-red-600 text-white shadow-sm shadow-red-950/50'
                    : 'text-red-100/80 hover:bg-red-900/50 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-red-900/60 p-4">
          <div className="mb-3 flex items-center gap-3 rounded-xl bg-red-900/40 px-3 py-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-500/30 text-red-100 font-bold text-sm">
              {user?.full_name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{user?.full_name}</p>
              <p className="text-[11px] text-red-200">
                {isAdmin ? 'Maamule (Admin)' : 'Iibiye / Shaqaale'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-red-800/70 bg-red-900/40 px-3 py-2 text-xs font-semibold text-red-100 hover:bg-red-600 hover:border-red-500 hover:text-white transition"
          >
            <LogOut className="h-4 w-4" />
            <span>Ka Bax Nidaamka</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 sm:px-6 py-3.5 backdrop-blur-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              title="Fur Liiska"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">{activeTitle}</h2>
              <p className="hidden sm:block text-xs text-slate-500">
                {isAdmin ? 'Qaybta Maamulka Ganacsiga' : 'Qaybta Iibka & Macmiilka'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {activePage !== 'pos' && (
              <button
                type="button"
                onClick={() => onNavigate('pos')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 shadow-xs transition"
              >
                <ShoppingCart className="h-4 w-4" />
                <span>Iib Cusub (POS)</span>
              </button>
            )}

            {/* Notification Center */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 hover:bg-slate-50 transition"
                title="Xarunta Ogeysiisyada"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 mt-2 z-40 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
                    <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 bg-slate-50">
                      <span className="text-sm font-bold text-slate-800">Xarunta Ogeysiisyada</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          <span>Dhammaan Akhri</span>
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center text-xs text-slate-500">
                          Wax ogeysiis ah ma jiraan hadda.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            onClick={() => {
                              if (n.is_read === 0) markNotificationRead(n.id);
                            }}
                            className={`cursor-pointer px-4 py-3 transition hover:bg-slate-50 ${
                              n.is_read === 0 ? 'bg-red-50/40' : ''
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <div
                                className={`mt-0.5 rounded-lg p-1.5 ${
                                  n.type === 'out_of_stock'
                                    ? 'bg-rose-100 text-rose-600'
                                    : 'bg-amber-100 text-amber-600'
                                }`}
                              >
                                <AlertTriangle className="h-4 w-4" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-xs font-bold text-slate-800">{n.title}</p>
                                  {n.is_read === 0 && (
                                    <span className="h-2 w-2 rounded-full bg-red-600 shrink-0" />
                                  )}
                                </div>
                                <p className="mt-0.5 text-xs text-slate-600 leading-snug">{n.message}</p>
                                <p className="mt-1 text-[10px] text-slate-400">{formatDateTime(n.created_at)}</p>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
