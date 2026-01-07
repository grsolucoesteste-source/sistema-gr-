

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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PlusCircle, Edit, Trash2, Filter, Loader2, Store, Printer, CalendarDays, FileText, User, ChevronDown, CheckCircle, Search, MinusCircle, AlertTriangle } from "lucide-react";
import type { ServiceOrder, ServiceOrderStatus, Customer as CustomerType, Employee, Product, Sale, CashRegisterSession, SaleItemDetail, CompanySettings } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, Timestamp, serverTimestamp, query, where, orderBy, writeBatch, getDoc, limit, increment, onSnapshot } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useRouter } from "next/navigation";
import { format, parseISO } from 'date-fns';
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import Image from "next/image";
import { ScrollArea } from "@/components/ui/scroll-area";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { errorEmitter } from '@/lib/firebase/error-emitter';
import { FirestorePermissionError } from '@/lib/firebase/errors';


type ServiceOrderFormData = Omit<ServiceOrder, 'id' | 'createdAt' | 'storeId'> & { createdAt?: Timestamp | Date };

const ALL_STATUSES: ServiceOrderStatus[] = ["Recebido", "Em andamento", "Aguardando Aprovação", "Aguardando Peças", "Pronto", "Finalizado", "Cancelado"];
const ADD_NEW_CUSTOMER_KEY = "ADD_NEW_CUSTOMER_KEY_OS_PAGE";
const EQUIPMENT_TYPES = ["Celular", "Computador", "Notebook", "Tablet", "Impressora", "Televisão", "Outro"];
const DEFAULT_PLACEHOLDER_IMAGE = "https://placehold.co/40x40.png";

