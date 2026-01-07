
"use client";

import * as React from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Bell, Info, AlertTriangle, CheckCircle, Settings, Mail, Circle, Check, Loader2, Store as StoreIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import type { Notification, NotificationType } from "@/lib/types";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { db } from "@/lib/firebase";
import { collection, query, where, orderBy, getDocs, doc, updateDoc, writeBatch, Timestamp } from "firebase/firestore";

const getNotificationIcon = (type: NotificationType) => {
  switch (type) {
    case "alert":
      return <AlertTriangle className="h-5 w-5 text-destructive" />;
    case "success":
      return <CheckCircle className="h-5 w-5 text-emerald-500" />;
    case "system":
      return <Settings className="h-5 w-5 text-slate-500" />;
    case "info":
    default:
      return <Info className="h-5 w-5 text-primary" />;
  }
};

export default function NotificacoesPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();

  const [notifications, setNotifications] = React.useState<Notification[]>([]);
  const [filter, setFilter] = React.useState<"all" | "unread">("all");
  const [isLoading, setIsLoading] = React.useState(true);

  const notificationsCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "notifications");
  }, [user, selectedStore]);

  const fetchNotifications = React.useCallback(async () => {
    if (!notificationsCollectionRef || !selectedStore) {
      setIsLoading(false);
      setNotifications([]);
      return;
    }
    setIsLoading(true);
    try {
      const q = query(
        notificationsCollectionRef,
        where("storeId", "==", selectedStore.id),
        // where("userId", "==", user.uid), // Uncomment if notifications are user-specific
        orderBy("createdAt", "desc")
      );
      const data = await getDocs(q);
      const fetchedNotifications: Notification[] = data.docs.map((docSnapshot) => {
        const docData = docSnapshot.data();
        return {
          id: docSnapshot.id,
          ...docData,
          createdAt: (docData.createdAt as Timestamp)?.toDate() || new Date(),
        } as Notification;
      });
      setNotifications(fetchedNotifications);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      toast({
        title: "Erro ao buscar notificações",
        description: "Verifique suas regras de segurança do Firestore ou a conexão.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [notificationsCollectionRef, selectedStore, toast]);

  React.useEffect(() => {
    if (user && selectedStore) {
      fetchNotifications();
    } else {
      setIsLoading(false);
    }
  }, [user, selectedStore, fetchNotifications]);


  const toggleReadStatus = async (id: string, currentStatus: boolean) => {
    const notificationDoc = doc(db, "notifications", id);
    try {
      await updateDoc(notificationDoc, { read: !currentStatus });
      setNotifications(
        notifications.map((n) => (n.id === id ? { ...n, read: !currentStatus } : n))
      );
    } catch (error) {
      console.error("Error updating notification status:", error);
      toast({ title: "Erro ao atualizar notificação", variant: "destructive" });
    }
  };

  const markAllAsRead = async () => {
    const unreadNotifications = notifications.filter((n) => !n.read);
    if (unreadNotifications.length === 0) return;

    const batch = writeBatch(db);
    unreadNotifications.forEach(notification => {
        const docRef = doc(db, "notifications", notification.id);
        batch.update(docRef, { read: true });
    });

    try {
        await batch.commit();
        setNotifications(notifications.map((n) => ({ ...n, read: true })));
        toast({
            title: "Notificações Marcadas",
            description: "Todas as notificações foram marcadas como lidas.",
            className: "bg-emerald-600 text-white"
        });
    } catch (error) {
        console.error("Error marking all as read:", error);
        toast({ title: "Erro ao marcar notificações", variant: "destructive"});
    }
  };

  const filteredNotifications = React.useMemo(() => {
    if (filter === "unread") {
      return notifications.filter((n) => !n.read);
    }
    return notifications;
  }, [notifications, filter]);

  const unreadCount = React.useMemo(() => notifications.filter(n => !n.read).length, [notifications]);
  
  const globalLoading = isLoading || loadingStores;

  const renderContent = () => {
    if (globalLoading && !selectedStore) {
      return (
       <div className="container mx-auto py-8 flex justify-center items-center h-[calc(100vh-200px)]">
         <Loader2 className="h-12 w-12 animate-spin text-primary" />
         <p className="ml-2">Aguardando seleção da loja...</p>
       </div>
     );
    }

    if (!selectedStore) {
      return (
        <div className="text-center text-muted-foreground py-12">
          <StoreIcon className="h-16 w-16 mx-auto mb-4 text-primary" />
          <p className="text-xl">Nenhuma loja selecionada.</p>
          <p>Por favor, selecione uma loja para visualizar as notificações.</p>
          <Button onClick={() => router.push('/selecionar-loja')} className="mt-6">
            Selecionar Loja
          </Button>
        </div>
      );
    }

    return (
      <Card className="shadow-xl">
        <CardHeader>
          <Tabs defaultValue="all" onValueChange={(value) => setFilter(value as "all" | "unread")}>
              <TabsList className="grid w-full grid-cols-2 max-w-sm">
                <TabsTrigger value="all">Todas</TabsTrigger>
                <TabsTrigger value="unread">
                    Não Lidas
                    {unreadCount > 0 && <span className="ml-2 inline-flex items-center justify-center rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">{unreadCount}</span>}
                </TabsTrigger>
              </TabsList>
            </Tabs>
        </CardHeader>
        <CardContent className="p-0">
            {isLoading ? (
              <div className="flex justify-center items-center h-64">
                  <Loader2 className="h-10 w-10 animate-spin text-primary"/>
              </div>
            ) : filteredNotifications.length === 0 ? (
                <div className="text-center text-muted-foreground p-16">
                    <Bell className="h-12 w-12 mx-auto mb-4 text-primary" />
                    <p className="text-lg">Nenhuma notificação para exibir.</p>
                    {filter === 'unread' && notifications.length > 0 && <p className="text-sm">Você está em dia!</p>}
                    {filter === 'all' && notifications.length === 0 && <p className="text-sm">O sistema irá gerar notificações aqui.</p>}
                </div>
            ) : (
                <ul className="divide-y divide-border">
                    {filteredNotifications.map((notification) => (
                    <li key={notification.id} className={cn("flex items-start gap-4 p-4 transition-colors hover:bg-muted/50", !notification.read && "bg-primary/5 dark:bg-primary/10")}>
                        <span className="mt-1">{getNotificationIcon(notification.type)}</span>
                        <div className="flex-1 space-y-1">
                            <p className={cn("font-semibold", !notification.read && "text-primary")}>
                                {notification.link ? (
                                    <Link href={notification.link} className="hover:underline">{notification.title}</Link>
                                ) : (
                                    notification.title
                                )}
                            </p>
                            <p className="text-sm text-muted-foreground">{notification.description}</p>
                            <div className="flex items-center gap-4 text-xs text-muted-foreground">
                                <span>
                                    {formatDistanceToNow(notification.createdAt, { addSuffix: true, locale: ptBR })}
                                </span>
                            </div>
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="shrink-0"
                            onClick={() => toggleReadStatus(notification.id, notification.read)}
                            title={notification.read ? "Marcar como não lida" : "Marcar como lida"}
                        >
                            {notification.read ? (
                                <Mail className="h-5 w-5 text-muted-foreground"/>
                            ) : (
                                <Circle className="h-5 w-5 text-primary fill-current"/>
                            )}
                        </Button>
                    </li>
                    ))}
                </ul>
            )}
        </CardContent>
        {filteredNotifications.length > 0 &&
            <CardFooter className="py-4 border-t">
                <p className="text-sm text-muted-foreground">Exibindo {filteredNotifications.length} notificações.</p>
            </CardFooter>
        }
      </Card>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Central de Notificações"
        description="Avisos importantes, alertas e atualizações do sistema."
        actionButton={
            <Button onClick={markAllAsRead} disabled={unreadCount === 0 || isLoading}>
                <Check className="mr-2 h-4 w-4" />
                Marcar todas como lidas
            </Button>
        }
      />
      {renderContent()}
    </div>
  );
}
