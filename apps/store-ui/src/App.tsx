import { useState } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { ToastContainer } from './components/ToastContainer';
import { ConfirmUninstallModal } from './components/ConfirmUninstallModal';
import { ExplorePage } from './pages/ExplorePage';
import { AppDetailsPage } from './pages/AppDetailsPage';
import { LibraryPage } from './pages/LibraryPage';
import { DownloadsPage } from './pages/DownloadsPage';
import { SettingsPage } from './pages/SettingsPage';
import { AdminPage } from './pages/AdminPage';

function MainShell() {
  const { activeTab, selectedAppId } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderContent = () => {
    if (selectedAppId) return <AppDetailsPage />;
    switch (activeTab) {
      case 'explore':
        return <ExplorePage />;
      case 'library':
        return <LibraryPage />;
      case 'downloads':
        return <DownloadsPage />;
      case 'settings':
        return <SettingsPage />;
      case 'admin':
        return <AdminPage />;
      default:
        return <ExplorePage />;
    }
  };

  return (
    <div className="flex min-h-screen bg-[#09090b] text-zinc-100">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-7xl flex-1 p-5 sm:p-6 lg:p-8">
          {renderContent()}
        </main>
      </div>
      <ToastContainer />
      <ConfirmUninstallModal />
    </div>
  );
}

export function App() {
  return (
    <StoreProvider>
      <MainShell />
    </StoreProvider>
  );
}

export default App;
