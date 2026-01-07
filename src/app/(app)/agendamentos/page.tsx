
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { PlusCircle, Edit, Trash2, Loader2, Store, User, Clock, Calendar as CalendarIcon, Link, Copy, ExternalLink, Check, X, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Appointment, AppointmentStatus, Customer } from "@/lib/types";
import { APPOINTMENT_STATUSES } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, addDoc, updateDoc, deleteDoc, doc, Timestamp, serverTimestamp, query, orderBy, onSnapshot, where } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useRouter } from "next/navigation";
import { format, isSameDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { errorEmitter } from '@/lib/firebase/error-emitter';
import { FirestorePermissionError } from '@/lib/firebase/errors';
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";

type AppointmentFormData = Partial<Omit<Appointment, 'id' | 'storeId' | 'userId' | 'createdAt' | 'appointmentDate'> & { time: string }>;

const generateTimeSlots = () => {
  const slots = [];
  for (let i = 8; i <= 18; i++) {
    slots.push(`${String(i).padStart(2, '0')}:00`);
    if (i < 18) {
      slots.push(`${String(i).padStart(2, '0')}:30`);
    }
  }
  return slots;
};
const TIME_SLOTS = generateTimeSlots();
const ADD_NEW_CUSTOMER_KEY = "ADD_NEW_CUSTOMER_KEY_APPOINTMENT_PAGE";

export default function AgendamentosPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedStore } = useStore();

  const [appointments, setAppointments] = React.useState<Appointment[]>([]);
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>(new Date());
  const [isLoading, setIsLoading] = React.useState(true);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editingAppointment, setEditingAppointment] = React.useState<Appointment | null>(null);
  const [formData, setFormData] = React.useState<AppointmentFormData>({});

  const [customers, setCustomers] = React.useState<Customer[]>([]);
  const [isLoadingCustomers, setIsLoadingCustomers] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const appointmentsCollectionRef = React.useMemo(() => (user && selectedStore) ? collection(db, "stores", selectedStore.id, "appointments") : null, [user, selectedStore]);
  const customersCollectionRef = React.useMemo(() => (user && selectedStore) ? collection(db, "customers") : null, [user, selectedStore]);

  const fetchAppointments = React.useCallback(async () => {
    if (!appointmentsCollectionRef) { setIsLoading(false); return; }
    setIsLoading(true);

    const q = query(appointmentsCollectionRef, orderBy("appointmentDate", "desc"));
    const unsubscribe = onSnapshot(q,
      (querySnapshot) => {
        const fetchedAppointments: Appointment[] = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
          appointmentDate: (doc.data().appointmentDate as Timestamp).toDate(),
        } as Appointment));
        setAppointments(fetchedAppointments);
        setIsLoading(false);
      },
      (error) => {
        const permissionError = new FirestorePermissionError({
          path: appointmentsCollectionRef.path,
          operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
        setIsLoading(false);
      }
    );

    return unsubscribe;
  }, [appointmentsCollectionRef]);

  const fetchCustomers = React.useCallback(async () => {
    if (!customersCollectionRef || !selectedStore) { setIsLoadingCustomers(false); return; }
    setIsLoadingCustomers(true);
    const q = query(customersCollectionRef, where("storeId", "==", selectedStore.id));
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const allCustomers = querySnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Customer)).sort((a, b) => a.name.localeCompare(b.name));
      setCustomers(allCustomers);
      setIsLoadingCustomers(false);
    },
      (error) => {
        toast({ title: "Erro ao buscar clientes", description: "Não foi possível carregar a lista de clientes.", variant: "destructive" });
        setIsLoadingCustomers(false);
      }
    );
    return unsubscribe;
  }, [customersCollectionRef, selectedStore, toast]);


  React.useEffect(() => {
    if (user && selectedStore) {
      const unsubAppointments = fetchAppointments();
      const unsubCustomers = fetchCustomers();
      return () => {
        unsubAppointments.then(u => u && u());
        unsubCustomers.then(u => u && u());
      }
    }
  }, [user, selectedStore, fetchAppointments, fetchCustomers]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (name: keyof AppointmentFormData, value: string) => {
    if (name === 'customerId') {
      if (value === ADD_NEW_CUSTOMER_KEY) { router.push('/clientes/novo'); return; }
      const customer = customers.find(c => c.id === value);
      setFormData(prev => ({ ...prev, customerId: value, customerName: customer?.name || "", customerPhone: customer?.phone || "" }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const openModal = (appointment?: Appointment, date?: Date) => {
    const targetDate = appointment?.appointmentDate || date || selectedDate || new Date();
    if (appointment) {
      setEditingAppointment(appointment);
      setFormData({
        customerId: appointment.customerId,
        customerName: appointment.customerName,
        customerPhone: appointment.customerPhone,
        serviceDescription: appointment.serviceDescription,
        time: format(new Date(appointment.appointmentDate), "HH:mm"),
        status: appointment.status,
        notes: appointment.notes,
      });
    } else {
      setEditingAppointment(null);
      setFormData({ time: "09:00", status: "Agendado" });
    }
    setSelectedDate(targetDate);
    setIsModalOpen(true);
  };

  const closeModal = () => { setIsModalOpen(false); setEditingAppointment(null); setFormData({}); };

  const handleSubmit = async () => {
    if (!formData.customerName) { toast({ title: "Cliente obrigatório", variant: "destructive" }); return; }
    if (!formData.serviceDescription) { toast({ title: "Descrição do serviço obrigatória", variant: "destructive" }); return; }
    if (!formData.time || !selectedDate) { toast({ title: "Data e hora são obrigatórios", variant: "destructive" }); return; }
    if (!appointmentsCollectionRef || !user) { toast({ title: "Erro de autenticação", variant: "destructive" }); return; }
    if (!selectedStore) { toast({ title: "Loja não selecionada", variant: "destructive" }); return; }

    setIsSubmitting(true);
    try {
      const [hour, minute] = formData.time.split(':');
      const appointmentDate = new Date(selectedDate);
      appointmentDate.setHours(parseInt(hour, 10), parseInt(minute, 10), 0, 0);

      const customer = customers.find(c => c.id === formData.customerId);
      const dataToSave = {
        storeId: selectedStore.id,
        userId: user.uid,
        customerId: formData.customerId || undefined,
        customerName: customer?.name || formData.customerName || "Cliente não informado",
        customerPhone: formData.customerPhone || undefined,
        serviceDescription: formData.serviceDescription,
        appointmentDate: Timestamp.fromDate(appointmentDate),
        status: formData.status || 'Agendado',
        notes: formData.notes || "",
      };

      if (editingAppointment) {
        const docRef = doc(db, "stores", selectedStore.id, "appointments", editingAppointment.id);
        await updateDoc(docRef, dataToSave);
        toast({ title: "Agendamento atualizado!" });
      } else {
        await addDoc(appointmentsCollectionRef, { ...dataToSave, createdAt: serverTimestamp() });
        toast({ title: "Agendamento criado!", className: "bg-emerald-600 text-white" });
      }
      closeModal();
    } catch (error) {
      console.error("Error submitting appointment:", error);
      toast({ title: "Erro ao salvar agendamento", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (appointmentId: string) => {
    if (!appointmentsCollectionRef || !selectedStore) return;
    try {
      const docRef = doc(db, "stores", selectedStore.id, "appointments", appointmentId);
      await deleteDoc(docRef);
      toast({ title: "Agendamento excluído" });
    } catch (error) { toast({ title: "Erro ao excluir agendamento", variant: "destructive" }); }
  };

  const handleSendWpp = (appointment: Appointment) => {
    if (!appointment.customerPhone) {
      toast({ title: "Telefone não encontrado", description: "O cliente deste agendamento não possui um telefone para contato.", variant: "destructive" });
      return;
    }
    const phone = appointment.customerPhone.replace(/\D/g, "");
    const internationalPhone = phone.startsWith('55') ? phone : `55${phone}`;
    const appointmentDateFormatted = format(new Date(appointment.appointmentDate), "'dia' dd/MM/yyyy 'às' HH:mm'h'", { locale: ptBR });
    const message = `Olá ${appointment.customerName}, este é um lembrete do seu agendamento em ${selectedStore?.name} para ${appointmentDateFormatted}. Status atual: ${appointment.status}.`;
    const encodedMessage = encodeURIComponent(message);
    window.open(`https://wa.me/${internationalPhone}?text=${encodedMessage}`, "_blank");
  }

  const handleUpdateStatus = async (appointmentId: string, newStatus: AppointmentStatus) => {
    if (!appointmentsCollectionRef || !selectedStore) return;
    try {
      const docRef = doc(db, "stores", selectedStore.id, "appointments", appointmentId);
      await updateDoc(docRef, { status: newStatus });
      toast({ title: `Agendamento ${newStatus}!` });
    } catch (error) { toast({ title: "Erro ao atualizar status", variant: "destructive" }); }
  };

  const getStatusBadgeVariant = (status: AppointmentStatus) => {
    switch (status) {
      case 'Pendente': return 'outline'; // Pode ser 'warning' se tiver configurado, mas outline + texto laranja funciona
      case 'Agendado': return 'default';
      case 'Confirmado': return 'secondary';
      case 'Concluído': return 'default';
      case 'Cancelado': case 'Não Compareceu': return 'destructive';
      default: return 'outline';
    }
  };

  const dailyAppointments = React.useMemo(() => {
    if (!selectedDate) return [];
    return appointments
      .filter(a => isSameDay(new Date(a.appointmentDate), selectedDate))
      .sort((a, b) => new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime());
  }, [appointments, selectedDate]);

  const hasAppointmentsForDay = (day: Date) => appointments.some(app => isSameDay(new Date(app.appointmentDate), day));

  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Agenda de Serviços"
        description="Gerencie seus agendamentos e horários."
        actionButton={
          <Button onClick={() => openModal()} disabled={!selectedStore || isLoading}>
            <PlusCircle className="mr-2 h-4 w-4" /> Novo Agendamento
          </Button>
        }
      />
      {!selectedStore ? (
        <div className="text-center text-muted-foreground py-12"><Store className="h-16 w-16 mx-auto mb-4 text-primary" /><p className="text-xl">Nenhuma loja selecionada.</p></div>
      ) : (
        <>
          <Card className="mb-6 shadow-md border-primary/20 bg-gradient-to-r from-primary/5 to-transparent">
            <CardContent className="py-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-primary/10">
                    <Link className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">Link Público para Agendamento</p>
                    <p className="text-xs text-muted-foreground">Compartilhe com seus clientes para que possam agendar online</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <Input
                    readOnly
                    value={`${typeof window !== 'undefined' ? window.location.origin : ''}/agendar/${selectedStore.slug || selectedStore.id}`}
                    className="bg-muted text-sm flex-1 sm:w-64"
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}/agendar/${selectedStore.slug || selectedStore.id}`);
                      toast({ title: "Link copiado!", description: "Compartilhe com seus clientes.", className: "bg-emerald-600 text-white" });
                    }}
                    title="Copiar link"
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => window.open(`/agendar/${selectedStore.slug || selectedStore.id}`, '_blank')}
                    title="Abrir página"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="md:col-span-1 shadow-lg"><CardContent className="p-0"><Calendar mode="single" selected={selectedDate} onSelect={setSelectedDate} className="w-full" locale={ptBR} components={{ DayContent: ({ date }) => (<div className="relative h-full w-full flex items-center justify-center"><span>{date.getDate()}</span>{hasAppointmentsForDay(date) && (<span className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-primary" />)}</div>), }} /></CardContent></Card>
            <Card className="md:col-span-2 shadow-lg">
              <CardHeader><CardTitle className="flex items-center gap-2"><CalendarIcon className="h-5 w-5 text-primary" />Agendamentos para {selectedDate ? format(selectedDate, "dd 'de' MMMM", { locale: ptBR }) : "..."}</CardTitle></CardHeader>
              <CardContent>
                {isLoading ? (<div className="flex justify-center items-center h-64"><Loader2 className="h-8 w-8 animate-spin" /></div>) :
                  dailyAppointments.length === 0 ? (<div className="text-center text-muted-foreground py-16"><p>Nenhum agendamento para este dia.</p></div>) :
                    (<ul className="space-y-3">{dailyAppointments.map(app => (<li key={app.id} className="flex items-center justify-between p-3 rounded-md border bg-card hover:bg-muted/50">
                      <div className="space-y-1"><p className="font-semibold flex items-center gap-2"><Clock className="h-4 w-4 text-primary" />{format(new Date(app.appointmentDate), "HH:mm")}</p><p className="text-sm flex items-center gap-2"><User className="h-4 w-4 text-muted-foreground" />{app.customerName}</p><p className="text-xs text-muted-foreground">{app.serviceDescription}</p></div>
                      <div className="flex items-center gap-1">
                        {app.status === 'Pendente' && (
                          <div className="flex items-center gap-1 mr-2 border-r pr-2">
                            <Button variant="ghost" size="icon" className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50" onClick={() => handleUpdateStatus(app.id, 'Agendado')} title="Confirmar Agendamento"><Check className="h-4 w-4" /></Button>
                            <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" onClick={() => handleUpdateStatus(app.id, 'Cancelado')} title="Rejeitar Agendamento"><X className="h-4 w-4" /></Button>
                          </div>
                        )}
                        <Badge variant={getStatusBadgeVariant(app.status)} className={cn(app.status === 'Pendente' && "bg-yellow-100 text-yellow-800 border-yellow-200")}>{app.status}</Badge>
                        <Button variant="ghost" size="icon" onClick={() => handleSendWpp(app)} title="Enviar WhatsApp"><WhatsAppIcon className="text-green-500" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => openModal(app)}><Edit className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDelete(app.id)}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </li>))}</ul>)
                }
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>{editingAppointment ? "Editar" : "Novo"} Agendamento</DialogTitle><DialogDescription>Preencha os detalhes para {editingAppointment ? "atualizar o" : "criar um novo"} agendamento em {selectedDate ? format(selectedDate, "dd/MM/yyyy") : ""}.</DialogDescription></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-1.5"><Label htmlFor="customerId">Cliente</Label><Select value={formData.customerId || ""} onValueChange={(v) => handleSelectChange('customerId', v)} disabled={isSubmitting || isLoadingCustomers}><SelectTrigger id="customerId" className="bg-input"><SelectValue placeholder={isLoadingCustomers ? "Carregando..." : "Selecione ou digite um novo"} /></SelectTrigger><SelectContent><SelectItem value={ADD_NEW_CUSTOMER_KEY}><span className="flex items-center text-primary"><PlusCircle className="mr-2 h-4 w-4" />Cadastrar Novo Cliente</span></SelectItem>{customers.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select><Input id="customerName" name="customerName" placeholder="Ou digite o nome de um cliente avulso" value={formData.customerName || ""} onChange={handleInputChange} className="bg-input mt-1" disabled={isSubmitting || !!formData.customerId} /></div>
            <div className="space-y-1.5"><Label htmlFor="customerPhone">Telefone Cliente (WhatsApp)</Label><Input id="customerPhone" name="customerPhone" placeholder="Para contato e confirmação" value={formData.customerPhone || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} /></div>
            <div className="space-y-1.5"><Label htmlFor="serviceDescription">Descrição do Serviço</Label><Textarea id="serviceDescription" name="serviceDescription" value={formData.serviceDescription || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} /></div>
            <div className="grid grid-cols-2 gap-4"><div className="space-y-1.5"><Label htmlFor="time">Horário</Label><Select value={formData.time || ""} onValueChange={(v) => handleSelectChange('time', v)} disabled={isSubmitting}><SelectTrigger id="time" className="bg-input"><SelectValue /></SelectTrigger><SelectContent>{TIME_SLOTS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1.5"><Label htmlFor="status">Status</Label><Select value={formData.status || ""} onValueChange={(v: AppointmentStatus) => handleSelectChange('status', v)} disabled={isSubmitting}><SelectTrigger id="status" className="bg-input"><SelectValue /></SelectTrigger><SelectContent>{APPOINTMENT_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></div></div>
            <div className="space-y-1.5"><Label htmlFor="notes">Observações</Label><Textarea id="notes" name="notes" value={formData.notes || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} /></div>
          </div>
          <DialogFooter><DialogClose asChild><Button variant="outline" disabled={isSubmitting}>Cancelar</Button></DialogClose><Button onClick={handleSubmit} disabled={isSubmitting}>{isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}{editingAppointment ? "Salvar Alterações" : "Criar Agendamento"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