export default function OsPage() {
  const router = useRouter();
  const [allServiceOrders, setAllServiceOrders] = React.useState<ServiceOrder[]>([]);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editingOs, setEditingOs] = React.useState<ServiceOrder | null>(null);
  const [formData, setFormData] = React.useState<Partial<ServiceOrderFormData>>({ status: "Recebido", estimatedCompletion: ""});
  const [statusFilter, setStatusFilter] = React.useState<ServiceOrderStatus | "all">("all");
  
  const [isLoading, setIsLoading] = React.useState(true); // For OS list
  const [isSubmitting, setIsSubmitting] = React.useState(false); // For form submission
  const [isGeneratingSale, setIsGeneratingSale] = React.useState<string | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = React.useState<string | null>(null);
  const [osForNFePrompt, setOsForNFePrompt] = React.useState<ServiceOrder | null>(null);
  const [wppLoadingId, setWppLoadingId] = React.useState<string | null>(null);


  const [customers, setCustomers] = React.useState<CustomerType[]>([]);
  const [isLoadingCustomers, setIsLoadingCustomers] = React.useState(true);
  const [selectedOsFormCustomerId, setSelectedOsFormCustomerId] = React.useState<string | undefined>(undefined);

  const [employees, setEmployees] = React.useState<Employee[]>([]);
  const [isLoadingEmployees, setIsLoadingEmployees] = React.useState(true);

  const [products, setProducts] = React.useState<Product[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = React.useState(true);
  
  const [partsCart, setPartsCart] = React.useState<SaleItemDetail[]>([]);
  const [productSearchTerm, setProductSearchTerm] = React.useState("");
  const [productSearchResults, setProductSearchResults] = React.useState<Product[]>([]);


  const [currentCashSession, setCurrentCashSession] = React.useState<CashRegisterSession | null>(null);
  const [isLoadingCashSession, setIsLoadingCashSession] = React.useState(true);


  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();

  const serviceOrdersCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "serviceOrders");
  }, [user, selectedStore]);

  const customersCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "customers");
  }, [user, selectedStore]);

  const employeesCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "employees");
  }, [user, selectedStore]);

  const productsCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "products");
  }, [user, selectedStore]);

  const cashRegisterSessionsCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "cashRegisterSessions");
  }, [user, selectedStore]);

  const fetchCurrentCashSession = React.useCallback(async () => {
    if (!cashRegisterSessionsCollectionRef || !selectedStore || !user) {
        setCurrentCashSession(null);
        setIsLoadingCashSession(false);
        return;
    }
    setIsLoadingCashSession(true);
    try {
        const q = query(
            cashRegisterSessionsCollectionRef,
            where("storeId", "==", selectedStore.id),
            where("userId", "==", user.uid),
            where("status", "==", "Open"),
            limit(1)
        );
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
            const sessionData = snapshot.docs[0].data() as Omit<CashRegisterSession, 'id' | 'openingTime'> & { openingTime: Timestamp };
            setCurrentCashSession({
                id: snapshot.docs[0].id,
                ...sessionData,
                openingTime: sessionData.openingTime.toDate()
            });
        } else {
            setCurrentCashSession(null);
        }
    } catch (error) {
        console.error("Error fetching cash session:", error);
        setCurrentCashSession(null);
    } finally {
        setIsLoadingCashSession(false);
    }
  }, [cashRegisterSessionsCollectionRef, selectedStore, user]);

  const fetchServiceOrders = React.useCallback(async () => {
    if (!serviceOrdersCollectionRef || !selectedStore) {
        setIsLoading(false);
        setAllServiceOrders([]);
        return;
    }
    setIsLoading(true);
    try {
      const q = query(serviceOrdersCollectionRef, where("storeId", "==", selectedStore.id), orderBy("createdAt", "desc"));
      const data = await getDocs(q);
      const fetchedOs: ServiceOrder[] = data.docs.map((doc) => {
        const docData = doc.data();
        return {
          ...(docData as Omit<ServiceOrder, 'id' | 'createdAt'>), 
          id: doc.id,
          createdAt: (docData.createdAt as Timestamp)?.toDate().toISOString() || new Date().toISOString(),
          estimatedCompletion: docData.estimatedCompletion, // Keep as string if stored as YYYY-MM-DD
        };
      });
      setAllServiceOrders(fetchedOs);
    } catch (error) {
      console.error("Error fetching service orders:", error);
      toast({ title: "Erro ao buscar OS", description: "Tente recarregar a página.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [serviceOrdersCollectionRef, selectedStore, toast]);
  
  const fetchCustomers = React.useCallback(async () => {
    if (!customersCollectionRef || !selectedStore) {
      setIsLoadingCustomers(false);
      return;
    }
    setIsLoadingCustomers(true);
    const q = query(customersCollectionRef, where("storeId", "==", selectedStore.id), orderBy("name"));

    const unsubscribe = onSnapshot(q, 
      (querySnapshot) => {
        const allCustomers = querySnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as CustomerType));
        setCustomers(allCustomers);
        setIsLoadingCustomers(false);
      },
      async (error) => {
        console.error("Error fetching customers for OS form:", error);
        toast({ title: "Erro ao buscar clientes", description: "Não foi possível carregar a lista de clientes.", variant: "destructive" });
        setIsLoadingCustomers(false);
        const permissionError = new FirestorePermissionError({
          path: customersCollectionRef.path,
          operation: 'list',
          error,
        });
        errorEmitter.emit('permission-error', permissionError);
      }
    );
    return unsubscribe;
  }, [customersCollectionRef, selectedStore, toast]);

  const fetchEmployees = React.useCallback(async () => {
    if (!employeesCollectionRef || !selectedStore) {
      setIsLoadingEmployees(false);
      setEmployees([]);
      return;
    }
    setIsLoadingEmployees(true);
    try {
      const q = query(employeesCollectionRef, where("storeId", "==", selectedStore.id), where("status", "==", "Ativo"), orderBy("name"));
      const data = await getDocs(q);
      const fetchedEmployees: Employee[] = data.docs.map((doc) => ({
        ...(doc.data() as Omit<Employee, 'id' | 'createdAt'>),
        id: doc.id,
        createdAt: doc.data().createdAt?.toDate() || new Date(),
      }));
      setEmployees(fetchedEmployees);
    } catch (error) {
      console.error("Error fetching employees for OS form:", error);
      toast({ title: "Erro ao buscar técnicos", description: "Não foi possível carregar a lista de técnicos.", variant: "destructive" });
    } finally {
      setIsLoadingEmployees(false);
    }
  }, [employeesCollectionRef, selectedStore, toast]);

  const fetchProducts = React.useCallback(async () => {
    if (!productsCollectionRef || !selectedStore) {
      setIsLoadingProducts(false);
      setProducts([]);
      return;
    }
    setIsLoadingProducts(true);
    try {
      const q = query(productsCollectionRef, where("storeId", "==", selectedStore.id), where("isActive", "==", true), orderBy("name"));
      const data = await getDocs(q);
      const fetchedProducts: Product[] = data.docs.map((doc) => ({
        ...(doc.data() as Omit<Product, 'id'>),
        id: doc.id,
      }));
      setProducts(fetchedProducts);
    } catch (error) {
      console.error("Error fetching products for OS form:", error);
      toast({ title: "Erro ao buscar produtos", description: "Não foi possível carregar a lista de produtos.", variant: "destructive" });
    } finally {
      setIsLoadingProducts(false);
    }
  }, [productsCollectionRef, selectedStore, toast]);


  React.useEffect(() => {
    if (user && selectedStore) {
        fetchServiceOrders();
        const unsub = fetchCustomers();
        fetchEmployees();
        fetchProducts();
        fetchCurrentCashSession();
        return () => {
          unsub.then(u => u && u());
        }
    } else {
        setIsLoading(false);
        setAllServiceOrders([]);
        setIsLoadingCustomers(false);
        setCustomers([]);
        setIsLoadingEmployees(false);
        setEmployees([]);
        setIsLoadingProducts(false);
        setProducts([]);
        setIsLoadingCashSession(false);
        setCurrentCashSession(null);
    }
  }, [user, selectedStore, fetchServiceOrders, fetchCustomers, fetchEmployees, fetchProducts, fetchCurrentCashSession]);

  const serviceOrders = React.useMemo(() => {
    if (statusFilter === "all") return allServiceOrders;
    return allServiceOrders.filter(os => os.status === statusFilter);
  }, [allServiceOrders, statusFilter]);
  

  React.useEffect(() => {
    if (productSearchTerm) {
      const lowerCaseSearch = productSearchTerm.toLowerCase();
      const results = products.filter(p => 
          p.name.toLowerCase().includes(lowerCaseSearch) ||
          (p.barcode && p.barcode.includes(productSearchTerm)) ||
          (p.internalCode && p.internalCode.includes(productSearchTerm))
      ).slice(0, 5); // Limit results to 5
      setProductSearchResults(results);
    } else {
      setProductSearchResults([]);
    }
  }, [productSearchTerm, products]);
  
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    if (type === 'number') {
      setFormData(prev => ({...prev, [name]: value === '' ? undefined : parseFloat(value) }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
    if (name === "customerName" && selectedOsFormCustomerId) {
        setSelectedOsFormCustomerId(undefined); 
        setFormData(prev => ({ ...prev, customerId: undefined }));
    }
  };

  const handleSelectChange = (name: keyof ServiceOrderFormData, value: string) => {
    setFormData(prev => ({ ...prev, [name]: value }));
  }
  
  React.useEffect(() => {
    const currentPartsValue = partsCart.reduce((sum, item) => sum + item.itemTotal, 0);
    const { serviceValue, discount } = formData;
    const newTotal = (serviceValue || 0) + currentPartsValue - (discount || 0);
    setFormData(prev => ({ ...prev, total: Math.max(0, newTotal), partsValue: currentPartsValue }));
  }, [formData.serviceValue, partsCart, formData.discount]);

  const addPartToCart = (product: Product) => {
    setPartsCart((prev) => {
      if (product.stock === undefined || product.stock <= 0) {
        toast({ title: "Estoque Esgotado", variant: "destructive" });
        return prev;
      }
      const existingItem = prev.find((item) => item.productId === product.id);
      if (existingItem) {
        const newQuantity = existingItem.quantity + 1;
        if (newQuantity > product.stock) {
          toast({ title: "Estoque Insuficiente", variant: "destructive" });
          return prev;
        }
        return prev.map((item) =>
          item.productId === product.id ? { ...item, quantity: newQuantity, itemTotal: newQuantity * item.price } : item
        );
      }
      const newItem: SaleItemDetail = {
        productId: product.id, name: product.name, quantity: 1, price: product.price,
        itemTotal: product.price, category: product.category, barcode: product.barcode, imageUrl: product.imageUrl,
      };
      return [...prev, newItem];
    });
    setProductSearchTerm("");
    setProductSearchResults([]);
  };

  const updatePartQuantity = (productId: string, newQuantity: number) => {
    setPartsCart((prev) => prev.map(item =>
        item.productId === productId ? { ...item, quantity: newQuantity, itemTotal: newQuantity * item.price } : item
    ).filter(item => item.quantity > 0)); // Remove if quantity is 0 or less
  };

  const removePartFromCart = (productId: string) => {
    setPartsCart((prev) => prev.filter((item) => item.productId !== productId));
  };


  const handleSubmit = async () => {
    if (!formData.customerName?.trim()) {
      toast({ title: "Erro de Validação", description: "Nome do cliente é obrigatório.", variant: "destructive" });
      return;
    }
    if (!formData.problemDescription?.trim()) {
      toast({ title: "Erro de Validação", description: "Descrição do problema é obrigatória.", variant: "destructive" });
      return;
    }
    if (!serviceOrdersCollectionRef || !selectedStore || !user) {
      toast({ title: "Erro", description: "Não foi possível conectar ao banco de dados, ou loja/usuário não selecionado(a).", variant: "destructive" });
      return;
    }
    setIsSubmitting(true);
    try {
      const currentPartsValue = partsCart.reduce((sum, item) => sum + item.itemTotal, 0);
      let osNumber: number | undefined = editingOs?.osNumber;

      const settingsDocRef = doc(db, "companySettings", selectedStore.id);
      
      if (!editingOs) {
        const settingsSnap = await getDoc(settingsDocRef);
        const settingsData = settingsSnap.data() as CompanySettings;
        osNumber = (settingsData.numeroInicialOS || 0) + 1;
      }

      const osDataToSubmit: Partial<ServiceOrderFormData> = {
        ...formData,
        osNumber,
        partsValue: currentPartsValue,
        usedParts: partsCart,
      };

      if (editingOs) {
        const osDoc = doc(db, "serviceOrders", editingOs.id);
        await updateDoc(osDoc, osDataToSubmit);
        toast({ title: "OS atualizada!", description: "Os dados da OS foram salvos." });

        const justFinalized = osDataToSubmit.status === 'Finalizado' && editingOs.status !== 'Finalizado';
        if (justFinalized) {
          const finalOSData = { ...editingOs, ...osDataToSubmit } as ServiceOrder;
          const isReadyToInvoice = finalOSData.total && finalOSData.total > 0 && finalOSData.customerId && !finalOSData.relatedSaleId;
          
          closeModal();
          
          if (isReadyToInvoice) {
            setTimeout(() => setOsForNFePrompt(finalOSData), 200);
          } else if (!finalOSData.relatedSaleId) {
            toast({
              title: "OS Finalizada",
              description: "Para gerar a venda para NFe, a OS precisa de um cliente cadastrado e valor total maior que zero.",
              variant: "default",
              duration: 7000,
            });
          }
        } else {
          closeModal();
        }
      } else {
        const batch = writeBatch(db);
        const newOsRef = doc(serviceOrdersCollectionRef);
        const fullData = { ...osDataToSubmit, storeId: selectedStore.id, createdAt: serverTimestamp() };
        batch.set(newOsRef, fullData);
        batch.update(settingsDocRef, { numeroInicialOS: increment(1) });
        await batch.commit();
        toast({ title: "OS adicionada!", description: "Nova OS registrada com sucesso." });
        closeModal();
      }
      fetchServiceOrders();
    } catch (error) {
      console.error("Error submitting OS:", error);
      toast({ title: "Erro ao salvar OS", description: "Não foi possível salvar os dados da OS.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openModal = (os?: ServiceOrder) => {
    if (os) {
      setEditingOs(os);
      setSelectedOsFormCustomerId(os.customerId);
      setPartsCart(os.usedParts || []);
      setFormData({
        customerId: os.customerId,
        customerName: os.customerName,
        technicianName: os.technicianName,
        equipmentType: os.equipmentType,
        productInvolved: os.productInvolved,
        problemDescription: os.problemDescription,
        status: os.status,
        estimatedCompletion: os.estimatedCompletion, // Already YYYY-MM-DD string
        notes: os.notes,
        serviceValue: os.serviceValue,
        partsValue: os.partsValue,
        discount: os.discount,
        total: os.total,
        osNumber: os.osNumber,
      });

    } else {
      setEditingOs(null);
      setFormData({ status: "Recebido", customerName: "", technicianName: "", productInvolved: "", estimatedCompletion: "" }); 
      setSelectedOsFormCustomerId(undefined);
      setPartsCart([]);
    }
    setProductSearchTerm("");
    setProductSearchResults([]);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingOs(null);
    setFormData({ status: "Recebido", estimatedCompletion: "" });
    setSelectedOsFormCustomerId(undefined);
    setPartsCart([]);
    setProductSearchTerm("");
    setProductSearchResults([]);
  };

  const handleDelete = async (osId: string) => {
    if (!selectedStore) return;
    setIsSubmitting(true); 
    try {
      const osDoc = doc(db, "serviceOrders", osId);
      await deleteDoc(osDoc);
      toast({ title: "OS excluída!", description: "A OS foi removida com sucesso." });
      fetchServiceOrders();
    } catch (error) {
      console.error("Error deleting OS:", error);
      toast({ title: "Erro ao excluir OS", description: "Não foi possível remover a OS.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusBadgeVariant = (status: ServiceOrderStatus) => {
    switch (status) {
      case "Recebido": return "outline";
      case "Em andamento": return "secondary";
      case "Aguardando Aprovação":
      case "Aguardando Peças": return "secondary";
      case "Pronto": return "default";
      case "Finalizado": return "destructive"; 
      case "Cancelado": 
        return "destructive";
      default: return "outline";
    }
  };
  
  const handleStatusChange = async (osId: string, newStatus: ServiceOrderStatus) => {
    const os = allServiceOrders.find(o => o.id === osId);
    if (!os) return;

    setUpdatingStatusId(osId);
    try {
      const osDoc = doc(db, "serviceOrders", osId);
      await updateDoc(osDoc, { status: newStatus });
      
      const updatedServiceOrders = allServiceOrders.map(order =>
        order.id === osId ? { ...order, status: newStatus } : order
      );
      setAllServiceOrders(updatedServiceOrders);

      toast({ title: "Status Atualizado!", description: `A OS foi atualizada para "${newStatus}".` });

      if (newStatus === "Finalizado") {
        const finalOS = updatedServiceOrders.find(o => o.id === osId);
        if (finalOS) {
            if (!finalOS.total || finalOS.total <= 0) {
                 toast({ title: "OS Finalizada", description: "Para faturar, edite a OS e adicione os valores.", variant: "default", duration: 5000 });
            } else if (!finalOS.customerId) {
                toast({ title: "OS Finalizada", description: "Para faturar, edite a OS e associe a um cliente cadastrado.", variant: "default", duration: 5000 });
            } else if (finalOS.relatedSaleId) {
                 toast({ title: "OS Finalizada", description: `Já possui uma venda associada (ID: ${finalOS.relatedSaleId.substring(0,6)}...).`, variant: "default", duration: 5000 });
            } else {
                setOsForNFePrompt(finalOS);
            }
        }
      }

    } catch (error) {
      console.error("Error updating status:", error);
      toast({ title: "Erro ao atualizar status", variant: "destructive" });
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handlePrintOs = (osId: string) => {
    window.open(`/os-publica/${osId}`, '_blank');
  };
  
  const handleGenerateSaleForNFe = async (os: ServiceOrder) => {
    if (!user || !selectedStore) return;
    if (!currentCashSession) {
        toast({
            title: "Caixa Fechado",
            description: "É necessário abrir o caixa no PDV para faturar uma Ordem de Serviço.",
            variant: "destructive",
            duration: 7000,
        });
        return;
    }
    if (!os.total || os.total <= 0) {
      toast({ title: "Valor Inválido", description: "A OS precisa ter um valor total maior que zero para ser faturada.", variant: "destructive" });
      return;
    }
    if (!os.customerId) {
        toast({ title: "Cliente não identificado", description: "Selecione um cliente cadastrado na OS para emitir a NFe.", variant: "destructive"});
        return;
    }

    setIsGeneratingSale(os.id);
    const batch = writeBatch(db);

    try {
      const salesCollectionRef = collection(db, "sales");
      const newSaleRef = doc(salesCollectionRef);
      
      const saleItems: SaleItemDetail[] = [];
      if (os.usedParts && os.usedParts.length > 0) {
        os.usedParts.forEach(part => {
            saleItems.push({
                productId: part.productId,
                name: part.name,
                quantity: part.quantity,
                price: part.price,
                itemTotal: part.itemTotal,
                category: part.category || 'Peças',
                barcode: part.barcode,
                imageUrl: part.imageUrl,
            });
        });
      }
      if (os.serviceValue && os.serviceValue > 0) {
          saleItems.push({
              productId: 'SERVICE_ITEM',
              name: `Serviço referente à OS #${os.osNumber || os.id.substring(0, 6)}`,
              quantity: 1,
              price: os.serviceValue,
              itemTotal: os.serviceValue,
              category: 'Serviços'
          });
      }
      
      const saleData: Omit<Sale, 'id'> = {
        storeId: selectedStore.id,
        userId: user.uid,
        attendantName: os.technicianName || "N/A",
        items: saleItems,
        subtotal: (os.serviceValue || 0) + (os.partsValue || 0),
        discount: os.discount || 0,
        total: os.total || 0,
        paymentMethod: "Outros", // Default payment method, should be confirmed in PDV
        createdAt: serverTimestamp(),
        customerId: os.customerId,
        customerName: os.customerName,
        employeeId: employees.find(emp => emp.name === os.technicianName)?.id,
        cashRegisterSessionId: currentCashSession.id,
        saleNotes: `Venda gerada a partir da OS #${os.osNumber || os.id.substring(0,6)}. Descrição: ${os.problemDescription}`,
        fiscalDocumentOptionSelected: 'NFe',
        finalidadeNFe: '1 - NF-e normal',
      };
      batch.set(newSaleRef, saleData);

      if (os.usedParts && os.usedParts.length > 0) {
          for (const part of os.usedParts) {
              const productDocRef = doc(db, "products", part.productId);
              batch.update(productDocRef, { stock: increment(-part.quantity) });
          }
      }

      const osDocRef = doc(db, "serviceOrders", os.id);
      batch.update(osDocRef, { relatedSaleId: newSaleRef.id, status: "Finalizado" });

      await batch.commit();

      toast({ title: "Venda Gerada!", description: "A venda foi criada e está pronta para emissão fiscal.", className: "bg-emerald-600 text-white" });
      fetchServiceOrders(); // Refresh list to show updated status
      router.push(`/comprovante/${newSaleRef.id}`);

    } catch (error) {
      console.error("Error generating sale from OS:", error);
      toast({ title: "Erro ao gerar venda", variant: "destructive"});
    } finally {
      setIsGeneratingSale(null);
    }
  };

  const handleSendWhatsAppOs = async (os: ServiceOrder) => {
    if (!os.customerId || os.customerId === 'consumidor_final') {
        toast({ title: "Cliente não identificado", description: "É necessário um cliente cadastrado para enviar notificação via WhatsApp.", variant: "destructive" });
        return;
    }
    setWppLoadingId(os.id);
    try {
        const customerDoc = await getDoc(doc(db, "customers", os.customerId));
        if (!customerDoc.exists() || !customerDoc.data().phone) {
            toast({ title: "Telefone não encontrado", description: "O cliente da OS não possui um número de telefone.", variant: "destructive" });
            return;
        }
        
        const customerData = customerDoc.data() as CustomerType;
        const phone = customerData.phone!.replace(/\D/g, "");
        const internationalPhone = phone.startsWith('55') ? phone : `55${phone}`;
        
        const message = `Olá ${customerData.name}, sua Ordem de Serviço #${os.osNumber || os.id.substring(0, 8)} teve uma atualização. Status atual: ${os.status}. Para mais detalhes, acesse: ${window.location.origin}/os-publica/${os.id}`;
        const encodedMessage = encodeURIComponent(message);
        
        const url = `https://wa.me/${internationalPhone}?text=${encodedMessage}`;
        window.open(url, "_blank");

    } catch (error) {
        console.error("Error sending OS WhatsApp message:", error);
        toast({ title: "Erro ao enviar mensagem", description: "Não foi possível buscar os dados do cliente.", variant: "destructive"});
    } finally {
        setWppLoadingId(null);
    }
  };
  
  const globalLoading = isLoading || loadingStores || isLoadingCashSession;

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
        title="Ordens de Serviço"
        description={selectedStore ? `Acompanhe as OS da loja: ${selectedStore.name}` : "Acompanhe e gerencie as ordens de serviço."}
        actionButton={
          <Button onClick={() => openModal()} className="bg-primary hover:bg-primary/90 text-primary-foreground" disabled={!selectedStore || globalLoading}>
            <PlusCircle className="mr-2 h-4 w-4" /> Nova OS
          </Button>
        }
      />

      <div className="mb-4 flex items-center gap-4">
        <Filter className="h-5 w-5 text-muted-foreground" />
        <Select 
            value={statusFilter} 
            onValueChange={(value: ServiceOrderStatus | "all") => setStatusFilter(value)}
            disabled={!selectedStore || globalLoading}
        >
          <SelectTrigger className="w-[180px] bg-card">
            <SelectValue placeholder="Filtrar por status..." />
          </SelectTrigger>
          <SelectContent className="bg-popover">
            <SelectItem value="all">Todos os Status</SelectItem>
            {ALL_STATUSES.map(status => (
              <SelectItem key={status} value={status}>{status}</SelectItem>
            ))}
          </SelectContent>
        </Select>
         {globalLoading && selectedStore && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
      </div>

      {!selectedStore ? (
        <div className="text-center text-muted-foreground py-12">
          <Store className="h-16 w-16 mx-auto mb-4 text-primary" />
          <p className="text-xl">Nenhuma loja selecionada.</p>
          <p>Por favor, selecione uma loja para visualizar as ordens de serviço.</p>
          <Button onClick={() => router.push('/selecionar-loja')} className="mt-6">
            Selecionar Loja
          </Button>
        </div>
      ) : globalLoading ? (
         <div className="flex justify-center items-center py-10">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
         </div>
      ) : (
        <Card className="shadow-xl">
            <CardContent className="p-0">
            <Table>
                <TableHeader>
                <TableRow>
                    <TableHead>Nº OS</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Equipamento</TableHead>
                    <TableHead>Técnico</TableHead>
                    <TableHead>Problema</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Data Criação</TableHead>
                    <TableHead className="text-center">Ações</TableHead>
                </TableRow>
                </TableHeader>
                <TableBody>
                {serviceOrders.length === 0 && !globalLoading ? (
                    <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                        Nenhuma ordem de serviço encontrada {statusFilter !== "all" ? `com o status "${statusFilter}"` : ""} para esta loja.
                    </TableCell>
                    </TableRow>
                ) : (
                    serviceOrders.map((os) => (
                    <TableRow key={os.id}>
                        <TableCell className="font-mono text-sm">{os.osNumber || os.id.substring(0, 6)}</TableCell>
                        <TableCell className="font-medium">{os.customerName}</TableCell>
                        <TableCell className="text-muted-foreground">{os.productInvolved || "Não espec."}</TableCell>
                        <TableCell>{os.technicianName || "N/A"}</TableCell>
                        <TableCell className="max-w-xs truncate">{os.problemDescription}</TableCell>
                        <TableCell>
                         {updatingStatusId === os.id ? (
                            <div className="flex items-center justify-center">
                              <Loader2 className="h-4 w-4 animate-spin" />
                            </div>
                          ) : (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant={getStatusBadgeVariant(os.status)}
                                  className="w-full justify-between h-8 text-xs"
                                  disabled={isSubmitting || !!isGeneratingSale}
                                >
                                  {os.status}
                                  <ChevronDown className="ml-2 h-4 w-4 opacity-70" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent>
                                <DropdownMenuLabel>Mudar Status</DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuRadioGroup
                                  value={os.status}
                                  onValueChange={(newStatus) =>
                                    handleStatusChange(os.id, newStatus as ServiceOrderStatus)
                                  }
                                >
                                  {ALL_STATUSES.map(status => (
                                    <DropdownMenuRadioItem key={status} value={status}>
                                      {status}
                                    </DropdownMenuRadioItem>
                                  ))}
                                </DropdownMenuRadioGroup>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </TableCell>
                        <TableCell>{new Date(os.createdAt).toLocaleDateString()}</TableCell>
                        <TableCell className="text-center space-x-1">
                          <Button variant="outline" size="icon" onClick={() => handleSendWhatsAppOs(os)} disabled={wppLoadingId === os.id || !!isGeneratingSale || !!updatingStatusId || !os.customerId || os.customerId === 'consumidor_final'} title="Notificar Cliente via WhatsApp">
                            {wppLoadingId === os.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <WhatsAppIcon className="text-green-500"/>}
                          </Button>
                          <Button variant="outline" size="icon" onClick={() => handlePrintOs(os.id)} title="Ver / Imprimir OS">
                            <Printer className="h-4 w-4 text-primary" />
                          </Button>
                        <Button variant="outline" size="icon" onClick={() => openModal(os)} disabled={isSubmitting || !!isGeneratingSale || !!updatingStatusId} title="Editar OS">
                            <Edit className="h-4 w-4" />
                        </Button>
                        {(os.status === 'Pronto' || os.status === 'Finalizado') && (
                            <Button 
                                variant="secondary" 
                                size="icon" 
                                onClick={() => setOsForNFePrompt(os)}
                                disabled={isSubmitting || !!os.relatedSaleId || !os.customerId || !os.total || os.total <= 0 || !!isGeneratingSale || !!updatingStatusId}
                                title={os.relatedSaleId ? "Venda já gerada" : !os.customerId ? "Cliente não cadastrado" : "Faturar e Gerar Venda para NFe"}
                            >
                                {isGeneratingSale === os.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <FileText className="h-4 w-4" />}
                            </Button>
                        )}
                        <Button variant="destructive" size="icon" onClick={() => handleDelete(os.id)} disabled={isSubmitting || !!isGeneratingSale || !!updatingStatusId} title="Excluir OS">
                            <Trash2 className="h-4 w-4" />
                        </Button>
                        </TableCell>
                    </TableRow>
                    ))
                )}
                </TableBody>
            </Table>
            </CardContent>
        </Card>
      )}

      {/* Main Edit/Create Modal */}
      <Dialog open={isModalOpen} onOpenChange={(isOpen) => { if (!isOpen) closeModal(); else setIsModalOpen(isOpen);}}>
        <DialogContent className="sm:max-w-4xl bg-card">
          <DialogHeader>
            <DialogTitle className="font-headline">{editingOs ? `Editar OS #${editingOs.osNumber || editingOs.id.substring(0,8)}...` : "Nova OS"}</DialogTitle>
            <DialogDescription>
              {editingOs ? "Atualize os detalhes da ordem de serviço." : "Crie uma nova ordem de serviço."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 py-4 max-h-[70vh] overflow-y-auto pr-3">
             {/* Left Column */}
            <div className="space-y-4">
                <div className="space-y-1.5">
                    <Label htmlFor="customerName">Cliente*</Label>
                    <Select value={selectedOsFormCustomerId} onValueChange={(customerId) => { if (customerId === ADD_NEW_CUSTOMER_KEY) { router.push('/clientes/novo'); return; } const selectedCustomer = customers.find(c => c.id === customerId); if (selectedCustomer) { setFormData(prev => ({ ...prev, customerName: selectedCustomer.name, customerId: selectedCustomer.id })); setSelectedOsFormCustomerId(customerId); } }} disabled={isSubmitting || isLoadingCustomers} >
                        <SelectTrigger className="bg-input"><SelectValue placeholder={isLoadingCustomers ? "Carregando..." : "Selecionar cliente"} /></SelectTrigger>
                        <SelectContent className="bg-popover">
                            <SelectItem value={ADD_NEW_CUSTOMER_KEY}><span className="flex items-center text-primary"><PlusCircle className="mr-2 h-4 w-4" /> Cadastrar Novo Cliente...</span></SelectItem>
                            {customers.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <Input name="customerName" placeholder="Ou digite o nome do cliente" value={formData.customerName || ""} onChange={handleInputChange} className="bg-input mt-1" disabled={isSubmitting}/>
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="equipmentType">Tipo de Equipamento*</Label>
                    <Select value={formData.equipmentType} onValueChange={(v) => handleSelectChange('equipmentType', v)} disabled={isSubmitting}><SelectTrigger id="equipmentType" className="bg-input"><SelectValue placeholder="Selecione..." /></SelectTrigger><SelectContent className="bg-popover">{EQUIPMENT_TYPES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
                </div>
                 <div className="space-y-1.5">
                    <Label htmlFor="productInvolved">Equipamento e Defeito (breve descrição)</Label>
                    <Input id="productInvolved" name="productInvolved" value={formData.productInvolved || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} placeholder="Ex: iPhone 11, tela trincada" />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="problemDescription">Descrição Detalhada do Problema*</Label>
                    <Textarea id="problemDescription" name="problemDescription" value={formData.problemDescription || ""} onChange={handleInputChange} className="bg-input min-h-[100px]" disabled={isSubmitting} />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="notes">Observações e Diagnóstico Técnico</Label>
                    <Textarea id="notes" name="notes" value={formData.notes || ""} onChange={handleInputChange} className="bg-input min-h-[80px]" disabled={isSubmitting}/>
                </div>
            </div>

            {/* Right Column */}
            <div className="space-y-4">
                 <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="technicianName">Técnico Responsável</Label>
                        <Select value={formData.technicianName} onValueChange={(v) => handleSelectChange('technicianName', v)} disabled={isSubmitting || isLoadingEmployees}><SelectTrigger id="technicianName" className="bg-input"><SelectValue placeholder={isLoadingEmployees ? "Carregando..." : "Selecionar"} /></SelectTrigger><SelectContent className="bg-popover">{employees.map(e => <SelectItem key={e.id} value={e.name}>{e.name}</SelectItem>)}</SelectContent></Select>
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="status">Status da OS</Label>
                        <Select value={formData.status} onValueChange={(v: ServiceOrderStatus) => handleSelectChange('status', v)} disabled={isSubmitting}><SelectTrigger className="bg-input"><SelectValue placeholder="Selecione" /></SelectTrigger><SelectContent className="bg-popover">{ALL_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
                    </div>
                </div>
                 <div className="space-y-1.5">
                    <Label htmlFor="estimatedCompletion">Previsão de Conclusão</Label>
                    <Input id="estimatedCompletion" name="estimatedCompletion" type="date" value={formData.estimatedCompletion || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
                </div>

                <Separator className="my-4"/>
                
                <div className="space-y-3">
                    <h4 className="font-medium text-primary">Peças e Serviços</h4>
                    <div className="space-y-1.5">
                        <Label htmlFor="serviceValue">Valor do Serviço (R$)</Label>
                        <Input id="serviceValue" name="serviceValue" type="number" step="0.01" value={formData.serviceValue || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
                    </div>
                    <div className="space-y-1.5 relative">
                        <Label htmlFor="partSearch">Adicionar Peça/Produto</Label>
                        <Search className="absolute left-3 top-9 h-4 w-4 text-muted-foreground" />
                        <Input id="partSearch" value={productSearchTerm} onChange={e => setProductSearchTerm(e.target.value)} className="pl-10 bg-input" disabled={isSubmitting || isLoadingProducts} placeholder="Buscar peça..." />
                        {productSearchResults.length > 0 && (
                            <Card className="absolute z-10 w-full mt-1 bg-popover shadow-lg max-h-48 overflow-y-auto border"><CardContent className="p-0">{productSearchResults.map(p => (<div key={p.id} onClick={() => addPartToCart(p)} className="flex items-center gap-2 p-2 hover:bg-accent cursor-pointer"><Image src={p.imageUrl || DEFAULT_PLACEHOLDER_IMAGE} alt={p.name} width={32} height={32} className="rounded" data-ai-hint="product item" /><div className="text-sm"><p>{p.name}</p><p className="text-xs text-muted-foreground">Estoque: {p.stock ?? 0}</p></div></div>))}</CardContent></Card>
                        )}
                    </div>
                    <ScrollArea className="h-40 w-full rounded-md border p-2 bg-muted/40">
                        {partsCart.length === 0 ? <p className="text-xs text-muted-foreground text-center pt-4">Nenhuma peça adicionada.</p> : (
                        <Table><TableHeader><TableRow><TableHead>Peça</TableHead><TableHead className="w-24">Qtd</TableHead><TableHead className="w-24 text-right">Total</TableHead><TableHead className="w-10"></TableHead></TableRow></TableHeader>
                        <TableBody>{partsCart.map(item => (<TableRow key={item.productId}><TableCell className="font-medium py-1">{item.name}</TableCell><TableCell className="py-1"><Input type="number" value={item.quantity} onChange={e => updatePartQuantity(item.productId, parseInt(e.target.value))} className="h-7 w-16 bg-input" /></TableCell><TableCell className="text-right py-1">R$ {item.itemTotal.toFixed(2)}</TableCell><TableCell className="py-1"><Button type="button" variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => removePartFromCart(item.productId)}><Trash2 className="h-4 w-4"/></Button></TableCell></TableRow>))}</TableBody></Table>
                        )}
                    </ScrollArea>
                    <div className="grid grid-cols-2 gap-4 pt-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="partsValue">Valor das Peças (R$)</Label>
                            <Input id="partsValue" name="partsValue" type="number" value={formData.partsValue?.toFixed(2) || "0.00"} className="bg-muted" disabled />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="discount">Desconto (R$)</Label>
                            <Input id="discount" name="discount" type="number" step="0.01" value={formData.discount || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
                        </div>
                    </div>
                     <div className="text-right font-bold text-lg pt-2">
                        Total: R$ {formData.total?.toFixed(2) || '0.00'}
                    </div>
                </div>
            </div>
          </div>
          <DialogFooter>
            {editingOs && (
              <Button type="button" variant="secondary" onClick={() => handlePrintOs(editingOs.id)} disabled={isSubmitting} className="mr-auto"><Printer className="mr-2 h-4 w-4" /> Imprimir OS</Button>
            )}
            <DialogClose asChild><Button variant="outline" onClick={closeModal} disabled={isSubmitting}>Cancelar</Button></DialogClose>
            <Button onClick={handleSubmit} className="bg-primary hover:bg-primary/90 text-primary-foreground" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {editingOs ? "Salvar Alterações" : "Criar OS"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <Dialog open={!!osForNFePrompt} onOpenChange={(isOpen) => { if (!isOpen) setOsForNFePrompt(null); }}>
        <DialogContent className="sm:max-w-md">
            <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                <CheckCircle className="h-6 w-6 text-green-500"/>
                Faturar Ordem de Serviço?
                </DialogTitle>
                <DialogDescription>
                A Ordem de Serviço #{osForNFePrompt?.osNumber || osForNFePrompt?.id.substring(0, 6)} será convertida em uma venda. Esta ação registrará a entrada financeira no caixa atual.
                </DialogDescription>
            </DialogHeader>
            <div className="py-4">
                <p>O valor total é de <strong>R$ {osForNFePrompt?.total?.toFixed(2)}</strong>.</p>
                <p className="mt-2 text-sm text-muted-foreground">Após faturar, a venda poderá ser usada para emitir o documento fiscal (NF-e/NFC-e) na tela de Notas Fiscais.</p>
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setOsForNFePrompt(null)}>
                Cancelar
                </Button>
                <Button
                onClick={() => {
                    if (osForNFePrompt) {
                    handleGenerateSaleForNFe(osForNFePrompt);
                    }
                    setOsForNFePrompt(null);
                }}
                className="bg-primary hover:bg-primary/90 text-primary-foreground"
                disabled={isGeneratingSale === osForNFePrompt?.id}
                >
                {(isGeneratingSale === osForNFePrompt?.id) && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                Sim, Faturar e Gerar Venda
                </Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
