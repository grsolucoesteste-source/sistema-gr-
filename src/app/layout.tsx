
"use client"; // Adicionado para permitir o uso de hooks e contexto diretamente aqui

import type { ReactNode } from "react";
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/contexts/auth-context";
import { StoreProvider } from "@/contexts/store-context";
import { ThemeProvider } from "@/contexts/theme-context";
import { UserProfileProvider } from "@/contexts/user-profile-context";

// A metadata foi removida porque este arquivo agora é um Client Component.
// A metadata deve ser gerenciada em um Server Component pai, se necessário, ou através do arquivo de layout de nível superior, se houver.

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <title>VendaRapida</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased">
        <ThemeProvider>
          <AuthProvider>
            <UserProfileProvider>
              <StoreProvider>
                {children}
                <Toaster />
              </StoreProvider>
            </UserProfileProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
