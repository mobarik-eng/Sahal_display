import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { Layout } from './components/Layout.jsx';
import { LoadingSpinner } from './components/ui/LoadingSpinner.jsx';
import { ToastContainer } from './components/ui/ToastContainer.jsx';
import { LoginPage } from './pages/LoginPage.jsx';

import { AdminDashboardPage } from './pages/admin/AdminDashboardPage.jsx';
import { ProductsPage } from './pages/admin/ProductsPage.jsx';
import { BrandsPage } from './pages/admin/BrandsPage.jsx';
import { CategoriesPage } from './pages/admin/CategoriesPage.jsx';
import { StockPage } from './pages/admin/StockPage.jsx';
import { SuppliersPage } from './pages/admin/SuppliersPage.jsx';
import { CustomersPage } from './pages/admin/CustomersPage.jsx';
import { EmployeesPage } from './pages/admin/EmployeesPage.jsx';
import { DebtsPage } from './pages/admin/DebtsPage.jsx';
import { ExpensesPage } from './pages/admin/ExpensesPage.jsx';
import { SettingsPage } from './pages/admin/SettingsPage.jsx';

import { PosPage } from './pages/seller/PosPage.jsx';
import { SellerReportsPage } from './pages/seller/SellerReportsPage.jsx';
import { SellerSalesHistoryPage } from './pages/seller/SellerSalesHistoryPage.jsx';

function AppShell() {
  const { user, loading } = useAuth();
  const [activePage, setActivePage] = useState('admin-dashboard');

  useEffect(() => {
    if (!user) return;
    if (user.role === 'admin') {
      setActivePage('admin-dashboard');
    } else {
      setActivePage('pos');
    }
  }, [user?.id, user?.role]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <LoadingSpinner />
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LoginPage />
        <ToastContainer />
      </>
    );
  }

  const isAdmin = user.role === 'admin';

  const renderPage = () => {
    if (activePage === 'pos') return <PosPage />;
    if (activePage === 'sales-history') return <SellerSalesHistoryPage />;
    if (activePage === 'seller-reports') return <SellerReportsPage />;

    if (!isAdmin) {
      return <PosPage />;
    }

    switch (activePage) {
      case 'admin-dashboard':
        return <AdminDashboardPage onNavigate={setActivePage} />;
      case 'products':
        return <ProductsPage />;
      case 'brands':
        return <BrandsPage />;
      case 'categories':
        return <CategoriesPage />;
      case 'stock':
        return <StockPage />;
      case 'suppliers':
        return <SuppliersPage />;
      case 'customers':
        return <CustomersPage />;
      case 'employees':
        return <EmployeesPage />;
      case 'debts':
        return <DebtsPage />;
      case 'expenses':
        return <ExpensesPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <AdminDashboardPage onNavigate={setActivePage} />;
    }
  };

  return (
    <>
      <Layout activePage={activePage} onNavigate={setActivePage}>
        {renderPage()}
      </Layout>
      <ToastContainer />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
