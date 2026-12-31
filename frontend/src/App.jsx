import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import AppLayout from './layouts/AppLayout';

import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import MedicinesPage from './pages/MedicinesPage';
import MedicineFormPage from './pages/MedicineFormPage';
import MedicineDetailsPage from './pages/MedicineDetailsPage';
import CategoriesPage from './pages/CategoriesPage';
import InventoryPage from './pages/InventoryPage';
import SuppliersPage from './pages/SuppliersPage';
import SupplierDetailsPage from './pages/SupplierDetailsPage';
import PurchasesPage from './pages/PurchasesPage';
import NewPurchasePage from './pages/NewPurchasePage';
import SalesPage from './pages/SalesPage';
import PosPage from './pages/PosPage';
import CustomersPage from './pages/CustomersPage';
import CustomerDetailsPage from './pages/CustomerDetailsPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';
import UsersPage from './pages/UsersPage';

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-mf-bg dark:bg-[#0B141E]">
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 rounded-full border-[3px] border-mf-accent/30 border-t-mf-accent animate-spin" />
        <p className="text-xs font-medium text-mf-muted">Loading MediFlow...</p>
      </div>
    </div>
  );
}

function ProtectedRoute({ children, adminOnly = false }) {
  const { user, loading, isAdmin } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && !isAdmin) return <Navigate to="/" replace />;
  return children;
}

function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (user) return <Navigate to="/" replace />;
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <GuestRoute>
            <LoginPage />
          </GuestRoute>
        }
      />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />

        <Route path="medicines" element={<MedicinesPage />} />
        <Route
          path="medicines/new"
          element={
            <ProtectedRoute adminOnly>
              <MedicineFormPage />
            </ProtectedRoute>
          }
        />
        <Route path="medicines/:id" element={<MedicineDetailsPage />} />
        <Route
          path="medicines/:id/edit"
          element={
            <ProtectedRoute adminOnly>
              <MedicineFormPage />
            </ProtectedRoute>
          }
        />

        <Route path="categories" element={<CategoriesPage />} />
        <Route path="inventory" element={<InventoryPage />} />

        <Route path="suppliers" element={<SuppliersPage />} />
        <Route path="suppliers/:id" element={<SupplierDetailsPage />} />

        <Route path="purchases" element={<PurchasesPage />} />
        <Route
          path="purchases/new"
          element={
            <ProtectedRoute adminOnly>
              <NewPurchasePage />
            </ProtectedRoute>
          }
        />

        <Route path="sales" element={<SalesPage />} />
        <Route path="sales/new" element={<PosPage />} />

        <Route path="customers" element={<CustomersPage />} />
        <Route path="customers/:id" element={<CustomerDetailsPage />} />

        <Route path="reports" element={<ReportsPage />} />
        <Route path="settings" element={<SettingsPage />} />

        <Route
          path="users"
          element={
            <ProtectedRoute adminOnly>
              <UsersPage />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 3500,
              style: {
                borderRadius: '12px',
                background: '#101D2B',
                color: '#FFFFFF',
                fontSize: '13px',
                padding: '10px 14px',
              },
              success: { iconTheme: { primary: '#14B8A6', secondary: '#101D2B' } },
              error: { iconTheme: { primary: '#DC2626', secondary: '#FFFFFF' } },
            }}
          />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
