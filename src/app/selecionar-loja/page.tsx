
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import type { Store as StoreType } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Loader2, Store, PlusCircle } from "lucide-react";
import Image from "next/image";
import { APP_NAME, LOGO_URL, LOGO_AI_HINT } from "@/lib/constants";

export default function SelecionarLojaPage() {
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();
  const { setSelectedStore, availableStores, loadingStores, refreshAvailableStores } = useStore();
  const [isSelecting, setIsSelecting] = React.useState(false);

  React.useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [user, authLoading, router]);

  const handleStoreSelect = (store: StoreType) => {
    setIsSelecting(true);
    setSelectedStore(store);
    router.push("/dashboard"); 
  };
  
  const handleCreateStore = () => {
    router.push("/lojas/nova"); 
  };

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  if (authLoading || (user && loadingStores)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-background p-4">
        <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
        <p className="text-muted-foreground">Carregando informações...</p>
      </div>
    );
  }
  
  if (!user) return null; 

  return (
    <main className="flex flex-col items-center justify-center min-h-screen bg-background p-4">
      <Card className="w-full max-w-2xl shadow-2xl">
        <CardHeader className="text-center">
           <div className="flex justify-center mb-6">
            <Image 
                src={LOGO_URL} 
                alt={`${APP_NAME} Logo`}
                width={150} 
                height={50}
                data-ai-hint={LOGO_AI_HINT}
                className="rounded-md"
            />
          </div>
          <CardTitle className="text-3xl font-bold tracking-tight font-headline">Selecione uma Loja</CardTitle>
          <CardDescription>Escolha a loja que você deseja acessar.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {availableStores.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              <p className="mb-2">Você ainda não tem acesso a nenhuma loja.</p>
              <p className="text-sm">Entre em contato com o administrador ou crie uma nova loja.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[40vh] overflow-y-auto p-1">
              {availableStores.map((store) => (
                <Card 
                  key={store.id} 
                  className="hover:shadow-lg transition-shadow cursor-pointer hover:border-primary"
                  onClick={() => handleStoreSelect(store)}
                >
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <Store className="h-8 w-8 text-primary" />
                      <div>
                        <CardTitle className="text-xl">{store.name}</CardTitle>
                        <CardDescription className="text-xs">ID: {store.id}</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                   {isSelecting && <CardContent><Loader2 className="h-5 w-5 animate-spin text-primary mx-auto" /></CardContent>}
                </Card>
              ))}
            </div>
          )}
           <div className="flex justify-center mt-4">
            <Button variant="outline" onClick={refreshAvailableStores} disabled={loadingStores}>
              {loadingStores ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
              Atualizar Lojas
            </Button>
          </div>
        </CardContent>
        <CardFooter className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-6 border-t">
           <Button onClick={handleCreateStore} variant="default" className="w-full sm:w-auto">
            <PlusCircle className="mr-2 h-4 w-4" /> Criar Nova Loja
          </Button>
          <Button onClick={handleLogout} variant="outline" className="w-full sm:w-auto">
            Sair (Logout)
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
