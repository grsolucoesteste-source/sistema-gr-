"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

/**
 * Página raiz que redireciona para a tela de login do sistema.
 */
export default function RootRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    // Redireciona para a página de login, que é o ponto de entrada do sistema.
    router.replace('/login');
  }, [router]);

  // Exibe um feedback de carregamento enquanto o redirecionamento ocorre.
  return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4 text-center">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="text-muted-foreground">Carregando sistema...</p>
        </div>
    </div>
  );
}
