"use client";

import * as React from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Network, ArrowLeft, Loader2, Store as StoreIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useStore as useAppStore } from "@/contexts/store-context";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, where, orderBy, Timestamp } from "firebase/firestore";
import type { StoreTransfer } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";

export default function TransferenciasEntreLojasReportPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { availableStores, loadingStores } = useAppStore();
  const { toast } = useToast();

  const [transfers, setTransfers] = React.useState<StoreTransfer[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  const transfersCollectionRef = React.useMemo(() => collection(db, "storeTransfers"), []);

  const fetchTransfers = React.useCallback(async () => {
    if (!user || availableStores.length === 0) {
      setIsLoading(false);
      setTransfers([]);
      return;
    }
    setIsLoading(true);
    try {
      const storeIds = availableStores.map(s => s.id);
      const sourceQuery = query(transfersCollectionRef, where("sourceStoreId", "in", storeIds), orderBy("transferDate", "desc"));
      const destQuery = query(transfersCollectionRef, where("destinationStoreId", "in", storeIds), orderBy("transferDate", "desc"));

      const [sourceSnapshot, destSnapshot] = await Promise.all([getDocs(sourceQuery), getDocs(destQuery)]);
      
      const fetchedTransfersMap = new Map<string, StoreTransfer>();
      
      const processSnapshot = (snapshot: any) => {
        snapshot.docs.forEach((doc: any) => {
          if (!fetchedTransfersMap.has(doc.id)) {
            const data = doc.data();
            fetchedTransfersMap.set(doc.id, {
              id: doc.id,
              ...data,
              transferDate: (data.transferDate as Timestamp)?.toDate() || new Date(),
            } as StoreTransfer);
          }
        });
      };
      
      processSnapshot(sourceSnapshot);
      processSnapshot(destSnapshot);
      
      const combinedTransfers = Array.from(fetchedTransfersMap.values()).sort((a,b) => b.transferDate.getTime() - a.transferDate.getTime());
      
      setTransfers(combinedTransfers);

    } catch (error) {
      console.error("Error fetching transfers report:", error);
      toast({ title: "Erro ao buscar transferências", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [user, availableStores, transfersCollectionRef, toast]);

  React.useEffect(() => {
    if (!loadingStores) {
        fetchTransfers();
    }
  }, [loadingStores, fetchTransfers]);

  const globalLoading = isLoading || loadingStores;
  
  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Relatório de Transferências entre Lojas"
        description="Acompanhe as transferências de estoque realizadas entre suas lojas."
        actionButton={
          <Button variant="outline" onClick={() => router.push('/relatorios')}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para Relatórios
          </Button>
        }
      />
      {globalLoading ? (
         <div className="flex justify-center items-center py-10"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>
      ) : availableStores.length < 2 ? (
        <Card>
            <CardHeader>
                <CardTitle>Transferências</CardTitle>
            </CardHeader>
            <CardContent className="h-[200px] flex items-center justify-center bg-muted/30 rounded-md">
                <div className="text-center text-muted-foreground">
                    <Network className="h-16 w-16 mx-auto mb-2 text-primary" /> 
                    <p>Você precisa de pelo menos duas lojas para realizar ou visualizar transferências.</p>
                </div>
            </CardContent>
        </Card>
      ) : (
      <Card className="shadow-xl">
        <CardHeader>
          <CardTitle>Histórico de Transferências</CardTitle>
          <CardDescription>
            Este relatório lista as transferências de produtos entre as lojas da sua rede.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Origem</TableHead>
                <TableHead>Destino</TableHead>
                <TableHead className="text-center">Itens</TableHead>
                <TableHead>Observações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transfers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-12">
                    Nenhuma transferência encontrada.
                  </TableCell>
                </TableRow>
              ) : (
                transfers.map((transfer) => (
                  <TableRow key={transfer.id}>
                    <TableCell>{new Date(transfer.transferDate).toLocaleDateString('pt-BR')}</TableCell>
                    <TableCell className="font-medium">{transfer.sourceStoreName}</TableCell>
                    <TableCell className="font-medium">{transfer.destinationStoreName}</TableCell>
                    <TableCell className="text-center">{transfer.items.reduce((sum, item) => sum + item.quantityTransferred, 0)}</TableCell>
                    <TableCell className="truncate max-w-xs" title={transfer.notes}>{transfer.notes || "-"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
        {transfers.length > 0 && (
            <CardFooter className="py-4 border-t">
                <p className="text-sm text-muted-foreground">Total de transferências: {transfers.length}</p>
            </CardFooter>
        )}
      </Card>
      )}
    </div>
  );
}
