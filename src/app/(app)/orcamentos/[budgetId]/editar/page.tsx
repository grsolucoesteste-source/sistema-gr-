
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { PlusCircle, Trash2, Search, Receipt, MinusCircle, Loader2, User, Store, UsersRound, Calendar, CheckSquare } from "lucide-react";
import type { Product, SaleItemDetail, Customer, Employee, Budget, BudgetStatus } from "@/lib/types";
import { BUDGET_STATUSES } from "@/lib/types";
import Image from "next/image";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, updateDoc, getDoc, query, where, orderBy, writeBatch, serverTimestamp } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useParams, useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";

const DEFAULT_CUSTOMER_ID = "consumidor_final";
const DEFAULT_EMPLOYEE_ID = "atendente_padrao";
const DEFAULT_PLACEHOLDER_IMAGE = "https://placehold.co/40x40.png";

const formatCurrencyForInput = (value: number | undefined): string => {
  if (value === undefined || value === null || isNaN(value)) return '';
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(value);
};

export default function EditarOrcamentoPage() {
  const params = useParams();
  const budgetId = params.budgetId as string;
  const router = useRouter();
  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();

  const [budget, setBudget] = React.useState<Budget | null>(null);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [allProducts, setAllProducts] = React.useState<Product[]>([]);
  const [searchResults, setSearchResults] = React.useState<Product[]>([]);
  const [cart, setCart] = React.useState<SaleItemDetail[]>([]);

  const [allCustomers, setAllCustomers] = React.useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = React.useState<string>(DEFAULT_CUSTOMER_ID);

  const [allEmployees, setAllEmployees] = React.useState<Employee[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState<string | undefined>(user?.uid || DEFAULT_EMPLOYEE_ID);

  const [discount, setDiscount] = React.useState<number>(0);
  const [budgetNotes, setBudgetNotes] = React.useState("");
  const [validUntil, setValidUntil] = React.useState<string>("");
  const [status, setStatus] = React.useState<BudgetStatus>("Pendente");

  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);

  const productsCollectionRef = React.useMemo(
    () => (user && selectedStore) ? collection(db, "products") : null,
    [user, selectedStore]
  );
  const customersCollectionRef = React.useMemo(
    () => (user && selectedStore) ? collection(db, "customers") : null,
    [user, selectedStore]
  );
  const employeesCollectionRef = React.useMemo(
    () => (user && selectedStore) ? collection(db, "employees") : null,
    [user, selectedStore]
  );

  // Fetchers
  const fetchProducts = React.useCallback(async () => {
    if (!productsCollectionRef) return;
    try {
      const q = query(productsCollectionRef, where("storeId", "==", selectedStore!.id), orderBy("name"));
      const data = await getDocs(q);
      setAllProducts(data.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)));
    } catch (e) { toast({ title: "Erro ao buscar produtos", variant: "destructive" }); }
  }, [productsCollectionRef, selectedStore, toast]);

  const fetchCustomers = React.useCallback(async () => {
    if (!customersCollectionRef) return;
    try {
      const q = query(customersCollectionRef, where("storeId", "==", selectedStore!.id), where("status", "==", "Ativo"), orderBy("name"));
      const data = await getDocs(q);
      setAllCustomers(data.docs.map(doc => ({ id: doc.id, ...doc.data() } as Customer)));
    } catch (e) { toast({ title: "Erro ao buscar clientes", variant: "destructive" }); }
  }, [customersCollectionRef, selectedStore, toast]);

  const fetchEmployees = React.useCallback(async () => {
    if (!employeesCollectionRef) return;
    try {
      const q = query(employeesCollectionRef, where("storeId", "==", selectedStore!.id), where("status", "==", "Ativo"), orderBy("name"));
      const data = await getDocs(q);
      setAllEmployees(data.docs.map(doc => ({ id: doc.id, ...doc.data() } as Employee)));
    } catch (e) { toast({ title: "Erro ao buscar funcionários", variant: "destructive" }); }
  }, [employeesCollectionRef, selectedStore, toast]);

  // Initial fetchers
  React.useEffect(() => {
    if(selectedStore && user) {
      fetchProducts();
      fetchCustomers();
      fetchEmployees();
    }
  }, [selectedStore, user, fetchProducts, fetchCustomers, fetchEmployees]);

  // Budget loader (after products)
  React.useEffect(() => {
    const fetchBudget = async () => {
      if (!budgetId || !selectedStore) { setIsLoading(false); return; }
      try {
        const budgetDocRef = doc(db, "budgets", budgetId);
        const budgetDocSnap = await getDoc(budgetDocRef);
        if (budgetDocSnap.exists()) {
          const budgetData = { id: budgetDocSnap.id, ...budgetDocSnap.data() } as Budget;
          if (budgetData.storeId !== selectedStore.id) {
            toast({ title: "Acesso Negado", description: "Orçamento não pertence a esta loja.", variant: "destructive" });
            router.push('/orcamentos');
            return;
          }
          setBudget(budgetData);

          const reconstructedCart: SaleItemDetail[] = budgetData.items.map(item => {
            const productInfo = allProducts.find(p => p.id === item.productId);
            if (productInfo) {
              return {
                productId: productInfo.id,
                name: productInfo.name,
                quantity: item.quantity,
                price: item.price,
                itemTotal: item.itemTotal,
                category: productInfo.category,
                barcode: productInfo.barcode,
                imageUrl: productInfo.imageUrl,
              };
            }
            // Produto excluído
            return {
              productId: item.productId,
              name: `${item.name} (Excluído)`,
              price: item.price,
              quantity: item.quantity,
              itemTotal: item.itemTotal,
              category: item.category || "N/A",
              barcode: item.barcode || "",
              imageUrl: item.imageUrl || DEFAULT_PLACEHOLDER_IMAGE,
            } as SaleItemDetail;
          }).filter((item): item is SaleItemDetail => !!item);

          setCart(reconstructedCart);
          setDiscount(budgetData.discount);
          setBudgetNotes(budgetData.budgetNotes || "");
          setValidUntil(budgetData.validUntil || "");
          setStatus(budgetData.status);
          setSelectedCustomerId(budgetData.customerId || DEFAULT_CUSTOMER_ID);
        } else {
          toast({ title: "Orçamento não encontrado", variant: "destructive" });
          router.push('/orcamentos');
        }
      } catch (error) {
        toast({ title: "Erro ao carregar orçamento", variant: "destructive" });
        router.push('/orcamentos');
      } finally {
        setIsLoading(false);
      }
    };
    if (allProducts.length > 0) { fetchBudget(); }
  }, [budgetId, selectedStore, router, toast, allProducts]);

  React.useEffect(() => {
    if (budget && allEmployees.length > 0) {
      const attendant = allEmployees.find(e => e.name === budget.attendantName);
      setSelectedEmployeeId(attendant?.id || DEFAULT_EMPLOYEE_ID);
    }
  }, [budget, allEmployees]);

  React.useEffect(() => {
    if (searchTerm) {
      setSearchResults(allProducts.filter(p =>
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.barcode && p.barcode.includes(searchTerm))
      ));
    } else {
      setSearchResults([]);
    }
  }, [searchTerm, allProducts]);

  // Cart
  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(i => i.productId === product.id);
      if (existing) {
        return prev.map(i => i.productId === product.id
          ? { ...i, quantity: i.quantity + 1, itemTotal: (i.quantity + 1) * i.price }
          : i
        );
      }
      return [
        ...prev, {
          productId: product.id,
          name: product.name,
          price: product.price,
          quantity: 1,
          itemTotal: product.price,
          category: product.category,
          barcode: product.barcode,
          imageUrl: product.imageUrl,
        }
      ];
    });
    setSearchTerm("");
    setSearchResults([]);
  };
  const updateQuantity = (productId: string, q: number) => {
    if (q <= 0) { setCart(p => p.filter(i => i.productId !== productId)); return; }
    setCart(p => p.map(i => i.productId === productId ? { ...i, quantity: q, itemTotal: q * i.price } : i));
  };
  const removeFromCart = (productId: string) => setCart(p => p.filter(i => i.productId !== productId));
  const subtotal = React.useMemo(() => cart.reduce((sum, item) => sum + item.itemTotal, 0), [cart]);
  const total = React.useMemo(() => Math.max(0, subtotal - discount), [subtotal, discount]);

  const handleDiscountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const cleanedValue = value.replace(/\D/g, '');
    if (cleanedValue === '') {
      setDiscount(0);
    } else {
      const numberValue = parseFloat(cleanedValue) / 100;
      setDiscount(Math.max(0, isNaN(numberValue) ? 0 : numberValue));
    }
  };

  // Update Budget
  const handleUpdateBudget = async () => {
    if (!budgetId || cart.length === 0) { toast({ title: "Orçamento vazio", variant: "destructive" }); return; }
    if (!user || !selectedStore) { toast({ title: "Erro de Autenticação/Loja", variant: "destructive" }); return; }
    setIsSaving(true);
    try {
      const budgetDocRef = doc(db, "budgets", budgetId);
      const budgetData: Partial<Budget> = {
        items: cart.map(item => ({
          productId: item.productId, name: item.name, quantity: item.quantity, price: item.price,
          itemTotal: item.itemTotal, category: item.category, barcode: item.barcode, imageUrl: item.imageUrl
        })),
        subtotal, discount, total, validUntil, status, budgetNotes: budgetNotes.trim(),
      };
      if (selectedCustomerId && selectedCustomerId !== DEFAULT_CUSTOMER_ID) {
        const customer = allCustomers.find(c => c.id === selectedCustomerId);
        if (customer) {
          budgetData.customerId = customer.id;
          budgetData.customerName = customer.name;
        }
      } else {
        budgetData.customerId = undefined;
        budgetData.customerName = "Consumidor Final";
      }
      const attendant = allEmployees.find(e => e.id === selectedEmployeeId);
      budgetData.attendantName = attendant?.name || user.displayName || user.email?.split('@')[0] || "Atendente Padrão";
      await updateDoc(budgetDocRef, budgetData);
      toast({ title: "Orçamento Atualizado!", className: "bg-emerald-600 text-white" });
      router.push("/orcamentos");
    } catch (e) {
      toast({ title: "Erro ao atualizar orçamento", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  // Faturar Orçamento
  const handleConvertToSale = async () => {
    if (!budget) return;
    setIsSaving(true);
    try {
      const batch = writeBatch(db);
      const salesCollectionRef = collection(db, "sales");
      const newSaleRef = doc(salesCollectionRef);

      const saleData = {
        storeId: budget.storeId,
        userId: user!.uid,
        attendantName: budget.attendantName,
        items: budget.items,
        subtotal: budget.subtotal,
        discount: budget.discount,
        total: budget.total,
        paymentMethod: "Outros",
        createdAt: serverTimestamp(),
        customerId: budget.customerId,
        customerName: budget.customerName,
        saleNotes: `Venda gerada a partir do orçamento #${budget.id.substring(0,6)}. ${budget.budgetNotes || ''}`.trim(),
        fiscalDocumentOptionSelected: "None",
      };
      batch.set(newSaleRef, saleData);
      const budgetDocRef = doc(db, "budgets", budget.id);
      batch.update(budgetDocRef, { status: "Faturado" });
      await batch.commit();
      toast({ title: "Orçamento Faturado!", description: "A venda foi criada e o orçamento atualizado.", className: "bg-emerald-600 text-white" });
      router.push(`/vendas`);
    } catch (error) {
      console.error("Error converting budget to sale:", error);
      toast({ title: "Erro ao Faturar", description: "Não foi possível converter o orçamento em venda.", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading || loadingStores) {
    return <div className="flex h-screen items-center justify-center"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>;
  }
  if (!budget) {
    return <div className="flex h-screen items-center justify-center">Orçamento não encontrado.</div>;
  }

  return (
    <div className="container mx-auto py-8">
      <PageHeader title={`Editar Orçamento #${budgetId.substring(0, 6)}...`} description="Modifique os itens, cliente e detalhes do orçamento." />
      <div className="flex flex-col md:flex-row gap-4 flex-grow overflow-hidden">
        {/* ...restante do seu layout permanece igual! */}
      </div>
    </div>
  );
}
