
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { useRouter } from "next/navigation";
import { PlusCircle, ReceiptText, Eye, CheckCircle2, AlertCircle, XCircle, Clock, Ban } from "lucide-react";
import { useStore } from "@/contexts/store-context";
import type { FiscalNote, FiscalNoteStatus } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, where, orderBy, Timestamp } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

const getStatusInfo = (status: FiscalNoteStatus): { text: string; variant: "default" | "destructive" | "secondary" | "outline"; icon: React.ReactNode } | null => {
  if (!status) return null;
  switch (status) {
    case "autorizado":
      return { text: "Autorizado", variant: "default", icon: <CheckCircle2 className="h-3 w-3" /> };
    case "processando_autorizacao":
      return { text: "Processando", variant: "secondary", icon: <Clock className="h-3 w-3" /> };
    case "erro_autorizacao":
      return { text: "Rejeitado", variant: "destructive", icon: <AlertCircle className="h-3 w-3" /> };
    case "cancelado":
        return { text: "Cancelado", variant: "destructive", icon: <Ban className="h-3 w-3" /> };
    case "denegado":
        return { text: "Denegado", variant: "destructive", icon: <Ban className="h-3 w-3" /> };
    default:
      return null;
  }
};


export default function NfcePage() {
  const router = useRouter();
  const { selectedStore } = useStore();
  const { toast } = useToast();
  const { user } = useAuth();
  
  const [fiscalNotes, setFiscalNotes] = React.useState<FiscalNote[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  
  const fiscalNotesCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore || !db) return null;
    return collection(db, "fiscalNotes");
  }, [user, selectedStore]);


  const fetchData = React.useCallback(async () => {
    if (!fiscalNotesCollectionRef || !selectedStore) {
      setIsLoading(false);
      setFiscalNotes([]);
      return;
    }
    setIsLoading(true);
    try {
      let q = query(
        fiscalNotesCollectionRef,
        where("storeId", "==", selectedStore.id),
        where("nfeType", "==", "NFCe"), // Filter specifically for NFCe
        orderBy("issueDate", "desc")
      );
      
      const data = await getDocs(q);
      const fetchedNotes: FiscalNote[] = data.docs.map((docSnapshot) => {
        const noteData = docSnapshot.data();
        return {
          id: docSnapshot.id,
          ...(noteData as Omit<FiscalNote, 'id' | 'issueDate' | 'lastUpdatedAt'>),
          issueDate: (noteData.issueDate as Timestamp)?.toDate() || new Date(),
          lastUpdatedAt: (noteData.lastUpdatedAt as Timestamp)?.toDate() || new Date(),
        };
      });
      setFiscalNotes(fetchedNotes);

    } catch (error) {
      console.error("Error fetching NFC-e:", error);
      toast({ title: "Erro ao buscar NFC-e", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [fiscalNotesCollectionRef, selectedStore, toast]);

  React.useEffect(() => {
    if (user && selectedStore) {
      fetchData();
    } else {
      setIsLoading(false);
    }
  }, [user, selectedStore, fetchData]);


  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Gerenciador de NFC-e"
        description="Visualize e gerencie os cupons fiscais emitidos."
        actionButton={
          <Button onClick={() => router.push('/nfce/nova')} disabled={!selectedStore}>
            <PlusCircle className="mr-2 h-4 w-4" /> Nova NFC-e Manual
          </Button>
        }
      />
      <Card>
        <CardHeader>
            <CardTitle>Histórico de NFC-e</CardTitle>
            <CardDescription>
                Esta área lista todos os cupons fiscais (NFC-e) emitidos, permitindo a consulta.
            </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
           {isLoading ? (
            <div className="flex justify-center items-center h-64"><Loader2 className="h-8 w-8 animate-spin" /></div>
           ) : fiscalNotes.length === 0 ? (
             <div className="text-center text-muted-foreground p-16">
                <ReceiptText className="h-12 w-12 mx-auto mb-4 text-primary" />
                <p>Nenhum cupom fiscal encontrado.</p>
            </div>
           ) : (
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Número/Série</TableHead>
                        <TableHead>Data</TableHead>
                        <TableHead>Cliente</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Valor</TableHead>
                        <TableHead className="text-center">Ações</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {fiscalNotes.map((note) => {
                        const statusInfo = getStatusInfo(note.status);
                        return (
                             <TableRow key={note.id}>
                                <TableCell className="font-mono text-xs">{note.nfeNumber || 'N/A'}/{note.series || 'N/A'}</TableCell>
                                <TableCell>{format(new Date(note.issueDate), "dd/MM/yyyy HH:mm", { locale: ptBR })}</TableCell>
                                <TableCell>{note.customerName || "Consumidor Final"}</TableCell>
                                <TableCell>
                                    {statusInfo ? (
                                        <Badge variant={statusInfo.variant} className="flex items-center w-fit gap-1 text-xs">
                                            {statusInfo.icon} {statusInfo.text}
                                        </Badge>
                                    ) : <Badge variant="outline">{note.status}</Badge>}
                                </TableCell>
                                <TableCell className="text-right font-semibold text-primary">R$ {note.total.toFixed(2)}</TableCell>
                                <TableCell className="text-center">
                                    <Button asChild variant="outline" size="icon" disabled={!note.danfeUrl} title="Ver DANFE NFC-e">
                                        <a href={note.danfeUrl} target="_blank" rel="noopener noreferrer"><Eye className="h-4 w-4" /></a>
                                    </Button>
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
           )}
        </CardContent>
         {fiscalNotes.length > 0 &&
            <CardFooter className="py-4 border-t">
                <p className="text-sm text-muted-foreground">Total de cupons listados: {fiscalNotes.length}</p>
            </CardFooter>
          }
      </Card>
    </div>
  );
}
