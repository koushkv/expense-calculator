import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Expenses } from './pages/Expenses';
import { Vendors, VendorDetail } from './pages/Vendors';
import { Budget } from './pages/Budget';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';
import { More } from './pages/More';
import { PrintReport } from './pages/PrintReport';
import { ExpenseEditor } from './components/ExpenseForm';
import { ExpenseDetail } from './components/ExpenseDetail';
import { PaymentEditor } from './components/PaymentForm';
import { VendorEditor } from './components/VendorForm';
import { Toaster } from './components/ui/Toast';
import { ConfirmHost } from './components/ui/Confirm';
import { Onboarding } from './components/Onboarding';
import { usePrefs } from './lib/prefs';
import { useStore } from './lib/store';

export function App() {
  const onboarded = usePrefs((s) => s.onboarded);
  // Existing data (e.g. restored or synced) counts as set up.
  const hasData = useStore((s) => s.data.settings.updatedAt > 0 || s.data.expenses.length > 0);

  if (!onboarded && !hasData) {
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
          <Route index element={<Dashboard />} />
          <Route path="expenses" element={<Expenses />} />
          <Route path="vendors" element={<Vendors />} />
          <Route path="vendors/:id" element={<VendorDetail />} />
          <Route path="budget" element={<Budget />} />
          <Route path="reports" element={<Reports />} />
          <Route path="settings" element={<Settings />} />
          <Route path="more" element={<More />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <ExpenseDetail />
      <ExpenseEditor />
      <PaymentEditor />
      <VendorEditor />
      <ConfirmHost />
      <Toaster />
    </BrowserRouter>
  );
}
