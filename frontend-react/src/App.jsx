import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { MemberProtectedRoute, AdminRoleRoute } from './routes/ProtectedRoutes';

import { HomePage } from './features/public/HomePage';
import { AboutUsPage } from './features/public/AboutUsPage';
import { ContactUsPage } from './features/public/ContactUsPage';

import { SignInPage } from './features/auth/SignInPage';
import { SignUpPage } from './features/auth/SignUpPage';
import { ForgotPasswordPage } from './features/auth/ForgotPasswordPage';

import { MemberLayout } from './features/member/MemberLayout';
import { MemberDashboardPage } from './features/member/MemberDashboardPage';
import { SubmitPaymentPage } from './features/member/SubmitPaymentPage';
import { PaymentHistoryPage } from './features/member/PaymentHistoryPage';

import { AdminLayout } from './features/admin/AdminLayout';
import { AdminDashboardPage } from './features/admin/AdminDashboardPage';
import { AdminPaymentsPage } from './features/admin/AdminPaymentsPage';
import { AdminMembersPage } from './features/admin/AdminMembersPage';
import { AdminUnpaidCompliancePage } from './features/admin/AdminUnpaidCompliancePage';
import { AdminNotificationLogsPage } from './features/admin/AdminNotificationLogsPage';
import { AdminSettingsPage } from './features/admin/AdminSettingsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <div className="min-h-screen flex flex-col bg-canvas">
            <Navbar />
            <main className="flex-1">
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<HomePage />} />
                <Route path="/about" element={<AboutUsPage />} />
                <Route path="/contact" element={<ContactUsPage />} />
                <Route path="/signin" element={<SignInPage />} />
                <Route path="/signup" element={<SignUpPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />

                {/* Member Self-Service Portal */}
                <Route element={<MemberProtectedRoute />}>
                  <Route path="/member" element={<MemberLayout />}>
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<MemberDashboardPage />} />
                    <Route path="payments/new" element={<SubmitPaymentPage />} />
                    <Route path="payments/history" element={<PaymentHistoryPage />} />
                  </Route>
                </Route>

                {/* Administrative Command Console */}
                <Route element={<AdminRoleRoute />}>
                  <Route path="/admin" element={<AdminLayout />}>
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<AdminDashboardPage />} />
                    <Route path="payments" element={<AdminPaymentsPage />} />
                    <Route path="members" element={<AdminMembersPage />} />
                    <Route path="compliance/unpaid" element={<AdminUnpaidCompliancePage />} />
                    <Route path="notifications/logs" element={<AdminNotificationLogsPage />} />
                    <Route path="settings" element={<AdminSettingsPage />} />
                  </Route>
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <Footer />
          </div>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
