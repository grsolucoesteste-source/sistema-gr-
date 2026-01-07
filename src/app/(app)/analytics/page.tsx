
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Loader2, Filter, AlertTriangle, BarChartHorizontal } from "lucide-react";
import type { InternalAnalyticsEvent } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, where, orderBy, Timestamp } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { DatePickerWithRange } from "@/components/ui/date-picker-range";
import type { DateRange } from "react-day-picker";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function AnalyticsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();

  const [events, setEvents] = React.useState<InternalAnalyticsEvent[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>({
    from: new Date(new Date().setDate(new Date().getDate() - 7)), // Default to last 7 days
    to: new Date(),
  });

  const analyticsCollectionRef = React.useMemo(() => collection(db, "internalAnalyticsEvents"), []);

  const fetchEvents = React.useCallback(async () => {
    if (!user) { // No user check, as analytics might be accessible by admin roles without specific store
      setIsLoading(false);
      setEvents([]);
      return;
    }
    setIsLoading(true);
    try {
      let q = query(analyticsCollectionRef, orderBy("timestamp", "desc"));

      // Filter by date range
      if (dateRange?.from) {
        q = query(q, where("timestamp", ">=", Timestamp.fromDate(new Date(dateRange.from.setHours(0, 0, 0, 0)))));
      }
      if (dateRange?.to) {
        q = query(q, where("timestamp", "<=", Timestamp.fromDate(new Date(dateRange.to.setHours(23, 59, 59, 999)))));
      }
      
      // Optionally filter by selectedStore if it exists
      // This allows for viewing all logs if no store is selected (e.g., by a super admin)
      // or store-specific logs if a store is selected.
      if (selectedStore) {
         q = query(q, where("storeId", "==", selectedStore.id));
      }


      const data = await getDocs(q);
      const fetchedEvents: InternalAnalyticsEvent[] = data.docs.map((doc) => {
        const eventData = doc.data();
        return {
          id: doc.id,
          ...(eventData as Omit<InternalAnalyticsEvent, 'id' | 'timestamp'>),
          timestamp: (eventData.timestamp as Timestamp)?.toDate() || new Date(),
        };
      });
      setEvents(fetchedEvents);

      if (fetchedEvents.length === 0 && dateRange?.from) {
        toast({ title: "Nenhum Evento", description: "Nenhum evento de analytics encontrado para o período selecionado.", variant: "default" });
      }
    } catch (error) {
      console.error("Error fetching analytics events:", error);
      toast({ title: "Erro ao buscar eventos", description: "Tente recarregar a página ou ajustar o período.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [analyticsCollectionRef, user, selectedStore, dateRange, toast]);

  React.useEffect(() => {
    // Fetch events if user is loaded, regardless of selectedStore
    // This allows admins to potentially see all logs or for initial load before store context is fully ready
    if (user && !loadingStores) { 
      fetchEvents();
    } else if (!user && !loadingStores) { // No user, clear and stop loading
      setIsLoading(false);
      setEvents([]);
    }
  }, [user, selectedStore, loadingStores, dateRange, fetchEvents]);

  const globalLoading = isLoading || loadingStores;

  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Analytics Interno"
        description="Visualize os eventos e o uso da aplicação."
      />

      <Card className="mb-6 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-medium flex items-center gap-2">
            <Filter className="h-5 w-5 text-primary" />
            Filtros
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4 items-end">
            <DatePickerWithRange date={dateRange} onDateChange={setDateRange} />
            {/* Add more filters here: eventType, user, pageOrModule */}
          </div>
        </CardContent>
      </Card>

      {globalLoading && !user ? (
         <div className="text-center text-muted-foreground py-12">
          <Loader2 className="h-12 w-12 mx-auto mb-4 text-primary animate-spin" />
          <p className="text-xl">Carregando dados...</p>
        </div>
      ) : (
        <Card className="shadow-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
                <BarChartHorizontal className="h-6 w-6 text-primary"/>
                Logs de Eventos
            </CardTitle>
            <CardDescription>
                Eventos registrados no sistema para {selectedStore ? `loja: ${selectedStore.name}` : 'todas as lojas (se aplicável)'}.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[180px]">Data/Hora</TableHead>
                  <TableHead>Usuário</TableHead>
                  <TableHead>Loja</TableHead>
                  <TableHead>Tipo Evento</TableHead>
                  <TableHead>Nome Evento</TableHead>
                  <TableHead>Página/Módulo</TableHead>
                  <TableHead>Dispositivo</TableHead>
                  {/* <TableHead>Detalhes</TableHead> */}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading && (
                    <TableRow><TableCell colSpan={7} className="text-center py-10"><Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" /></TableCell></TableRow>
                )}
                {!isLoading && events.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-12">
                       <AlertTriangle className="h-12 w-12 mx-auto mb-2 text-amber-500" />
                       Nenhum evento encontrado {dateRange?.from ? "para o período e filtros selecionados." : "ainda."}
                    </TableCell>
                  </TableRow>
                ) : (
                  events.map((event) => (
                    <TableRow key={event.id}>
                      <TableCell>{format(new Date(event.timestamp), "dd/MM/yy HH:mm:ss", { locale: ptBR })}</TableCell>
                      <TableCell className="truncate max-w-[150px]" title={event.userEmail || event.userId || "Sistema"}>{event.userEmail || event.userId || "Sistema"}</TableCell>
                      <TableCell className="truncate max-w-[150px]" title={event.storeName || event.storeId || "N/A"}>{event.storeName || event.storeId || "N/A"}</TableCell>
                      <TableCell><span className="text-xs font-semibold bg-muted px-2 py-0.5 rounded-full">{event.eventType}</span></TableCell>
                      <TableCell className="truncate max-w-[200px]" title={event.eventName}>{event.eventName}</TableCell>
                      <TableCell className="truncate max-w-[150px]" title={event.pageOrModule}>{event.pageOrModule}</TableCell>
                      <TableCell>{event.deviceType}</TableCell>
                      {/* <TableCell className="truncate max-w-[100px]" title={event.details ? JSON.stringify(event.details) : ''}>
                        {event.details && Object.keys(event.details).length > 0 ? 'Ver' : ''}
                      </TableCell> */}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
          {!isLoading && events.length > 0 && (
            <CardFooter className="py-4 border-t">
              <p className="text-sm text-muted-foreground">Total de eventos exibidos: {events.length}</p>
            </CardFooter>
          )}
        </Card>
      )}
    </div>
  );
}
