
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { PlusCircle, Edit, Trash2, Loader2, Phone, Mail, MapPin, FileTextIcon, Store } from "lucide-react";
import type { Customer, CustomerStatus } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle as ShadcnCardTitle, CardDescription as ShadcnCardDescription, CardFooter as ShadcnCardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, deleteDoc, doc, query, where } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useRouter } from "next/navigation";
import { errorEmitter } from "@/lib/firebase/error-emitter";
import { FirestorePermissionError } from "@/lib/firebase/errors";
import { Input } from "@/components/ui/input";

export default function ClientesPage() {
  const router = useRouter();
  const [customers, setCustomers] = React.useState<Customer[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [deletingCustomerId, setDeletingCustomerId] = React.useState<string | null>(null);
  const [statusFilter, setStatusFilter] = React.useState<CustomerStatus | "all">("all");
  const [searchTerm, setSearchTerm] = React.useState("");
  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();

  const customersCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "customers");
  }, [user, selectedStore]);

  const fetchCustomers = React.useCallback(async () => {
    if (!customersCollectionRef || !selectedStore) {
      setIsLoading(false);
      setCustomers([]);
      return;
    }
    setIsLoading(true);
    try {
      const q = query(customersCollectionRef, where("storeId", "==", selectedStore.id));
      const snap = await getDocs(q);
      const fetched: Customer[] = snap.docs.map((d) => ({
        ...(d.data() as Omit<Customer, "id">),
        id: d.id,
      }));
      fetched.sort((a, b) => a.name.localeCompare(b.name));
      setCustomers(fetched);
    } catch (error) {
      console.error("Error fetching customers:", error);
      const permissionError = new FirestorePermissionError({
        path: customersCollectionRef.path,
        operation: 'list',
        error,
      });
      errorEmitter.emit('permission-error', permissionError);
      setCustomers([]);
    } finally {
      setIsLoading(false);
    }
  }, [customersCollectionRef, selectedStore]);

  React.useEffect(() => {
    if (user && selectedStore) {
      fetchCustomers();
    } else {
      setIsLoading(false);
      setCustomers([]);
    }
  }, [user, selectedStore, fetchCustomers]);

  const handleDelete = async (customerId: string) => {
    if (!selectedStore) {
      toast({ title: "Erro", description: "Nenhuma loja selecionada.", variant: "destructive" });
      return;
    }
    setDeletingCustomerId(customerId);
    try {
      const customerDoc = doc(db, "customers", customerId);
      await deleteDoc(customerDoc);
      toast({ title: "Cliente excluído!", description: "O cliente foi removido com sucesso." });
      fetchCustomers();
    } catch (error) {
      const permissionError = new FirestorePermissionError({
          path: `customers/${customerId}`,
          operation: 'delete',
          error,
      });
      errorEmitter.emit('permission-error', permissionError);
    } finally {
      setDeletingCustomerId(null);
    }
  };

  const filteredCustomers = React.useMemo(() => {
    return customers
      .filter(c => statusFilter === 'all' || c.status === statusFilter)
      .filter(c => 
        searchTerm === '' ||
        c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.email && c.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (c.cpf && c.cpf.includes(searchTerm)) ||
        (c.cnpj && c.cnpj.includes(searchTerm))
      );
  }, [customers, statusFilter, searchTerm]);

  const getStatusBadgeVariant = (status: CustomerStatus) => {
    switch (status) {
      case "Ativo": return "default";
      case "Inativo": return "destructive";
      default: return "outline";
    }
  };

  const globalLoading = isLoading || loadingStores;

  if (globalLoading && !selectedStore) {
    return (
      <div className="container mx-auto py-8 flex justify-center items-center h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ml-2">Aguardando seleção da loja...</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Clientes"
        description={selectedStore ? `Gerencie sua base de clientes da loja: ${selectedStore.name}` : "Gerencie sua base de clientes."}
        actionButton={
          <Button onClick={() => router.push("/clientes/novo")} className="bg-primary hover:bg-primary/90 text-primary-foreground" disabled={!selectedStore || globalLoading}>
            <PlusCircle className="mr-2 h-4 w-4" /> Novo Cliente
          </Button>
        }
      />

      <Card className="mb-6 shadow-md">
        <CardHeader className="p-4 border-b">
          <ShadcnCardTitle className="text-lg font-medium">Filtros</ShadcnCardTitle>
        </CardHeader>
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-end">
            <div className="w-full md:flex-grow">
                <Label htmlFor="searchTerm">Buscar Cliente</Label>
                <Input
                    id="searchTerm"
                    placeholder="Nome, e-mail, CPF/CNPJ..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="bg-input mt-1"
                    disabled={globalLoading}
                />
            </div>
            <div className="w-full md:w-auto">
                <Label htmlFor="statusFilter">Filtrar por Situação:</Label>
                <Select
                  value={statusFilter}
                  onValueChange={(value: CustomerStatus | "all") => setStatusFilter(value)}
                  disabled={globalLoading}
                >
                  <SelectTrigger id="statusFilter" className="w-full md:w-[180px] bg-input mt-1">
                    <SelectValue placeholder="Filtrar por status..." />
                  </SelectTrigger>
                  <SelectContent className="bg-popover">
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="Ativo">Ativo</SelectItem>
                    <SelectItem value="Inativo">Inativo</SelectItem>
                  </SelectContent>
                </Select>
            </div>
            {globalLoading && selectedStore && <Loader2 className="h-5 w-5 animate-spin text-primary self-center" />}
        </CardContent>
      </Card>

      {!selectedStore ? (
        <div className="text-center text-muted-foreground py-12">
          <Store className="h-16 w-16 mx-auto mb-4 text-primary" />
          <p className="text-xl">Nenhuma loja selecionada.</p>
          <p>Por favor, selecione uma loja para visualizar os clientes.</p>
          <Button onClick={() => router.push("/selecionar-loja")} className="mt-6">
            Selecionar Loja
          </Button>
        </div>
      ) : globalLoading ? (
        <div className="flex justify-center items-center h-[calc(100vh-400px)]">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </div>
      ) : filteredCustomers.length === 0 ? (
        <div className="text-center text-muted-foreground py-12">
          Nenhum cliente encontrado {statusFilter !== "all" || searchTerm ? `com os filtros aplicados` : ""} para esta loja.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCustomers.map((customer) => (
            <Card key={customer.id} className="shadow-lg flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                  <ShadcnCardTitle className="text-xl font-semibold font-headline break-words">
                    {customer.name}
                  </ShadcnCardTitle>
                  <Badge variant={getStatusBadgeVariant(customer.status)} className="ml-2 shrink-0">
                    {customer.status}
                  </Badge>
                </div>
                <ShadcnCardDescription className="text-sm text-muted-foreground pt-1">
                  {customer.customerType}
                </ShadcnCardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm flex-grow">
                {(customer.cpf || customer.cnpj) && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <FileTextIcon className="h-4 w-4 text-primary" />
                    <span>{customer.customerType === "Pessoa Física" ? `CPF: ${customer.cpf}` : `CNPJ: ${customer.cnpj}`}</span>
                  </div>
                )}
                {customer.email && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Mail className="h-4 w-4 text-primary" />
                    <a href={`mailto:${customer.email}`} className="hover:underline truncate">{customer.email}</a>
                  </div>
                )}
                {customer.phone && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="h-4 w-4 text-primary" />
                    <a href={`tel:${customer.phone}`} className="hover:underline">{customer.phone}</a>
                  </div>
                )}
                {(customer.address?.city || customer.address?.state) && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <MapPin className="h-4 w-4 text-primary" />
                    <span>
                      {customer.address?.city}
                      {customer.address?.city && customer.address?.state ? " - " : ""}
                      {customer.address?.state}
                    </span>
                  </div>
                )}
              </CardContent>
              <ShadcnCardFooter className="border-t p-4 mt-auto">
                <div className="flex justify-end w-full space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push(`/clientes/${customer.id}/editar`)}
                    disabled={globalLoading || !!deletingCustomerId}
                    className="gap-1.5"
                  >
                    <Edit className="h-4 w-4" /> Editar
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleDelete(customer.id)}
                    disabled={globalLoading || !!deletingCustomerId}
                    className="gap-1.5"
                  >
                    {deletingCustomerId === customer.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    Excluir
                  </Button>
                </div>
              </ShadcnCardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

    