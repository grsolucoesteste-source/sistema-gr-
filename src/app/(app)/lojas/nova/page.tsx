
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import type { Store } from "@/lib/types";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useUserProfile } from "@/contexts/user-profile-context";
import { Loader2, Lock, AlertTriangle } from "lucide-react";
import { slugify } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

type StoreFormData = Pick<Store, 'name' | 'slug'>;

export default function NovaLojaPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const { refreshAvailableStores, loadingStores: contextLoadingStores, availableStores } = useStore();
  const { canCreateStore, getMaxStores, userProfile, isLoading: profileLoading } = useUserProfile();
  const [formData, setFormData] = React.useState<StoreFormData>({ name: "", slug: "" });
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const canCreate = canCreateStore(availableStores.length);
  const maxStores = getMaxStores();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Validação de limite
    if (!canCreate) {
      toast({
        title: "Limite Atingido",
        description: `Seu plano permite no máximo ${maxStores} loja(s). Faça upgrade para criar mais.`,
        variant: "destructive"
      });
      return;
    }

    if (!user) {
      toast({ title: "Erro de Autenticação", description: "Você precisa estar logado para criar uma loja.", variant: "destructive" });
      return;
    }
    if (!formData.name.trim() || !formData.slug?.trim()) {
      toast({ title: "Erro de Validação", description: "O nome e o slug da loja são obrigatórios.", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    try {
      const storesCollectionRef = collection(db, "stores");
      const newStoreData: Omit<Store, 'id' | 'createdAt'> = {
        name: formData.name,
        slug: formData.slug,
        ownerUserId: user.uid,
      };

      await addDoc(storesCollectionRef, {
        ...newStoreData,
        createdAt: serverTimestamp(),
      });

      toast({ title: "Loja Criada!", description: `A loja "${formData.name}" foi criada com sucesso.`, className: "bg-emerald-600 text-white" });
      await refreshAvailableStores();
      router.push("/selecionar-loja");
    } catch (error) {
      console.error("Error creating store:", error);
      toast({ title: "Erro ao Criar Loja", description: "Não foi possível criar a nova loja. O 'slug' pode já estar em uso.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    if (name === 'name') {
      const newSlug = slugify(value);
      setFormData({ name: value, slug: newSlug });
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  if (authLoading || contextLoadingStores || profileLoading) {
    return (
      <div className="container mx-auto py-8 flex justify-center items-center h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ml-4">Carregando...</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Criar Nova Loja"
        description="Preencha os dados para registrar uma nova loja no sistema."
      />
      <div className="flex justify-center">
        <Card className="w-full max-w-lg shadow-xl">
          <form onSubmit={handleSubmit}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Dados da Loja</CardTitle>
                <Badge variant={canCreate ? "outline" : "destructive"}>
                  {availableStores.length}/{maxStores} lojas
                </Badge>
              </div>
              <CardDescription>Insira o nome da sua nova loja.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!canCreate && (
                <Alert variant="destructive">
                  <Lock className="h-4 w-4" />
                  <AlertTitle>Limite de Lojas Atingido</AlertTitle>
                  <AlertDescription>
                    Seu plano <Badge variant="secondary" className="mx-1">{userProfile?.plan}</Badge>
                    permite no máximo {maxStores} loja(s).
                    Entre em contato para fazer upgrade.
                  </AlertDescription>
                </Alert>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="name">Nome da Loja*</Label>
                <Input
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="Ex: Minha Loja Incrível"
                  className="bg-input"
                  disabled={isSubmitting || !canCreate}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="slug">URL Pública (slug)*</Label>
                <Input
                  id="slug"
                  name="slug"
                  value={formData.slug}
                  onChange={handleInputChange}
                  placeholder="Ex: minha-loja-incrivel"
                  className="bg-input"
                  disabled={isSubmitting || !canCreate}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  URL pública será: seusite.com/agendar/{formData.slug || "..."}
                </p>
              </div>
            </CardContent>
            <CardFooter className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => router.back()} disabled={isSubmitting}>
                Cancelar
              </Button>
              <Button
                type="submit"
                className="bg-primary hover:bg-primary/90 text-primary-foreground"
                disabled={isSubmitting || !canCreate}
              >
                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {!canCreate ? <Lock className="mr-2 h-4 w-4" /> : null}
                {canCreate ? "Criar Loja" : "Limite Atingido"}
              </Button>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  );
}
