import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { Expenses } from './pages/Expenses';
import { Settings } from './pages/Settings';
import { People } from './pages/People';
import { PrintReport } from './pages/PrintReport';
import { ExpenseEditor } from './components/ExpenseForm';
import { Toaster } from './components/ui/Toast';
import { ConfirmHost } from './components/ui/Confirm';
import { Onboarding } from './components/Onboarding';
import { AuthScreen } from './components/AuthScreen';
import { Logo } from './components/Logo';
import { usePrefs } from './lib/prefs';
import { useStore } from './lib/store';
import { canEdit, useSync } from './lib/sync';

export function App() {
  const onboarded = usePrefs((s) => s.onboarded);
  const { available, user } = useSync();
  // Existing data (restored, synced or entered before) counts as set up.
  const hasData = useStore((s) => s.data.settings.updatedAt > 0 || s.data.expenses.some((e) => !e.deleted));

  // First visit: wait a moment to learn whether accounts are switched on.
  if (available === null && !user) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-page">
        <Logo className="h-16 w-16 animate-pulse" />
      </div>
    );
  }

  // Accounts are on: everything is behind a login.
  if (available && !user) {
    return (
      <>
        <AuthScreen />
        <ConfirmHost />
        <Toaster />
      </>
    );
  }

  if (!onboarded && !hasData && canEdit(user)) {
    return (
      <>
        <Onboarding />
        <Toaster />
      </>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/report" element={<PrintReport />} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="expenses" element={<Expenses />} />
          <Route path="settings" element={<Settings />} />
          {user?.role === 'admin' && <Route path="people" element={<People />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <ExpenseEditor />
      <ConfirmHost />
      <Toaster />
    </BrowserRouter>
  );
}
