
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { PlusCircle, Trash2, Search, Receipt, MinusCircle, Loader2, User, Store, UsersRound, Calendar } from "lucide-react";
import type { Product, SaleItemDetail, Customer, Employee, Budget, BudgetStatus } from "@/lib/types";
import Image from "next/image";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, serverTimestamp, addDoc, query, where, orderBy } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useRouter } from "next/navigation";
import { addDays, format } from "date-fns";
import { PageHeader } from "@/components/shared/page-header";

const DEFAULT_CUSTOMER_ID = "consumidor_final";
const DEFAULT_EMPLOYEE_ID = "atendente_padrao";
const DEFAULT_PLACEHOLDER_IMAGE = "https://placehold.co/40x40.png";


const formatCurrencyForInput = (value: number | undefined): string => {
  if (value === undefined || value === null || isNaN(value)) {
    return '';
  }
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
};

export default function NovoOrcamentoPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();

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
  const [validUntil, setValidUntil] = React.useState<string>(format(addDays(new Date(), 7), 'yyyy-MM-dd'));

  const [isProductLoading, setIsProductLoading] = React.useState(true);
  const [isCustomerLoading, setIsCustomerLoading] = React.useState(true);
  const [isEmployeeLoading, setIsEmployeeLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);

  const productsCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "products");
  }, [user, selectedStore]);

  const customersCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "customers");
  }, [user, selectedStore]);

  const employeesCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "employees");
  }, [user, selectedStore]);

  const fetchProducts = React.useCallback(async () => {
    if (!productsCollectionRef || !selectedStore) { setIsProductLoading(false); setAllProducts([]); return; }
    setIsProductLoading(true);
    try {
      const q = query(productsCollectionRef, where("storeId", "==", selectedStore.id), orderBy("name"));
      const data = await getDocs(q);
      setAllProducts(data.docs.map((doc) => ({ ...(doc.data() as Omit<Product, 'id'>), id: doc.id })));
    } catch (error) {
      toast({ title: "Erro ao buscar produtos", variant: "destructive" });
    } finally {
      setIsProductLoading(false);
    }
  }, [productsCollectionRef, selectedStore, toast]);

  const fetchCustomers = React.useCallback(async () => {
    if (!customersCollectionRef || !selectedStore) { setIsCustomerLoading(false); setAllCustomers([]); return; }
    setIsCustomerLoading(true);
    try {
      const q = query(customersCollectionRef, where("storeId", "==", selectedStore.id), where("status", "==", "Ativo"), orderBy("name"));
      const data = await getDocs(q);
      setAllCustomers(data.docs.map((doc) => ({ ...(doc.data() as Omit<Customer, 'id'>), id: doc.id })));
    } catch (error) {
      toast({ title: "Erro ao buscar clientes", variant: "destructive" });
    } finally {
      setIsCustomerLoading(false);
    }
  }, [customersCollectionRef, selectedStore, toast]);

  const fetchEmployees = React.useCallback(async () => {
    if (!employeesCollectionRef || !selectedStore) { setIsEmployeeLoading(false); setAllEmployees([]); return; }
    setIsEmployeeLoading(true);
    try {
      const q = query(employeesCollectionRef, where("storeId", "==", selectedStore.id), where("status", "==", "Ativo"), orderBy("name"));
      const data = await getDocs(q);
      setAllEmployees(data.docs.map((doc) => ({ ...(doc.data() as Omit<Employee, 'id' | 'createdAt'>), id: doc.id, createdAt: doc.data().createdAt?.toDate() || new Date() })));
    } catch (error) {
      toast({ title: "Erro ao buscar funcionários", variant: "destructive" });
    } finally {
      setIsEmployeeLoading(false);
    }
  }, [employeesCollectionRef, selectedStore, toast]);

  React.useEffect(() => {
    if (user && selectedStore) {
      fetchProducts();
      fetchCustomers();
      fetchEmployees();
    } else {
      setIsProductLoading(false);
      setIsCustomerLoading(false);
      setIsEmployeeLoading(false);
    }
  }, [user, selectedStore, fetchProducts, fetchCustomers, fetchEmployees]);

  React.useEffect(() => {
    if (searchTerm) {
      const lowerSearchTerm = searchTerm.toLowerCase();
      const filtered = allProducts.filter(
        (p) =>
          p.name.toLowerCase().includes(lowerSearchTerm) ||
          (p.barcode && p.barcode.includes(searchTerm))
      );
      setSearchResults(filtered);
    } else {
      setSearchResults([]);
    }
  }, [searchTerm, allProducts]);

  const addToCart = (product: Product) => {
    setCart((prevCart) => {
      const existingItem = prevCart.find((item) => item.productId === product.id);
      if (existingItem) {
        return prevCart.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + 1, itemTotal: (item.quantity + 1) * item.price }
            : item
        );
      }
      return [...prevCart, { 
        productId: product.id, 
        name: product.name, 
        price: product.price,
        quantity: 1, 
        itemTotal: product.price,
        category: product.category,
        barcode: product.barcode,
        imageUrl: product.imageUrl,
       }];
    });
    setSearchTerm("");
    setSearchResults([]);
  };

  const updateQuantity = (productId: string, newQuantity: number) => {
    if (newQuantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart(prevCart =>
      prevCart.map(item =>
        item.productId === productId
          ? { ...item, quantity: newQuantity, itemTotal: newQuantity * item.price }
          : item
      )
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prevCart) => prevCart.filter((item) => item.productId !== productId));
  };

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


  const handleSaveBudget = async () => {
    if (cart.length === 0) { toast({ title: "Orçamento vazio", variant: "destructive" }); return; }
    if (!user || !selectedStore) { toast({ title: "Erro de Autenticação/Loja", variant: "destructive" }); return; }

    setIsSaving(true);
    try {
      const budgetData: Omit<Budget, 'id'> = {
        storeId: selectedStore.id,
        userId: user.uid,
        items: cart.map(item => ({
            productId: item.productId, name: item.name, quantity: item.quantity, price: item.price,
            itemTotal: item.itemTotal, category: item.category, barcode: item.barcode, imageUrl: item.imageUrl,
        })),
        subtotal,
        discount,
        total,
        createdAt: serverTimestamp(),
        validUntil,
        status: 'Pendente',
        budgetNotes: budgetNotes.trim() || "",
      };

      if (selectedCustomerId && selectedCustomerId !== DEFAULT_CUSTOMER_ID) {
        const customer = allCustomers.find(c => c.id === selectedCustomerId);
        if (customer) {
          budgetData.customerId = customer.id;
          budgetData.customerName = customer.name;
        }
      } else {
         budgetData.customerName = "Consumidor Final";
      }

      const currentAttendant = allEmployees.find(emp => emp.id === selectedEmployeeId);
      budgetData.attendantName = currentAttendant?.name || user.displayName || user.email?.split('@')[0] || "Atendente Padrão";

      const budgetsCollectionRef = collection(db, "budgets");
      await addDoc(budgetsCollectionRef, budgetData);

      toast({ title: "Orçamento Salvo!", description: "O novo orçamento foi registrado com sucesso.", className: "bg-emerald-600 text-white" });
      router.push("/orcamentos");
    } catch (error) {
      console.error("Error saving budget:", error);
      toast({ title: "Erro ao salvar orçamento", variant: "destructive"});
    } finally {
      setIsSaving(false);
    }
  };

  const globalLoading = isProductLoading || isCustomerLoading || isEmployeeLoading || loadingStores;

  if (!selectedStore && !loadingStores) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-var(--header-height,100px)-2rem)] text-muted-foreground p-10">
        <Store className="h-16 w-16 mb-4 text-primary" />
        <p className="text-xl mb-2">Nenhuma loja selecionada.</p>
        <p className="mb-6">Por favor, selecione uma loja para criar um orçamento.</p>
        <Button onClick={() => router.push('/selecionar-loja')}>
          Selecionar Loja
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
    <PageHeader
      title="Novo Orçamento"
      description="Crie um novo orçamento para um cliente."
    />
    <div className="flex flex-col md:flex-row gap-4 flex-grow overflow-hidden">
      <div className="flex-grow flex flex-col gap-4">
        <Card className="shadow-md">
          <CardContent className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Buscar produto por nome ou código de barras..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 text-base h-11 bg-input"
                disabled={globalLoading || isSaving || !selectedStore}
                autoFocus
              />
              {(isProductLoading || loadingStores) && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 animate-spin text-primary" />}
            </div>
            {searchResults.length > 0 && (
              <Card className="mt-2 absolute z-10 w-full max-w-lg bg-popover shadow-lg max-h-60 overflow-y-auto border">
                <CardContent className="p-0">
                  {searchResults.map((product) => (
                    <div key={product.id} onClick={() => addToCart(product)} className="flex items-center gap-3 p-3 hover:bg-accent cursor-pointer border-b last:border-b-0">
                      <Image src={product.imageUrl || DEFAULT_PLACEHOLDER_IMAGE} alt={product.name} width={40} height={40} className="rounded-md object-cover" data-ai-hint="product item"/>
                      <div>
                        <p className="font-medium">{product.name}</p>
                        <p className="text-sm text-muted-foreground">R$ {product.price.toFixed(2)}</p>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </CardContent>
        </Card>

        <Card className="flex-grow shadow-md flex flex-col">
          <CardHeader className="py-3 px-4 border-b">
            <CardTitle className="font-headline text-lg">Itens do Orçamento</CardTitle>
          </CardHeader>
          <CardContent className="p-0 flex-grow overflow-hidden">
            <ScrollArea className="h-full max-h-[calc(100vh-500px)]">
              {cart.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-muted-foreground p-6 text-center">
                  <Receipt className="h-12 w-12 mb-2" />
                  <span className="text-sm">Nenhum item adicionado.</span>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[50px] hidden sm:table-cell p-2">Img</TableHead>
                      <TableHead className="p-2">Produto</TableHead>
                      <TableHead className="w-[120px] text-center p-2">Qtd.</TableHead>
                      <TableHead className="text-right w-[100px] p-2">Unit.</TableHead>
                      <TableHead className="text-right w-[110px] p-2">Total</TableHead>
                      <TableHead className="text-center w-[60px] p-2">Rem.</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {cart.map((item) => (
                      <TableRow key={item.productId}>
                        <TableCell className="hidden sm:table-cell p-1.5"><Image src={item.imageUrl || DEFAULT_PLACEHOLDER_IMAGE} alt={item.name} width={36} height={36} className="rounded object-cover" data-ai-hint="product item"/></TableCell>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell>
                          <div className="flex items-center justify-center gap-1">
                            <Button size="icon" variant="ghost" onClick={() => updateQuantity(item.productId, item.quantity - 1)} className="h-7 w-7" disabled={isSaving}><MinusCircle size={16}/></Button>
                            <Input type="number" value={item.quantity} onChange={(e) => updateQuantity(item.productId, parseInt(e.target.value) || 1)} className="w-14 h-8 text-center bg-input" disabled={isSaving} />
                            <Button size="icon" variant="ghost" onClick={() => updateQuantity(item.productId, item.quantity + 1)} className="h-7 w-7" disabled={isSaving}><PlusCircle size={16}/></Button>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">R$ {item.price.toFixed(2)}</TableCell>
                        <TableCell className="text-right font-semibold">R$ {item.itemTotal.toFixed(2)}</TableCell>
                        <TableCell className="text-center">
                          <Button variant="ghost" size="icon" onClick={() => removeFromCart(item.productId)} className="text-destructive h-8 w-8" disabled={isSaving}><Trash2 className="h-4 w-4" /></Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </ScrollArea>
          </CardContent>
          {cart.length > 0 && <CardFooter className="p-4 border-t bg-muted/30"><div className="flex justify-between items-center w-full"><span className="text-muted-foreground">Itens: {cart.reduce((sum, item) => sum + item.quantity, 0)}</span><span className="text-lg font-bold text-primary">Subtotal: R$ {subtotal.toFixed(2)}</span></div></CardFooter>}
        </Card>
      </div>

      <Card className="w-full md:w-[420px] shadow-lg flex flex-col shrink-0">
        <CardHeader className="py-3 px-4 border-b"><CardTitle className="font-headline text-lg">Detalhes do Orçamento</CardTitle></CardHeader>
        <CardContent className="flex-grow space-y-4 p-4 overflow-y-auto">
            <div className="space-y-1">
              <Label htmlFor="employee">Atendente</Label>
              <Select value={selectedEmployeeId} onValueChange={setSelectedEmployeeId} disabled={isSaving || isEmployeeLoading}>
                <SelectTrigger id="employee" className="h-10 bg-input"><div className="flex items-center gap-2"><UsersRound className="h-4 w-4 text-muted-foreground" /><SelectValue placeholder="Selecionar..." /></div></SelectTrigger>
                <SelectContent className="bg-popover">
                  <SelectItem value={DEFAULT_EMPLOYEE_ID}>Atendente Padrão</SelectItem>
                  {isEmployeeLoading && <SelectItem value="loading_emp" disabled>Carregando...</SelectItem>}
                  {allEmployees.map((e) => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="customer">Cliente</Label>
              <Select value={selectedCustomerId} onValueChange={setSelectedCustomerId} disabled={isSaving || isCustomerLoading}>
                <SelectTrigger id="customer" className="h-10 bg-input"><div className="flex items-center gap-2"><User className="h-4 w-4 text-muted-foreground" /><SelectValue placeholder="Selecionar..." /></div></SelectTrigger>
                <SelectContent className="bg-popover">
                  <SelectItem value={DEFAULT_CUSTOMER_ID}>Consumidor Final</SelectItem>
                  {isCustomerLoading && <SelectItem value="loading_cust" disabled>Carregando...</SelectItem>}
                  {allCustomers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Separator />
            <div className="space-y-1">
                <Label htmlFor="validUntil">Válido Até</Label>
                <Input id="validUntil" type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="bg-input" disabled={isSaving}/>
            </div>
            <div className="space-y-1">
              <Label htmlFor="budgetNotes">Observações</Label>
              <Textarea id="budgetNotes" placeholder="Detalhes, condições, etc." value={budgetNotes} onChange={(e) => setBudgetNotes(e.target.value)} className="bg-input min-h-[80px]" disabled={isSaving}/>
            </div>
            <Separator />
            <div className="space-y-2">
              <div className="flex justify-between items-center"><Label htmlFor="discount">Desconto (R$)</Label><Input id="discount" type="text" value={formatCurrencyForInput(discount)} onChange={handleDiscountChange} className="h-9 text-right bg-input w-28" disabled={isSaving}/></div>
              <div className="flex justify-between font-bold text-2xl text-primary pt-2"><span>TOTAL:</span><span>R$ {total.toFixed(2)}</span></div>
            </div>
        </CardContent>
        <CardFooter className="mt-auto p-3 grid grid-cols-2 gap-3 border-t">
          <Button variant="outline" size="lg" className="w-full" onClick={() => router.push('/orcamentos')} disabled={isSaving}>Cancelar</Button>
          <Button size="lg" className="w-full bg-primary hover:bg-primary/90 text-primary-foreground" onClick={handleSaveBudget} disabled={isSaving || cart.length === 0 || globalLoading}>
            {isSaving ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : null}
            Salvar Orçamento
          </Button>
        </CardFooter>
      </Card>
    </div>
    </div>
  );
}
