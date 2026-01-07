"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { PlusCircle, Trash2, Search, Receipt, MinusCircle, Loader2, User, Store, KeyRound, LockKeyhole, MinusSquare, AlertTriangle } from "lucide-react";
import type { Product, SaleItemDetail, PaymentMethod, Customer, Sale, Employee, CashRegisterSession, CashDropRecord, NFCeData, CompanySettings } from "@/lib/types";
import Image from "next/image";
import { useToast } from "@/hooks/use-toast";
import { db, auth } from "@/lib/firebase";
import { signInWithEmailAndPassword } from "firebase/auth";
import { collection, getDocs, doc, writeBatch, serverTimestamp, query, where, orderBy, Timestamp, addDoc, updateDoc, limit, getDoc } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { emitNFCe } from "@/ai/flows/emit-nfe-flow";

const paymentMethods: PaymentMethod[] = ["Pix", "Cartão de Crédito", "Cartão de Débito", "Dinheiro", "Outros"];
const DEFAULT_CUSTOMER_ID = "consumidor_final";
const DEFAULT_EMPLOYEE_ID = "atendente_padrao";

function formatCurrencyForInput(value: number | undefined): string {
  if (value === undefined || value === null || isNaN(value)) return '';
  return new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

export default function PdvPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();

  // States
  const [currentTime, setCurrentTime] = React.useState("");
  const [searchTerm, setSearchTerm] = React.useState("");
  const [allProducts, setAllProducts] = React.useState<Product[]>([]);
  const [searchResults, setSearchResults] = React.useState<Product[]>([]);
  const [cart, setCart] = React.useState<SaleItemDetail[]>([]);
  const [isProductLoading, setIsProductLoading] = React.useState(true);

  const [selectedPaymentMethod, setSelectedPaymentMethod] = React.useState<PaymentMethod>(paymentMethods[0]);
  const [amountReceived, setAmountReceived] = React.useState<number | undefined>();
  const [discount, setDiscount] = React.useState<number>(0);
  const [saleNotes, setSaleNotes] = React.useState("");
  const [isFinalizingSale, setIsFinalizingSale] = React.useState(false);

  // Caixa
  const [currentCashSession, setCurrentCashSession] = React.useState<CashRegisterSession | null>(null);
  const [isLoadingCashSession, setIsLoadingCashSession] = React.useState(true);
  const [isCashRegisterModalOpen, setIsCashRegisterModalOpen] = React.useState(false);
  const [cashModalMode, setCashModalMode] = React.useState<'open' | 'close' | null>(null);
  const [openingBalanceInput, setOpeningBalanceInput] = React.useState<number | undefined>();
  const [countedCashInput, setCountedCashInput] = React.useState<number | undefined>();
  const [passwordInput, setPasswordInput] = React.useState<string>("");

  // Firestore refs
  const productsCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "products");
  }, [user, selectedStore]);
  const cashRegisterSessionsCollectionRef = React.useMemo(() => {
     if (!user || !selectedStore) return null;
    return collection(db, "cashRegisterSessions");
  }, [user, selectedStore]);

  React.useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date().toLocaleTimeString('pt-BR')), 1000);
    return () => clearInterval(timer);
  }, []);

  // Buscar produtos
  const fetchProducts = React.useCallback(async () => {
    if (!productsCollectionRef || !selectedStore) {
      setIsProductLoading(false); setAllProducts([]); return;
    }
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

  // Buscar sessão caixa aberta
  const fetchCurrentCashSession = React.useCallback(async () => {
    if (!cashRegisterSessionsCollectionRef || !selectedStore || !user) {
      setCurrentCashSession(null); setIsLoadingCashSession(false); return;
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
      } else setCurrentCashSession(null);
    } catch {
      setCurrentCashSession(null);
    } finally {
      setIsLoadingCashSession(false);
    }
  }, [cashRegisterSessionsCollectionRef, selectedStore, user]);

  // Init
  React.useEffect(() => {
    if (user && selectedStore) {
      fetchProducts();
      fetchCurrentCashSession();
      setCart([]); setDiscount(0); setAmountReceived(undefined);
      setSelectedPaymentMethod(paymentMethods[0]);
      setSaleNotes(""); setSearchTerm(""); setSearchResults([]);
    } else {
      setIsProductLoading(false); setAllProducts([]);
      setCurrentCashSession(null); setIsLoadingCashSession(false);
    }
  }, [user, selectedStore, fetchProducts, fetchCurrentCashSession]);

  // Busca produto
  React.useEffect(() => {
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      setSearchResults(allProducts.filter(p =>
        p.name.toLowerCase().includes(lower) || (p.barcode && p.barcode.includes(searchTerm))
      ));
    } else setSearchResults([]);
  }, [searchTerm, allProducts]);

  // Cart functions
  const addToCart = (product: Product) => {
    setCart((prevCart) => {
      const existing = prevCart.find((item) => item.productId === product.id);
      if (existing) {
        if (product.stock !== undefined && existing.quantity >= product.stock) {
          toast({ title: "Estoque Insuficiente", variant: "destructive"});
          return prevCart;
        }
        return prevCart.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + 1, itemTotal: (item.quantity + 1) * item.price }
            : item
        );
      }
      if (product.stock !== undefined && product.stock <= 0) {
        toast({ title: "Estoque Esgotado", variant: "destructive"});
        return prevCart;
      }
      return [
        ...prevCart,
        {
          productId: product.id,
          name: product.name,
          quantity: 1,
          price: product.price,
          itemTotal: product.price,
          category: product.category,
          barcode: product.barcode,
          imageUrl: product.imageUrl,
          // outros campos opcionais...
        }
      ];
    });
    setSearchTerm(""); setSearchResults([]);
  };

  const updateQuantity = (productId: string, newQuantity: number) => {
    setCart(prevCart => {
      if (newQuantity <= 0) return prevCart.filter(item => item.productId !== productId);
      return prevCart.map(item =>
        item.productId === productId
        ? { ...item, quantity: newQuantity, itemTotal: newQuantity * item.price }
        : item
      );
    });
  };

  const removeFromCart = (productId: string) => setCart((prevCart) => prevCart.filter((item) => item.productId !== productId));

  // Totais
  const subtotal = React.useMemo(() => cart.reduce((sum, item) => sum + item.itemTotal, 0), [cart]);
  const total = React.useMemo(() => Math.max(0, subtotal - discount), [subtotal, discount]);
  const change = React.useMemo(() => (selectedPaymentMethod === "Dinheiro" && (amountReceived || 0) > total) ? (amountReceived || 0) - total : 0, [amountReceived, total, selectedPaymentMethod]);

  // Finalizar venda + Emissão Cupom Fiscal
  const handleFinalizeSale = async () => {
    if (!currentCashSession || currentCashSession.status !== "Open") {
      toast({ title: "Caixa Fechado", variant: "destructive" }); return;
    }
    if (cart.length === 0) {
      toast({ title: "Carrinho vazio", variant: "destructive" }); return;
    }
    if (selectedPaymentMethod === "Dinheiro" && ((amountReceived || 0) < total)) {
      toast({ title: "Valor Recebido Insuficiente", variant: "destructive" }); return;
    }
    if (!user || !selectedStore) {
      toast({ title: "Erro de Autenticação/Loja", variant: "destructive" }); return;
    }
    setIsFinalizingSale(true);
    try {
      const saleDocRef = doc(collection(db, "sales"));
      const batch = writeBatch(db);
      const saleData: Partial<Sale> = {
        storeId: selectedStore.id,
        userId: user.uid,
        cashRegisterSessionId: currentCashSession.id,
        status: "Active",
        items: cart,
        subtotal, discount, total, paymentMethod: selectedPaymentMethod,
        createdAt: serverTimestamp(),
        saleNotes: saleNotes.trim() || "",
        customerName: "Consumidor Final",
      };
      saleData.paymentStatus = 'Pago';
      saleData.amountPaid = total;
      saleData.amountReceived = selectedPaymentMethod === "Dinheiro" ? amountReceived || 0 : total;
      saleData.change = change;
      batch.set(saleDocRef, saleData as Sale);
      for (const item of cart) {
        // Diminui estoque (usando productId!)
        if (allProducts) {
          const prod = allProducts.find(p => p.id === item.productId);
          if (prod && prod.stock !== undefined) {
            const productDocRef = doc(db, "products", item.productId);
            const newStock = Math.max(0, (prod.stock || 0) - item.quantity);
            batch.update(productDocRef, { stock: newStock });
          }
        }
      }
      await batch.commit();
      // Emitir NFC-e
      const settingsDocRef = doc(db, "companySettings", selectedStore.id);
      const settingsSnap = await getDoc(settingsDocRef);
      if (!settingsSnap.exists()) {
        toast({ title: "Venda Salva, mas... ", description: "Configuração Fiscal Incompleta. Não foi possível emitir o cupom fiscal.", variant: "destructive" });
      } else {
        const companySettings = settingsSnap.data() as CompanySettings;
        const nfceData: NFCeData = {
            ref: saleDocRef.id,
            dataEmissao: format(new Date(), 'yyyy-MM-dd'),
            emitente: {
                cnpj: companySettings.cnpj,
                razaoSocial: companySettings.razaoSocial,
                logradouro: companySettings.logradouro,
                numero: companySettings.numero,
                bairro: companySettings.bairro,
                cidade: companySettings.cidade,
                uf: companySettings.uf as any,
                cep: companySettings.cep,
                inscricaoEstadual: companySettings.inscricaoEstadual,
                regimeTributario: companySettings.regimeTributario,
            },
            itens: cart.map(item => ({
                id: item.productId,
                codigoProduto: item.productId,
                descricao: item.name,
                ncm: allProducts.find(p => p.id === item.productId)?.ncm || "00000000",
                cfop: allProducts.find(p => p.id === item.productId)?.cfop || "5102",
                unidadeComercial: allProducts.find(p => p.id === item.productId)?.unitOfMeasure || "UN",
                quantidadeComercial: item.quantity,
                valorUnitarioComercial: item.price,
                valorTotalBruto: item.itemTotal,
                cstIcms: allProducts.find(p => p.id === item.productId)?.cstCsosn || "102",
            })),
            cobranca: { formaPagamento: selectedPaymentMethod, valorPagamento: total },
            focusNfeToken: companySettings.focusNfeToken,
            idCSC: companySettings.idCSC,
            tokenCSC: companySettings.tokenCSC,
            storeId: selectedStore.id,
        };
        const result = await emitNFCe(nfceData);
        if(result.success) {
            toast({ title: `NFC-e Emitida!`, description: result.message, className: "bg-emerald-600 text-white" });
        } else {
            toast({ title: `Falha na Emissão da NFC-e`, description: result.message, variant: "destructive" });
        }
      }
      // Resetar PDV
      setCart([]); setDiscount(0); setAmountReceived(undefined);
      setSelectedPaymentMethod(paymentMethods[0]);
      setSaleNotes("");
      fetchProducts();
      router.push(`/comprovante/${saleDocRef.id}`);
    } catch (error) {
      toast({ title: "Erro ao finalizar venda", variant: "destructive"});
    } finally {
      setIsFinalizingSale(false);
    }
  };

  // Funções rápidas de input
  const handleCurrencyInputChange = (setter: React.Dispatch<React.SetStateAction<number | undefined>>, e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const cleanedValue = value.replace(/\D/g, '');
    if (cleanedValue === '') setter(undefined);
    else setter(parseFloat(cleanedValue) / 100);
  };
  const handleDiscountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleanedValue = e.target.value.replace(/\D/g, '');
    setDiscount(cleanedValue === '' ? 0 : Math.max(0, parseFloat(cleanedValue) / 100));
  };

  const globalLoading = isProductLoading || loadingStores || isLoadingCashSession;
  const isCashOpen: boolean = !!(currentCashSession && currentCashSession.status === 'Open');

  return (
    <div className="flex flex-col h-[calc(100vh-var(--header-height,60px)-1rem)] max-h-full">
      {/* PDV Header */}
      <header className="bg-card border-b p-3 shadow-sm mb-1 sticky top-0 z-20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Store className="h-5 w-5 text-primary" />
            <span className="font-medium text-sm">{selectedStore?.name}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm">{currentTime}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsCashRegisterModalOpen(true)}
              disabled={isLoadingCashSession}
            >
              {isCashOpen ? <LockKeyhole className="h-4 w-4 mr-1.5 text-green-500"/> : <KeyRound className="h-4 w-4 mr-1.5 text-red-500"/>}
              {isCashOpen ? `Caixa Aberto` : "Abrir Caixa"}
            </Button>
          </div>
        </div>
      </header>

      <div className="flex flex-col md:flex-row gap-2 flex-grow overflow-hidden p-1">
        {/* Main Content - Product Search & Cart */}
        <div className="flex-grow flex flex-col gap-2">
          <Card className="shadow-md">
            <CardContent className="p-3">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Buscar produto por nome ou código de barras"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 text-sm h-10 bg-input"
                  disabled={globalLoading || isFinalizingSale || !selectedStore}
                  autoFocus
                />
                {(isProductLoading || loadingStores) && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 animate-spin text-primary" />}
              </div>
              {searchResults.length > 0 && (
                <Card className="mt-1.5 absolute z-10 w-full max-w-md bg-popover shadow-lg max-h-52 overflow-y-auto border border-border">
                  <CardContent className="p-0">
                    {searchResults.map((product) => (
                      <div
                        key={product.id}
                        onClick={() => addToCart(product)}
                        className="flex items-center gap-2.5 p-2.5 hover:bg-accent cursor-pointer border-b last:border-b-0"
                      >
                        <Image src={product.imageUrl || "https://placehold.co/40x40.png"} alt={product.name} width={36} height={36} className="rounded-md object-cover" data-ai-hint="product item" />
                        <div>
                          <p className="font-medium text-sm">{product.name}</p>
                          <p className="text-xs text-muted-foreground">R$ {product.price.toFixed(2)} {product.stock !== undefined ? `(Est: ${product.stock})`: ''}</p>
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
              <CardTitle className="font-headline text-lg">Itens da Venda</CardTitle>
            </CardHeader>
            <CardContent className="p-0 flex-grow overflow-hidden">
              <ScrollArea className="h-full max-h-[calc(100vh-480px)] md:max-h-[calc(100vh-380px)]">
                {cart.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-muted-foreground p-6 text-center">
                    <Receipt className="h-12 w-12 mb-2" />
                    <span className="text-sm">Nenhum item no carrinho.</span>
                  </div>
                ) : (
                  <table className="min-w-full">
                    <thead>
                      <tr>
                        <th className="p-2 text-left">Produto</th>
                        <th className="p-2 text-center">Qtd.</th>
                        <th className="p-2 text-right">Unit.</th>
                        <th className="p-2 text-right">Total</th>
                        <th className="p-2 text-center">Rem.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cart.map((item) => (
                        <tr key={item.productId} className="border-b">
                          <td className="p-1.5 text-sm">{item.name}</td>
                          <td className="p-1">
                            <div className="flex items-center justify-center gap-0.5">
                              <Button size="icon" variant="ghost" onClick={() => updateQuantity(item.productId, item.quantity - 1)} className="h-6 w-6" disabled={isFinalizingSale}><MinusCircle size={14}/></Button>
                              <Input
                                  type="number"
                                  value={item.quantity}
                                  onChange={(e) => {
                                      const val = parseInt(e.target.value);
                                      if (!isNaN(val)) updateQuantity(item.productId, val);
                                  }}
                                  className="w-10 h-7 text-center bg-input px-0.5 text-sm"
                                  min="0"
                                  disabled={isFinalizingSale}
                              />
                              <Button size="icon" variant="ghost" onClick={() => updateQuantity(item.productId, item.quantity + 1)} className="h-6 w-6" disabled={isFinalizingSale}><PlusCircle size={14}/></Button>
                            </div>
                          </td>
                          <td className="text-right text-sm p-1.5">R$ {item.price.toFixed(2)}</td>
                          <td className="text-right font-semibold text-sm p-1.5">R$ {item.itemTotal.toFixed(2)}</td>
                          <td className="text-center p-1.5">
                            <Button variant="ghost" size="icon" onClick={() => removeFromCart(item.productId)} className="text-destructive hover:text-destructive/80 h-7 w-7" disabled={isFinalizingSale}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </ScrollArea>
            </CardContent>
             {cart.length > 0 && (
                <CardFooter className="p-3 border-t bg-muted/30">
                    <div className="flex justify-between items-center w-full">
                        <span className="text-sm text-muted-foreground">Itens: {cart.reduce((sum, item) => sum + item.quantity, 0)}</span>
                        <span className="text-lg font-bold text-primary">Subtotal: R$ {subtotal.toFixed(2)}</span>
                    </div>
                </CardFooter>
            )}
          </Card>
        </div>

        {/* Sidebar - Resumo e Pagamento */}
        <Card className="w-full md:w-[340px] shadow-lg flex flex-col print:hidden shrink-0">
          <CardHeader className="py-3 px-4 border-b">
            <CardTitle className="font-headline text-lg">Pagamento</CardTitle>
          </CardHeader>
          <CardContent className="flex-grow space-y-3 p-3 overflow-y-auto">
            <div className="space-y-1">
              <Label htmlFor="saleNotes" className="text-xs font-medium">Observações:</Label>
              <Textarea
                  id="saleNotes"
                  placeholder="Observações da venda (opcional)"
                  value={saleNotes}
                  onChange={(e) => setSaleNotes(e.target.value)}
                  className="bg-input text-sm min-h-[50px]"
                  disabled={isFinalizingSale || !selectedStore}
              />
            </div>
            <Separator />
            <div className="space-y-2 text-sm">
              <div className="flex justify-between items-center">
                <Label htmlFor="discount" className="shrink-0 text-xs">Desconto (R$):</Label>
                <Input
                  id="discount"
                  type="text"
                  value={formatCurrencyForInput(discount)}
                  onChange={handleDiscountChange}
                  className="h-9 text-right bg-input w-24 text-sm"
                  placeholder="0,00"
                  disabled={isFinalizingSale || !selectedStore}
                />
              </div>
              <div className="flex justify-between font-bold text-xl text-primary pt-1">
                <span>TOTAL:</span>
                <span>R$ {total.toFixed(2)}</span>
              </div>
            </div>
            <Separator />
            <div>
              <Label htmlFor="paymentMethod" className="text-xs font-medium">Forma de Pagamento:</Label>
              <select
                  id="paymentMethod"
                  value={selectedPaymentMethod}
                  onChange={(e) => setSelectedPaymentMethod(e.target.value as PaymentMethod)}
                  disabled={isFinalizingSale || !selectedStore}
                  className="mt-1 block w-full h-10 rounded bg-input border text-sm px-2"
              >
                {paymentMethods.map((method) => (
                  <option key={method} value={method}>{method}</option>
                ))}
              </select>
            </div>
            {selectedPaymentMethod === "Dinheiro" && (
              <div>
                <Label htmlFor="amountReceived" className="text-xs font-medium">Valor Recebido (R$):</Label>
                <Input
                  id="amountReceived"
                  type="text"
                  placeholder="0,00"
                  value={formatCurrencyForInput(amountReceived)}
                  onChange={(e) => handleCurrencyInputChange(setAmountReceived, e)}
                  className="mt-0.5 h-10 text-sm text-right border-primary bg-input"
                  disabled={isFinalizingSale || !selectedStore}
                />
                {amountReceived !== undefined && amountReceived >= total && total > 0 && (
                  <div className="p-2.5 bg-muted rounded-md text-center">
                    <p className="text-xs text-muted-foreground">Troco:</p>
                    <p className="text-xl font-bold text-primary">R$ {change.toFixed(2)}</p>
                  </div>
                )}
              </div>
            )}
            <Separator />
          </CardContent>
          <CardFooter className="mt-auto p-2 grid grid-cols-1 gap-2 border-t">
            <Button
                size="lg"
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
                onClick={handleFinalizeSale}
                disabled={
                    isFinalizingSale || 
                    cart.length === 0 || 
                    globalLoading || 
                    !selectedStore || 
                    !isCashOpen
                }
            >
                {isFinalizingSale ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : null}
                Emitir Cupom Fiscal
            </Button>
            {!isCashOpen && !isLoadingCashSession && (
                <div className="col-span-1 mt-1 p-2 bg-destructive/10 rounded-md text-xs text-destructive flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    <span>O caixa está fechado. Abra o caixa para registrar vendas.</span>
                </div>
            )}
          </CardFooter>
        </Card>
      </div>

      {/* Caixa Modal simplificado */}
      <div className={isCashRegisterModalOpen ? "fixed inset-0 bg-black/40 z-40 flex items-center justify-center" : "hidden"}>
        <Card className="w-full max-w-md shadow-lg relative">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {isCashOpen ? <LockKeyhole className="h-5 w-5" /> : <KeyRound className="h-5 w-5" />}
              {isCashOpen ? "Fechar Caixa" : "Abrir Caixa"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Senha do Operador</Label>
              <Input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="bg-input mt-1"
                placeholder="Sua senha"
              />
            </div>
            {!isCashOpen ? (
              <div>
                <Label>Valor Inicial (R$)</Label>
                <Input
                  type="text"
                  value={formatCurrencyForInput(openingBalanceInput)}
                  onChange={(e) => handleCurrencyInputChange(setOpeningBalanceInput, e)}
                  className="bg-input mt-1"
                  placeholder="0,00"
                />
              </div>
            ) : (
              <div>
                <Label>Valor Contado (R$)</Label>
                <Input
                  type="text"
                  value={formatCurrencyForInput(countedCashInput)}
                  onChange={(e) => handleCurrencyInputChange(setCountedCashInput, e)}
                  className="bg-input mt-1"
                  placeholder="0,00"
                />
              </div>
            )}
          </CardContent>
          <CardFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setIsCashRegisterModalOpen(false)}>Cancelar</Button>
            <Button
              className="bg-primary text-white"
              onClick={async () => {
                if (!user?.email || !passwordInput || !cashRegisterSessionsCollectionRef || !selectedStore) return;
                try {
                  await signInWithEmailAndPassword(auth, user.email, passwordInput);
                  if (!isCashOpen) {
                    // Abrir caixa
                    const openingBalance = openingBalanceInput || 0;
                    const newSession: Omit<CashRegisterSession, 'id'> = {
                      storeId: selectedStore.id,
                      userId: user.uid,
                      openingTime: serverTimestamp(),
                      openingBalance,
                      status: "Open",
                    };
                    const docRef = await addDoc(cashRegisterSessionsCollectionRef, newSession);
                    setCurrentCashSession({ ...newSession, id: docRef.id, openingTime: new Date() } as CashRegisterSession);
                    toast({ title: "Caixa Aberto!", className: "bg-emerald-600 text-white" });
                  } else if (currentCashSession) {
                    // Fechar caixa
                    await updateDoc(doc(db, "cashRegisterSessions", currentCashSession.id), {
                      status: "Closed",
                      closingTime: serverTimestamp(),
                      countedClosingBalance: countedCashInput || 0,
                    });
                    setCurrentCashSession(null);
                    toast({ title: "Caixa Fechado!", className: "bg-emerald-600 text-white" });
                  }
                  setIsCashRegisterModalOpen(false);
                  setPasswordInput("");
                  setOpeningBalanceInput(undefined);
                  setCountedCashInput(undefined);
                } catch {
                  toast({ title: "Senha inválida", variant: "destructive" });
                }
              }}
              disabled={!passwordInput || (!isCashOpen && openingBalanceInput === undefined) || (isCashOpen && countedCashInput === undefined)}
            >
              Confirmar
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
