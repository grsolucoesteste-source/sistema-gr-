
"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Clock, Info, Loader2, User, Phone, Mail, MessageSquare } from "lucide-react";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, limit, addDoc, serverTimestamp, Timestamp, doc, getDoc } from "firebase/firestore";
import type { Store, Appointment } from "@/lib/types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

const generateTimeSlots = (start = 8, end = 18) => {
  const slots = [];
  for (let i = start; i <= end; i++) {
    slots.push(`${String(i).padStart(2, '0')}:00`);
    if (i < end) slots.push(`${String(i).padStart(2, '0')}:30`);
  }
  return slots;
};
const TIME_SLOTS = generateTimeSlots();

type AppointmentRequest = Pick<Appointment, "customerName" | "serviceDescription"> & {
  customerPhone: string;
  customerEmail: string;
};

export default function AgendarServicoPage() {
  const params = useParams();
  const router = useRouter();
  const storeSlug = params.storeSlug as string;
  const { toast } = useToast();

  const [store, setStore] = React.useState<Store | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [date, setDate] = React.useState<Date | undefined>(new Date());
  const [selectedTime, setSelectedTime] = React.useState<string | null>(null);
  const [formData, setFormData] = React.useState<Partial<AppointmentRequest>>({});
  const [bookedSlots, setBookedSlots] = React.useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = React.useState(false);

  React.useEffect(() => {
    const fetchStoreInfo = async () => {
      if (!storeSlug) {
        setError("Loja não especificada."); setIsLoading(false); return;
      }
      setIsLoading(true);
      try {
        const storesRef = collection(db, "stores");

        // Tenta buscar pelo slug primeiro
        let q = query(storesRef, where("slug", "==", storeSlug), limit(1));
        let querySnapshot = await getDocs(q);

        // Se não achou pelo slug, tenta buscar pelo ID diretamente
        if (querySnapshot.empty) {
          try {
            // Verifica se o slug parece um ID (alfanumérico simples, sem hífens usuais de slug, ou apenas tenta)
            const docRef = doc(db, "stores", storeSlug);
            const docSnap = await getDoc(docRef);

            if (docSnap.exists()) {
              setStore({ ...docSnap.data(), id: docSnap.id } as Store);
              return; // Achou pelo ID
            }
          } catch (e) {
            // Ignora erro se não for um ID válido
          }
        }

        if (querySnapshot.empty) {
          setError("Loja não encontrada ou não existe.");
        } else {
          setStore({ ...(querySnapshot.docs[0].data() as Store), id: querySnapshot.docs[0].id });
        }
      } catch (err) {
        console.error("Error fetching store info:", err);
        setError("Ocorreu um erro ao buscar as informações da loja.");
      } finally {
        setIsLoading(false);
      }
    };
    fetchStoreInfo();
  }, [storeSlug]);

  React.useEffect(() => {
    const fetchBookedSlots = async () => {
      if (!store?.id || !date) return;

      setLoadingSlots(true);
      try {
        const startOfDay = new Date(date);
        startOfDay.setHours(0, 0, 0, 0);

        const endOfDay = new Date(date);
        endOfDay.setHours(23, 59, 59, 999);

        const appointmentsRef = collection(db, "stores", store.id, "appointments");

        // Buscar agendamentos do dia que não foram cancelados ou rejeitados
        // Status Pendente também bloqueia horário para evitar conflito imediato
        const q = query(
          appointmentsRef,
          where("appointmentDate", ">=", Timestamp.fromDate(startOfDay)),
          where("appointmentDate", "<=", Timestamp.fromDate(endOfDay))
        );

        const querySnapshot = await getDocs(q);

        const slots: string[] = [];
        querySnapshot.forEach((doc) => {
          const data = doc.data() as Appointment;
          // Ignorar cancelados/não compareceu para liberar horário? 
          // Se "Não Compareceu" libera horário? Geralmente sim. Se cancelado sim.
          // Vamos bloquear: Agendado, Confirmado, Pendente, Concluído.
          const blockingStatuses = ["Agendado", "Confirmado", "Pendente", "Concluído"];

          if (blockingStatuses.includes(data.status)) {
            const appDate = data.appointmentDate instanceof Timestamp ? data.appointmentDate.toDate() : new Date(data.appointmentDate);
            const timeString = format(appDate, "HH:mm");
            slots.push(timeString);
          }
        });

        setBookedSlots(slots);
      } catch (err) {
        console.error("Error fetching slots:", err);
      } finally {
        setLoadingSlots(false);
      }
    };

    fetchBookedSlots();
  }, [date, store?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date || !selectedTime || !formData.customerName || !formData.customerPhone || !formData.serviceDescription) {
      toast({ title: "Dados incompletos", description: "Preencha nome, telefone, serviço e selecione data/hora.", variant: "destructive" });
      return;
    }
    if (!store?.id) { toast({ title: "Erro de loja", variant: "destructive" }); return; }

    setIsSubmitting(true);
    try {
      const [hour, minute] = selectedTime.split(':');
      const appointmentDate = new Date(date);
      appointmentDate.setHours(parseInt(hour, 10), parseInt(minute, 10), 0, 0);

      // Save appointment to the subcollection of the specific store
      const appointmentsCollectionRef = collection(db, "stores", store.id, "appointments");

      const appointmentData = {
        storeId: store.id, // Keep storeId for reference if needed
        customerName: formData.customerName,
        customerPhone: formData.customerPhone,
        customerEmail: formData.customerEmail || "",
        serviceDescription: formData.serviceDescription,
        appointmentDate: Timestamp.fromDate(appointmentDate),
        status: "Pendente", // Status inicial agora é Pendente aguardando confirmação
        createdAt: serverTimestamp(),
      };

      await addDoc(appointmentsCollectionRef, appointmentData);

      toast({ title: "Solicitação Enviada!", description: "Seu agendamento foi solicitado e está pendente de confirmação pela loja. Aguarde o contato.", className: "bg-blue-600 text-white" });
      // Reset form
      setDate(new Date()); setSelectedTime(null); setFormData({});
    } catch (err) {
      console.error("Error creating appointment:", err);
      toast({ title: "Erro ao solicitar agendamento", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };


  if (isLoading) {
    return <div className="flex items-center justify-center min-h-screen"><Loader2 className="h-12 w-12 animate-spin text-primary" /><p className="ml-4">Carregando...</p></div>;
  }
  if (error) {
    return <div className="flex items-center justify-center min-h-screen"><p className="text-destructive text-lg">{error}</p></div>;
  }

  return (
    <div className="container mx-auto py-8">
      <div className="text-center mb-10">
        <h1 className="text-4xl font-bold tracking-tight text-foreground font-headline">Agende seu Serviço em {store?.name}</h1>
        <p className="text-lg text-muted-foreground mt-2">Escolha uma data e horário, preencha seus dados e envie sua solicitação.</p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-1 space-y-8">
          <Card className="shadow-lg">
            <CardHeader><CardTitle>1. Seus Dados</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5"><Label htmlFor="customerName">Nome Completo*</Label><Input id="customerName" placeholder="Seu nome" value={formData.customerName || ''} onChange={(e) => setFormData(p => ({ ...p, customerName: e.target.value }))} required disabled={isSubmitting} /></div>
              <div className="space-y-1.5"><Label htmlFor="customerPhone">Celular (WhatsApp)*</Label><Input id="customerPhone" placeholder="(99) 99999-9999" value={formData.customerPhone || ''} onChange={(e) => setFormData(p => ({ ...p, customerPhone: e.target.value }))} required disabled={isSubmitting} /></div>
              <div className="space-y-1.5"><Label htmlFor="customerEmail">E-mail (opcional)</Label><Input id="customerEmail" type="email" placeholder="seu@email.com" value={formData.customerEmail || ''} onChange={(e) => setFormData(p => ({ ...p, customerEmail: e.target.value }))} disabled={isSubmitting} /></div>
              <div className="space-y-1.5"><Label htmlFor="serviceDescription">O que você precisa?*</Label><Textarea id="serviceDescription" placeholder="Ex: Manutenção no meu notebook" value={formData.serviceDescription || ''} onChange={(e) => setFormData(p => ({ ...p, serviceDescription: e.target.value }))} required disabled={isSubmitting} /></div>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-1 space-y-8">
          <Card className="shadow-lg"><CardHeader><CardTitle>2. Escolha a Data</CardTitle></CardHeader><CardContent className="flex justify-center"><Calendar mode="single" selected={date} onSelect={setDate} className="p-0" disabled={(date) => date < new Date(new Date().setDate(new Date().getDate() - 1))} /></CardContent></Card>
          <Card className="shadow-lg"><CardHeader><CardTitle>3. Escolha o Horário</CardTitle><CardDescription>Horários para {date ? format(date, "dd/MM/yyyy", { locale: ptBR }) : "..."}</CardDescription></CardHeader><CardContent className="grid grid-cols-3 gap-2">
            {loadingSlots
              ? <div className="col-span-3 flex justify-center py-4"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
              : TIME_SLOTS.map(slot => {
                const isBooked = bookedSlots.includes(slot);
                return (
                  <Button
                    key={slot}
                    type="button"
                    variant={selectedTime === slot ? 'default' : (isBooked ? 'secondary' : 'outline')}
                    className={cn(
                      "h-12 text-base",
                      isBooked && "opacity-50 cursor-not-allowed decoration-slice"
                    )}
                    onClick={() => !isBooked && setSelectedTime(slot)}
                    disabled={isSubmitting || isBooked}
                  >
                    {isBooked ? <span className="line-through text-muted-foreground">{slot}</span> : <><Clock className="mr-2 h-4 w-4" />{slot}</>}
                  </Button>
                )
              })
            }
          </CardContent></Card>
        </div>

        <div className="md:col-span-1">
          <Card className="shadow-lg bg-primary/5 border-primary/20 sticky top-8">
            <CardHeader><CardTitle>4. Resumo e Envio</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-background/50 rounded-lg text-sm space-y-2">
                <div className="flex items-center gap-2"><User className="h-4 w-4 text-primary" /><p><strong>Cliente:</strong> {formData.customerName || "..."}</p></div>
                <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-primary" /><p><strong>Telefone:</strong> {formData.customerPhone || "..."}</p></div>
                <div className="flex items-center gap-2"><MessageSquare className="h-4 w-4 text-primary" /><p className="truncate"><strong>Serviço:</strong> {formData.serviceDescription || "..."}</p></div>
                <div className="font-semibold text-base mt-2 flex items-center gap-2"><Clock className="h-4 w-4 text-primary" /><p><strong>Horário:</strong> {date ? format(date, "dd/MM/yyyy") : ""} às {selectedTime || "..."}</p></div>
              </div>
              <Button type="submit" className="w-full h-12 text-lg" disabled={isSubmitting || !date || !selectedTime || !formData.customerName || !formData.customerPhone || !formData.serviceDescription}>
                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Solicitar Agendamento
              </Button>
              <p className="text-center text-xs text-muted-foreground pt-2"><Info className="inline-block h-4 w-4 mr-1" />Após o envio, aguarde a confirmação da nossa equipe via WhatsApp.</p>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}
