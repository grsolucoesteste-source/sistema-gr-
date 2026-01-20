
"use client";

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppHeader } from "@/components/layout/app-header";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { AnalyticsPageviewLogger } from "@/components/layout/AnalyticsPageviewLogger";
import { Loader2 } from 'lucide-react';
import { hasPermission } from '@/lib/permissions';
import { useToast } from "@/hooks/use-toast";
import { FirebaseErrorListener } from '@/components/layout/FirebaseErrorListener';
import { SessionTimeoutProvider } from '@/components/session-timeout-provider';

export default function AppLayout({ children }: { children: ReactNode }) {
  const { user, loading: authLoading, employee, isRoleLoading } = useAuth();
  const { selectedStore, loadingStores, refreshAvailableStores } = useStore();
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  useEffect(() => {
    // Quando o usuário é autenticado, atualiza a lista de lojas disponíveis.
    if (user) {
      refreshAvailableStores();
    }
  }, [user, refreshAvailableStores]);

  useEffect(() => {
    // Wait until auth and role information is resolved
    if (!authLoading && user === null) {
      router.replace('/login');
      return;
    }

    if (user && !isRoleLoading && !loadingStores) {
      const exemptedPaths = ['/selecionar-loja', '/lojas/nova'];

      // Redirect to store selection if no store is selected and not on an exempted path
      if (!selectedStore && !exemptedPaths.includes(pathname)) {
        router.replace('/selecionar-loja');
        return;
      }

      // Enforce role-based permissions once a store is selected
      if (selectedStore && !exemptedPaths.includes(pathname) && !hasPermission(employee, pathname)) {
        toast({
          title: "Acesso Negado",
          description: "Você não tem permissão para acessar esta página.",
          variant: "destructive",
        });
        router.replace('/dashboard'); // Redirect to a safe, default page
      }
    }
  }, [user, authLoading, selectedStore, loadingStores, router, pathname, employee, isRoleLoading, toast]);

  const isLoadingCoreData = authLoading || (user && (loadingStores || isRoleLoading));
  const needsStoreSelectionRedirect = user && !selectedStore && !loadingStores && !['/selecionar-loja', '/lojas/nova'].includes(pathname);

  if (isLoadingCoreData || needsStoreSelectionRedirect) {
    return (
      <div className="flex min-h-screen w-full bg-muted/40 dark:bg-background items-center justify-center">
        <div className="flex flex-col items-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
          <p className="text-muted-foreground">
            {authLoading && "Autenticando..."}
            {user && loadingStores && "Carregando lojas..."}
            {user && isRoleLoading && "Verificando permissões..."}
            {needsStoreSelectionRedirect && "Redirecionando para seleção de loja..."}
          </p>
        </div>
      </div>
    );
  }

  // This second check prevents a flash of content for non-authed users or those without a role trying to access a protected page.
  // The useEffect handles the redirect logic, this just prevents rendering the protected layout.
  if (!user || (!selectedStore && !['/selecionar-loja', '/lojas/nova'].includes(pathname))) {
    return null;
  }

  return (
    <SessionTimeoutProvider>
      <AnalyticsPageviewLogger>
        <SidebarProvider defaultOpen>
          <FirebaseErrorListener />
          <div className="flex min-h-screen w-full bg-muted/40 dark:bg-background">
            <AppSidebar />
            <div className="flex flex-col flex-1 sm:gap-4 sm:py-4">
              <AppHeader />
              <main className="flex-1 p-4 sm:px-6 sm:py-0 gap-4 overflow-auto">
                {children}
              </main>
            </div>
          </div>
        </SidebarProvider>
      </AnalyticsPageviewLogger>
    </SessionTimeoutProvider>
  );
}
