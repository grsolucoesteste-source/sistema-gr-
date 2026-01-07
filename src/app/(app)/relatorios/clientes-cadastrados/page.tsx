
"use client";

import * as React from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users, ArrowLeft, Loader2, Store, Search, FileText, FileSpreadsheet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, where, orderBy } from "firebase/firestore";
import type { Customer } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ClientesCadastradosPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();
  const { toast } = useToast();

  const [customers, setCustomers] = React.useState<Customer[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [searchTerm, setSearchTerm] = React.useState("");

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
      const q = query(customersCollectionRef, where("storeId", "==", selectedStore.id), orderBy("name"));
      const data = await getDocs(q);
      const fetchedCustomers: Customer[] = data.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<Customer, 'id'>),
      }));
      setCustomers(fetchedCustomers);
    } catch (error) {
      console.error("Error fetching customers for report:", error);
      toast({ title: "Erro ao buscar clientes", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [customersCollectionRef, selectedStore, toast]);

  React.useEffect(() => {
    if (user && selectedStore) {
      fetchCustomers();
    } else {
      setIsLoading(false);
      setCustomers([]);
    }
  }, [user, selectedStore, fetchCustomers]);

  const filteredCustomers = React.useMemo(() => {
    if (!searchTerm) return customers;
    const lowerSearchTerm = searchTerm.toLowerCase();
    return customers.filter(customer =>
      customer.name.toLowerCase().includes(lowerSearchTerm) ||
      (customer.email && customer.email.toLowerCase().includes(lowerSearchTerm)) ||
      (customer.cpf && customer.cpf.includes(searchTerm)) ||
      (customer.cnpj && customer.cnpj.includes(searchTerm))
    );
  }, [customers, searchTerm]);
  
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
        title="Relatório de Clientes Cadastrados"
        description="Visualize e filtre a lista de todos os clientes registrados."
         actionButton={
            <Button variant="outline" onClick={() => router.push('/relatorios')}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para Relatórios
            </Button>
        }
      />

       <Card className="mb-6 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-medium">Filtros e Exportação</CardTitle>
        </CardHeader>
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-grow w-full md:w-auto">
            <Label htmlFor="searchCustomer" className="mb-1 block text-sm font-medium">
              <Search className="inline h-4 w-4 mr-1 align-text-bottom" />
              Buscar Cliente
            </Label>
            <Input 
              id="searchCustomer" 
              placeholder="Nome, e-mail, CPF/CNPJ..." 
              value={searchTerm} 
              onChange={(e) => setSearchTerm(e.target.value)} 
              className="bg-input h-10"
              disabled={!selectedStore || globalLoading}
            />
          </div>
          <div className="flex gap-2 mt-auto">
            <Button variant="outline" disabled={globalLoading || !selectedStore || filteredCustomers.length === 0}>
                <FileText className="mr-2 h-4 w-4" /> Exportar PDF
            </Button>
            <Button variant="outline" disabled={globalLoading || !selectedStore || filteredCustomers.length === 0}>
                <FileSpreadsheet className="mr-2 h-4 w-4" /> Exportar Excel
            </Button>
          </div>
        </CardContent>
      </Card>

      {!selectedStore ? (
        <div className="text-center text-muted-foreground py-12">
          <Store className="h-16 w-16 mx-auto mb-4 text-primary" />
          <p className="text-xl">Nenhuma loja selecionada.</p>
        </div>
      ) : globalLoading ? (
        <div className="flex justify-center items-center py-10"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>
      ) : (
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>CPF/CNPJ</TableHead>
                <TableHead>E-mail</TableHead>
                <TableHead>Telefone</TableHead>
                <TableHead>Cidade</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCustomers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-12">
                      {searchTerm ? "Nenhum cliente encontrado com o termo buscado." : "Nenhum cliente cadastrado nesta loja."}
                    </TableCell>
                  </TableRow>
              ) : (
                filteredCustomers.map(customer => (
                  <TableRow key={customer.id}>
                    <TableCell className="font-medium">{customer.name}</TableCell>
                    <TableCell>{customer.cpf || customer.cnpj || '-'}</TableCell>
                    <TableCell>{customer.email || '-'}</TableCell>
                    <TableCell>{customer.phone || '-'}</TableCell>
                    <TableCell>{customer.address?.city || '-'}</TableCell>
                    <TableCell>{customer.status}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
         {filteredCustomers.length > 0 && (
             <CardFooter className="py-4 border-t">
                <p className="text-sm text-muted-foreground">Total de clientes exibidos: {filteredCustomers.length}</p>
             </CardFooter>
           )}
      </Card>
      )}
    </div>
  );
}
