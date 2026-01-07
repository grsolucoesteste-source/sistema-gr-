
"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  useSidebar,
} from "@/components/ui/sidebar";
import { NAV_LINKS, LOGO_URL as CONST_FALLBACK_LOGO_URL, LOGO_AI_HINT as CONST_LOGO_AI_HINT, APP_NAME as CONST_APP_NAME } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { LogOut, Loader2, Shield } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import type { CompanySettings } from "@/lib/types";
import { hasPermission } from "@/lib/permissions";
import { StoreSwitcher } from "./store-switcher";
import { useUserProfile } from "@/contexts/user-profile-context";

export function AppSidebar() {
  const pathname = usePathname();
  const { state: sidebarVisualState } = useSidebar();
  const router = useRouter();
  const { user, logout, loading: authLoading, employee } = useAuth();
  const { selectedStore, clearSelectedStore, loadingStores } = useStore();
  const { userProfile } = useUserProfile();
  const { toast } = useToast();

  const [logoUrl, setLogoUrl] = React.useState<string>(CONST_FALLBACK_LOGO_URL); // Default to fallback
  const [isLoadingLogo, setIsLoadingLogo] = React.useState(false);
  const [isClient, setIsClient] = React.useState(false);

  // Split NAV_LINKS into main and bottom sections
  const mainNavLinks = React.useMemo(() => NAV_LINKS.filter(link => !link.bottom), []);
  const bottomNavLinks = React.useMemo(() => NAV_LINKS.filter(link => link.bottom), []);


  React.useEffect(() => {
    setIsClient(true);
  }, []);

  React.useEffect(() => {
    const fetchStoreLogo = async () => {
      if (selectedStore?.id) {
        setIsLoadingLogo(true);
        try {
          const settingsDocRef = doc(db, "companySettings", selectedStore.id);
          const docSnap = await getDoc(settingsDocRef);
          if (docSnap.exists()) {
            const settings = docSnap.data() as CompanySettings;
            if (settings.logoUrl) {
              setLogoUrl(settings.logoUrl);
            } else {
              setLogoUrl(CONST_FALLBACK_LOGO_URL);
            }
          } else {
            setLogoUrl(CONST_FALLBACK_LOGO_URL);
          }
        } catch (error) {
          console.error("Error fetching store logo:", error);
          setLogoUrl(CONST_FALLBACK_LOGO_URL); // Fallback on error
        } finally {
          setIsLoadingLogo(false);
        }
      } else {
        setLogoUrl(CONST_FALLBACK_LOGO_URL); // No store selected, use fallback
        setIsLoadingLogo(false);
      }
    };
    fetchStoreLogo();
  }, [selectedStore]);


  const handleLogout = async () => {
    try {
      clearSelectedStore();
      await logout();
      toast({ title: "Logout realizado com sucesso!" });
      router.push("/");
    } catch (error) {
      toast({ title: "Erro ao fazer logout", description: "Tente novamente.", variant: "destructive" });
      console.error("Logout error in sidebar:", error);
    }
  };



  const userInitials = user?.email ? user.email.substring(0, 2).toUpperCase() : "U";

  return (
    <Sidebar collapsible="icon" className="border-r">
      <SidebarHeader className="p-4 flex items-center gap-3">
        {isLoadingLogo || !isClient ? (
          <>
            <div style={{ width: 32, height: 32 }} className="bg-muted rounded-md animate-pulse"></div>
            <span className={cn(
              "font-semibold text-lg font-headline animate-pulse bg-muted text-transparent rounded",
              sidebarVisualState === "collapsed" && "hidden"
            )}>
              {CONST_APP_NAME}
            </span>
          </>
        ) : (
          <>
            {logoUrl && (
              <Image
                src={logoUrl}
                alt={`${CONST_APP_NAME} Logo`}
                width={32}
                height={32}
                data-ai-hint={CONST_LOGO_AI_HINT}
                className="rounded-md object-contain"
                onError={() => setLogoUrl(CONST_FALLBACK_LOGO_URL)} // Fallback if custom logo fails to load
              />
            )}
            <span className={cn(
              "font-semibold text-lg font-headline",
              sidebarVisualState === "collapsed" && "hidden"
            )}>
              {CONST_APP_NAME}
            </span>
          </>
        )}
      </SidebarHeader>

      <SidebarContent className="flex-grow p-2">
        <StoreSwitcher className="mb-2" />
        <SidebarMenu>
          {mainNavLinks.map((link) => (
            hasPermission(employee, link.href) && (
              <SidebarMenuItem key={link.href}>
                <Link href={link.href} >
                  <SidebarMenuButton
                    asChild={false}
                    isActive={pathname.startsWith(link.href)}
                    tooltip={{ children: link.label, className: "capitalize" }}
                    className="justify-start"
                    disabled={!selectedStore && link.href !== '/selecionar-loja' && link.href !== '/lojas/nova'}
                  >
                    <link.icon className="h-5 w-5" />
                    <span className={cn(sidebarVisualState === "collapsed" && "hidden", "ml-2")}>
                      {link.label}
                    </span>
                  </SidebarMenuButton>
                </Link>
              </SidebarMenuItem>
            )
          ))}
        </SidebarMenu>
      </SidebarContent>

      <SidebarFooter className="p-2 mt-auto">
        <SidebarMenu>
          {bottomNavLinks.map((link) => (
            hasPermission(employee, link.href) && (
              <SidebarMenuItem key={link.href}>
                <Link href={link.href} >
                  <SidebarMenuButton
                    asChild={false}
                    isActive={pathname.startsWith(link.href)}
                    tooltip={{ children: link.label, className: "capitalize" }}
                    className="justify-start"
                    disabled={!selectedStore && link.href !== '/selecionar-loja' && link.href !== '/lojas/nova'}
                  >
                    <link.icon className="h-5 w-5" />
                    <span className={cn(sidebarVisualState === "collapsed" && "hidden", "ml-2")}>
                      {link.label}
                    </span>
                  </SidebarMenuButton>
                </Link>
              </SidebarMenuItem>
            )
          ))}
        </SidebarMenu>
        <Separator className="my-2" />

        {userProfile?.isSuperAdmin && (
          <Button
            variant="ghost"
            className={cn(
              "w-full justify-start text-amber-500 hover:bg-amber-500/10 hover:text-amber-600 mb-1",
              sidebarVisualState === "collapsed" && "justify-center px-2"
            )}
            onClick={() => router.push("/admin")}
            aria-label="Painel Admin"
            title="Painel Admin"
          >
            <Shield className="h-5 w-5" />
            <span className={cn(sidebarVisualState === "collapsed" && "hidden", "ml-2")}>Painel Admin</span>
          </Button>
        )}

        <div className={cn("flex items-center p-2 space-x-3", sidebarVisualState === "collapsed" && "justify-center")}>
          <Avatar className="h-8 w-8">
            <AvatarImage src={user?.photoURL || "https://placehold.co/40x40.png"} alt="User Avatar" data-ai-hint="person avatar" />
            <AvatarFallback>{userInitials}</AvatarFallback>
          </Avatar>
          <div className={cn("flex flex-col truncate", sidebarVisualState === "collapsed" && "hidden")}>
            <span className="text-sm font-medium text-sidebar-foreground truncate">{user?.displayName || user?.email?.split('@')[0] || "Usuário"}</span>
            <span className="text-xs text-sidebar-foreground/70 truncate">{user?.email || ""}</span>
          </div>
        </div>
        <Button
          variant="ghost"
          className={cn(
            "w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            sidebarVisualState === "collapsed" && "justify-center px-2"
          )}
          onClick={handleLogout}
          disabled={authLoading}
          aria-label="Sair"
          title="Sair"
        >
          <LogOut className="h-5 w-5" />
          <span className={cn(sidebarVisualState === "collapsed" && "hidden", "ml-2")}>{authLoading ? "Saindo..." : "Sair"}</span>
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
