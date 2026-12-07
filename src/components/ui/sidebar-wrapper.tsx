'use client';

import { useAuth } from '@/components/providers/auth-provider';
import { Sidebar } from '@/components/ui/sidebar';
import { sidebarHasAccount } from '@/components/ui/sidebar-load-plan';

interface SidebarWrapperProps {
  isSidebarOpen: boolean;
  setIsSidebarOpen: (open: boolean) => void;
}

export function SidebarWrapper({ isSidebarOpen, setIsSidebarOpen }: SidebarWrapperProps) {
  const { user, signOut, isAuthEnabled } = useAuth();

  if (!sidebarHasAccount({ authEnabled: isAuthEnabled, signedIn: Boolean(user) })) return null;

  return (
    <Sidebar 
      isOpen={isSidebarOpen}
      onClose={() => setIsSidebarOpen(false)}
      userEmail={user?.email}
      onSignOut={signOut}
    />
  );
} 
