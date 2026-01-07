
"use client";

import * as React from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CompanyDataForm } from "@/components/settings/company-data-form";
import { NFeSettingsForm } from "@/components/settings/nfe-settings-form";
import { useStore } from "@/contexts/store-context";
import { Loader2, Store as StoreIcon, Users, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import Link from "next/link";
import { GerenciadorDeSite } from "@/components/settings/site-manager";


export default function ConfiguracoesPage() {
  const { selectedStore, loadingStores } = useStore();
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();
  const [publicUrl, setPublicUrl] = React.useState("");
  const [isCopied, setIsCopied] = React.useState(false);

  React.useEffect(() => {
    if (typeof window !== "undefined" && selectedStore?.slug) {
      setPublicUrl(`${window.location.origin}/agendar/${selectedStore.slug}`);
    }
  }, [selectedStore]);
  
  const copyToClipboard = () => {
    navigator.clipboard.writeText(publicUrl).then(() => {
      toast({ title: "Link copiado para a área de transferência!" });
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    }, () => {
      toast({ title: "Falha ao copiar o link.", variant: "destructive" });
    });
  };

  if (loadingStores) {
    return (
      <div className="container mx-auto py-8 flex justify-center items-center h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ml-4">Carregando dados da loja...</p>
      </div>
    );
  }

  if (!selectedStore) {
    return (
      <div className="container mx-auto py-8">
        <PageHeader
          title="Configurações"
          description="Gerencie as configurações e dados fiscais da sua loja."
        />
        <div className="text-center text-muted-foreground py-12">
          <StoreIcon className="h-16 w-16 mx-auto mb-4 text-primary" />
          <p className="text-xl">Nenhuma loja selecionada.</p>
          <p>Por favor, selecione uma loja para acessar as configurações.</p>
          <Button onClick={() => router.push('/selecionar-loja')} className="mt-6">
            Selecionar Loja
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 flex flex-col h-full">
      <PageHeader
        title={`Configurações da Loja: ${selectedStore.name}`}
        description="Gerencie as configurações e dados fiscais da sua loja."
      />
      
      <Tabs defaultValue="companyData" className="w-full flex-1 flex flex-col min-h-0">
        <TabsList className="grid w-full grid-cols-1 md:grid-cols-4 mb-4 shrink-0 bg-muted">
          <TabsTrigger value="companyData">Dados da Empresa</TabsTrigger>
          <TabsTrigger value="nfeSettings">Config. Fiscal</TabsTrigger> 
          <TabsTrigger value="siteSettings">Site Público</TabsTrigger>
          <TabsTrigger value="securitySettings">Segurança e Usuários</TabsTrigger>
        </TabsList>
        
        <TabsContent value="companyData" className="flex-1 min-h-0">
          <Card className="h-full flex flex-col shadow-xl">
            <CompanyDataForm storeId={selectedStore.id} />
          </Card>
        </TabsContent>
        <TabsContent value="nfeSettings" className="flex-1 min-h-0">
           <Card className="h-full flex flex-col shadow-xl">
            <NFeSettingsForm storeId={selectedStore.id} />
           </Card>
        </TabsContent>
        <TabsContent value="siteSettings" className="flex-1 min-h-0">
          <GerenciadorDeSite storeId={selectedStore.id} />
        </TabsContent>
         <TabsContent value="securitySettings" className="flex-1 min-h-0">
            <Card className="h-full flex flex-col shadow-xl">
              <CardHeader>
                <CardTitle>Segurança e Acesso</CardTitle>
                <CardDescription>Gerencie as configurações de segurança da sua conta e acesso à loja.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <section>
                  <h3 className="text-lg font-semibold mb-3 text-primary border-b pb-1">Minha Conta</h3>
                  <div className="space-y-4">
                    <div>
                      <Label>Email</Label>
                      <Input type="email" value={user?.email || "Carregando..."} disabled className="bg-muted mt-1" />
                    </div>
                    <div>
                      <Button
                        variant="outline"
                        onClick={() => {
                          if (user?.email) {
                            // In a real scenario, you would call Firebase's sendPasswordResetEmail(auth, user.email)
                            toast({ title: "Redefinição de Senha", description: `Um email para redefinir sua senha será enviado para ${user.email} (funcionalidade pendente).` });
                          } else {
                            toast({ title: "Erro", description: "Email do usuário não disponível.", variant: "destructive" });
                          }
                        }}
                        disabled={!user}
                      >
                        Alterar Minha Senha
                      </Button>
                      <p className="text-xs text-muted-foreground mt-1">
                        Você receberá um e-mail para redefinir sua senha.
                      </p>
                    </div>
                  </div>
                </section>

                <Separator />

                <section>
                  <h3 className="text-lg font-semibold mb-3 text-primary border-b pb-1">Gerenciamento de Usuários da Loja</h3>
                  <p className="text-sm text-muted-foreground mb-2">
                    O gerenciamento detalhado de usuários (adicionar, remover, definir permissões de acesso ao sistema) é tipicamente realizado
                    através do <a href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer" className="underline text-primary hover:text-primary/80">Firebase Console</a> ou requer integrações de backend.
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Para gerenciar os funcionários associados a esta loja (registrados dentro do sistema para fins de vendas, comissões, etc.), acesse a seção de <Button variant="link" className="p-0 h-auto text-sm" asChild><Link href="/funcionarios">Funcionários</Link></Button>.
                  </p>
                  <div className="mt-4 p-4 border border-dashed rounded-md text-center text-muted-foreground">
                    <Users className="h-8 w-8 mx-auto mb-2 text-primary/70" />
                    Funcionalidades avançadas de gerenciamento de acesso à loja (convites, papéis de permissão específicos da aplicação) poderão ser implementadas aqui no futuro.
                  </div>
                </section>
              </CardContent>
            </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
