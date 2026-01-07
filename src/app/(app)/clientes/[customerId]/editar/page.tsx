
"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { CustomerForm } from "@/components/customers/customer-form";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import type { Customer } from "@/lib/types";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";

type CustomerFormData = Omit<Customer, 'id' | 'storeId'>;

export default function EditarClientePage() {
  const params = useParams();
  const customerId = params.customerId as string;
  const router = useRouter();
  const { toast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const { selectedStore } = useStore();

  const [customer, setCustomer] = React.useState<Customer | null>(null);
  const [isLoadingData, setIsLoadingData] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (authLoading || !selectedStore) return;
    if (!user) {
      setIsLoadingData(false);
      return;
    }
    if (customerId && selectedStore) {
      const fetchCustomer = async () => {
        setIsLoadingData(true);
        try {
          const customerDocRef = doc(db, "customers", customerId);
          const customerDocSnap = await getDoc(customerDocRef);
          if (customerDocSnap.exists()) {
            const customerData = customerDocSnap.data() as Customer;
            if (customerData.storeId === selectedStore.id) {
              setCustomer({ ...customerData, id: customerDocSnap.id });
            } else {
              toast({ title: "Erro", description: "Cliente não encontrado nesta loja.", variant: "destructive" });
              router.replace("/clientes");
            }
          } else {
            toast({ title: "Erro", description: "Cliente não encontrado.", variant: "destructive" });
            router.replace("/clientes");
          }
        } catch (error) {
          toast({ title: "Erro ao Carregar", description: "Não foi possível carregar os dados do cliente.", variant: "destructive" });
          router.replace("/clientes");
        } finally {
          setIsLoadingData(false);
        }
      };
      fetchCustomer();
    } else {
      setIsLoadingData(false);
      if(!customerId){
        toast({ title: "Erro", description: "ID do cliente não fornecido.", variant: "destructive" });
      }
      if(!selectedStore){
         toast({ title: "Erro", description: "Nenhuma loja selecionada.", variant: "destructive" });
      }
      router.replace("/clientes");
    }
  }, [customerId, user, authLoading, selectedStore, router, toast]);

  const handleSubmit = async (data: CustomerFormData) => {
    if (!user || !selectedStore) {
      toast({ title: "Erro de Autenticação/Loja", description: "Faça login e selecione uma loja para continuar.", variant: "destructive" });
      return;
    }
    if (!customerId) {
        toast({ title: "Erro", description: "ID do cliente não encontrado.", variant: "destructive" });
        return;
    }
    setIsSubmitting(true);
    try {
      const customerDocRef = doc(db, "customers", customerId);
      await updateDoc(customerDocRef, data as Partial<Omit<Customer, 'storeId'>>);
      toast({ title: "Cliente Atualizado!", description: "Os dados do cliente foram salvos com sucesso." });
      router.push("/clientes");
    } catch (error) {
      console.error("Error updating customer:", error);
      toast({ title: "Erro ao Atualizar", description: "Não foi possível salvar as alterações do cliente.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const showLoader = authLoading || isLoadingData || !selectedStore;

  if (showLoader) {
    return (
      <div className="container mx-auto py-8 flex justify-center items-center h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ml-4">
            {authLoading && "Verificando autenticação..."}
            {!authLoading && !selectedStore && "Aguardando seleção de loja..."}
            {!authLoading && selectedStore && isLoadingData && "Carregando dados do cliente..."}
        </p>
      </div>
    );
  }
  
  if (!customer) {
    return (
      <div className="container mx-auto py-8 flex flex-col justify-center items-center h-[calc(100vh-200px)]">
        <p className="mb-4">Cliente não encontrado ou ocorreu um erro ao carregar.</p>
        <Button onClick={() => router.replace("/clientes")} variant="outline">
          Voltar para Clientes
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Editar Cliente"
        description="Atualize os dados do cliente selecionado."
      />
      <Card className="shadow-xl overflow-hidden">
        <CustomerForm
          initialData={customer} 
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
          submitButtonText="Salvar Alterações"
          onCancel={() => router.push("/clientes")}
          showCancelButton={true}
        />
      </Card>
    </div>
  );
}
