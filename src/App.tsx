import React, { useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { LandingPage } from './components/LandingPage';
import { ContactPage } from './components/ContactPage';
import { MemberDashboard } from './components/MemberDashboard';
import { AdminPortal } from './components/AdminPortal';
import { ToastContainer } from './components/ToastContainer';
import { AuthModal } from './components/AuthModal';
import { SecuritySettingsModal } from './components/SecuritySettingsModal';
import { KycVerificationModal } from './components/KycVerificationModal';
import { OneTimeCredentialsModal } from './components/OneTimeCredentialsModal';
import { CardLimitsModal } from './components/CardLimitsModal';
import { CreateCardModal } from './components/CreateCardModal';
import { LegalModals } from './components/LegalModals';

const MainAppContent: React.FC = () => {
  const {
    currentView,
    setCurrentView,
    currentUser,
    authHydrated,
    activeMember,
    isAuthModalOpen,
    closeAuthModal,
    authModalMode,
    authResetToken,
    openAuthModal,
    showToast,
    isSecurityModalOpen,
    securityModalTab,
    closeSecurityModal,
  } = useApp();

  // Never show the member dashboard without a real signed-in member
  useEffect(() => {
    if (!authHydrated) return;
    if (currentView !== 'member') return;
    if (currentUser?.role === 'MEMBER' && activeMember) return;
    setCurrentView('landing');
    if (!currentUser) {
      openAuthModal('login');
    }
  }, [authHydrated, currentView, currentUser, activeMember, setCurrentView, openAuthModal]);


  // Live email deep-links: ?verifyEmail=… and ?resetToken=…
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const verifyToken = params.get('verifyEmail');
    const resetToken = params.get('resetToken');

    const clearAuthParams = () => {
      params.delete('verifyEmail');
      params.delete('resetToken');
      const next = params.toString();
      const url = `${window.location.pathname}${next ? `?${next}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', url);
    };

    if (verifyToken) {
      clearAuthParams();
      void (async () => {
        try {
          const res = await fetch('/auth/verify-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: verifyToken }),
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.message || 'Email verification failed.');
          }
          showToast('Email verified. You can sign in now.', 'success');
          openAuthModal('login');
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Email verification failed.';
          showToast(message, 'warning');
          openAuthModal('login');
        }
      })();
      return;
    }

    if (resetToken) {
      clearAuthParams();
      openAuthModal('reset', resetToken);
    }
  }, [openAuthModal, showToast]);

  const waitingForSession =
    !authHydrated && (currentView === 'member' || currentView === 'admin');

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7F6]">
      <div className="flex-1 flex flex-col">
        {waitingForSession && (
          <div className="flex-1 flex items-center justify-center px-6">
            <p className="text-sm font-semibold text-[#4A5B60]">Loading your account…</p>
          </div>
        )}
        {!waitingForSession && currentView === 'landing' && <LandingPage />}
        {!waitingForSession && currentView === 'contact' && <ContactPage />}
        {!waitingForSession && currentView === 'member' && currentUser?.role === 'MEMBER' && activeMember && (
          <MemberDashboard />
        )}
        {!waitingForSession && currentView === 'admin' && <AdminPortal />}
      </div>

      <ToastContainer />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={closeAuthModal}
        initialMode={authModalMode}
        initialResetToken={authResetToken}
      />
      <SecuritySettingsModal
        isOpen={isSecurityModalOpen}
        onClose={closeSecurityModal}
        initialTab={securityModalTab}
      />
      <KycVerificationModal />

      <OneTimeCredentialsModal />
      <CardLimitsModal />
      <CreateCardModal />

      <LegalModals />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainAppContent />
    </AppProvider>
  );
}
