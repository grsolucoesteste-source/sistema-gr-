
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
import { PlusCircle, Trash2, Search, MinusCircle, Loader2, User, Store, UsersRound, FileSignature, ArrowLeft, Truck, Package, ChevronsUpDown, Check, AlertTriangle } from "lucide-react";
import type { Product, Customer, Employee, NFeData, NFeItem, NFeFinalidade, NFeTransporte, CompanySettings, FiscalNote } from "@/lib/types";
import { NFE_FINALIDADES, NFE_MODALIDADES_FRETE } from "@/lib/types";
import { CFOP_OPTIONS } from "@/lib/constants";
import Image from "next/image";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, query, where, orderBy, addDoc, serverTimestamp, getDoc } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { format } from "date-fns";
import { emitNFe } from "@/ai/flows/emit-nfe-flow";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Command, CommandInput, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
import { cn } from "@/lib/utils";

const DEFAULT_CUSTOMER_ID = "consumidor_final";
const DEFAULT_PLACEHOLDER_IMAGE = "https://placehold.co/40x40.png";
const ADD_NEW_CUSTOMER_KEY = "ADD_NEW_CUSTOMER_KEY_NFE_PAGE";

type NFeOperationType = "0" | "1"; // 0-Saída, 1-Entrada
type CFOPOptionValue = typeof CFOP_OPTIONS[number]['value'];


export default function NovaNotaFiscalPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();

  // State for form data
  const [searchTerm, setSearchTerm] = React.useState("");
  const [cart, setCart] = React.useState<NFeItem[]>([]);
  const [allProducts, setAllProducts] = React.useState<Product[]>([]);
  const [searchResults, setSearchResults] = React.useState<Product[]>([]);
  
  const [allCustomers, setAllCustomers] = React.useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = React.useState<string>(DEFAULT_CUSTOMER_ID);
  
  const [companySettings, setCompanySettings] = React.useState<CompanySettings | null>(null);

  const [naturezaOperacao, setNaturezaOperacao] = React.useState<CFOPOptionValue>("5102");
  const [finalidade, setFinalidade] = React.useState<NFeFinalidade>(NFE_FINALIDADES[0]);
  const [tipoOperacao, setTipoOperacao] = React.useState<NFeOperationType>("0"); // Default to Saída
  const [transporte, setTransporte] = React.useState<Partial<NFeTransporte>>({ modalidadeFrete: '9' });
  const [observacoes, setObservacoes] = React.useState("");

  // Loading states
  const [isProductLoading, setIsProductLoading] = React.useState(true);
  const [isCustomerLoading, setIsCustomerLoading] = React.useState(true);
  const [isLoadingSettings, setIsLoadingSettings] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [comboboxOpen, setComboboxOpen] = React.useState(false);

  const productsCollectionRef = React.useMemo(() => (selectedStore ? collection(db, "products") : null), [selectedStore]);
  const customersCollectionRef = React.useMemo(() => (selectedStore ? collection(db, "customers") : null), [selectedStore]);
  const settingsDocRef = React.useMemo(() => (selectedStore ? doc(db, "companySettings", selectedStore.id) : null), [selectedStore]);

  const fetchDependencies = React.useCallback(async () => {
    if (!selectedStore) return;
    setIsProductLoading(true);
    setIsCustomerLoading(true);
    setIsLoadingSettings(true);
    try {
      const productsPromise = getDocs(query(productsCollectionRef!, where("storeId", "==", selectedStore.id), orderBy("name")));
      const customersPromise = getDocs(query(customersCollectionRef!, where("storeId", "==", selectedStore.id), where("status", "==", "Ativo"), orderBy("name")));
      const settingsPromise = getDoc(settingsDocRef!);

      const [productsSnap, customersSnap, settingsSnap] = await Promise.all([productsPromise, customersPromise, settingsPromise]);
      
      setAllProducts(productsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)));
      setAllCustomers(customersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Customer)));
      
      if (settingsSnap.exists()) {
        setCompanySettings(settingsSnap.data() as CompanySettings);
      } else {
        toast({ title: "Configurações não encontradas", description: "É necessário configurar os dados da empresa antes de emitir uma nota.", variant: "destructive" });
      }

    } catch (e) {
      console.error("Error fetching dependencies:", e);
      toast({ title: "Erro ao carregar dados", description: "Não foi possível carregar produtos, clientes ou configurações.", variant: "destructive" });
    } finally {
      setIsProductLoading(false);
      setIsCustomerLoading(false);
      setIsLoadingSettings(false);
    }
  }, [selectedStore, productsCollectionRef, customersCollectionRef, settingsDocRef, toast]);

  React.useEffect(() => {
    if (user && selectedStore) {
      fetchDependencies();
    }
  }, [user, selectedStore, fetchDependencies]);

  React.useEffect(() => {
    if (searchTerm) {
      setSearchResults(allProducts.filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase()) || (p.barcode && p.barcode.includes(searchTerm))).slice(0, 5));
    } else {
      setSearchResults([]);
    }
  }, [searchTerm, allProducts]);

  const addToCart = (product: Product) => {
    setCart(prevCart => {
      const existingItem = prevCart.find(item => item.id === product.id);
      if (existingItem) {
        return prevCart.map(item =>
          item.id === product.id
            ? { ...item, quantidadeComercial: item.quantidadeComercial + 1, valorTotalBruto: (item.quantidadeComercial + 1) * item.valorUnitarioComercial }
            : item
        );
      } else {
        const newItem: NFeItem = {
          id: product.id,
          codigoProduto: product.internalCode || product.id,
          descricao: product.name,
          ncm: product.ncm || "00000000",
          cfop: product.cfop || naturezaOperacao,
          unidadeComercial: product.unitOfMeasure || "UN",
          quantidadeComercial: 1,
          valorUnitarioComercial: product.price,
          valorTotalBruto: product.price,
          cstIcms: product.cstCsosn || "102", // Default to 102 for Simples Nacional
          aliqIcms: 0,
          valorIpi: 0,
        };
        return [...prevCart, newItem];
      }
    });
    setSearchTerm("");
    setSearchResults([]);
  };

  const addManualProduct = () => {
    const manualId = `manual_${Date.now()}`;
    const newItem: NFeItem = {
      id: manualId,
      codigoProduto: manualId,
      descricao: "",
      ncm: "00000000",
      cfop: tipoOperacao === '0' ? "5102" : "1102",
      unidadeComercial: "UN",
      quantidadeComercial: 1,
      valorUnitarioComercial: 0,
      valorTotalBruto: 0,
      cstIcms: "102",
      aliqIcms: 0,
      valorIpi: 0,
    };
    setCart(prev => [...prev, newItem]);
  }

  const updateCartItem = (productId: string, field: keyof NFeItem, value: any) => {
    setCart(prev => prev.map(item => {
        if (item.id === productId) {
            const updatedItem = { ...item, [field]: value };
            if (field === 'quantidadeComercial' || field === 'valorUnitarioComercial') {
                updatedItem.valorTotalBruto = updatedItem.quantidadeComercial * updatedItem.valorUnitarioComercial;
            }
            return updatedItem;
        }
        return item;
    }));
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.id !== productId));
  };
  
  const subtotal = React.useMemo(() => cart.reduce((sum, item) => sum + item.valorTotalBruto, 0), [cart]);
  
  const handleNaturezaOperacaoChange = (value: CFOPOptionValue) => {
    setNaturezaOperacao(value);
    if (cart.length > 0) {
      const newCfop = value;
      setCart(prevCart => prevCart.map(item => ({ ...item, cfop: newCfop })));
    }
  };

  const buildNFeData = (): NFeData | null => {
    if (!companySettings || !selectedStore) {
        toast({ title: "Configurações Ausentes", description: "Configure os dados da empresa antes de emitir.", variant: "destructive" });
        return null;
    }

    const customer = allCustomers.find(c => c.id === selectedCustomerId);
    const naturezaOperacaoLabel = CFOP_OPTIONS.find(opt => opt.value === naturezaOperacao)?.label || naturezaOperacao;
    
    return {
      ref: `manual_${new Date().getTime()}`,
      naturezaOperacao: naturezaOperacaoLabel,
      finalidadeEmissao: finalidade,
      dataEmissao: format(new Date(), 'yyyy-MM-dd'),
      emitente: {
        razaoSocial: companySettings.razaoSocial,
        cnpj: companySettings.cnpj,
        logradouro: companySettings.logradouro,
        numero: companySettings.numero,
        bairro: companySettings.bairro,
        cidade: companySettings.cidade,
        uf: companySettings.uf as any,
        cep: companySettings.cep,
        inscricaoEstadual: companySettings.inscricaoEstadual,
        regimeTributario: companySettings.regimeTributario,
      },
      destinatario: {
        nomeRazaoSocial: customer?.name || "Consumidor Final",
        cpfCnpj: customer?.cnpj ?? customer?.cpf ?? "",
        logradouro: customer?.address?.street,
        numero: customer?.address?.number,
        bairro: customer?.address?.neighborhood,
        nomeMunicipio: customer?.address?.city,
        uf: customer?.address?.state as any,
        cep: customer?.address?.zipCode,
        email: customer?.email,
        telefone: customer?.phone,
      },
      itens: cart,
      cobranca: { formaPagamento: 'Outros', valorPagamento: subtotal },
      transporte: transporte,
      informacoesAdicionais: { infCpl: observacoes },
      focusNfeToken: companySettings.focusNfeToken,
      storeId: selectedStore.id,
    };
  }

  const handleSaveDraft = async () => {
    setIsSubmitting(true);
    const nfeData = buildNFeData();
    if (!nfeData) {
        setIsSubmitting(false);
        return;
    }
    
    try {
      const fiscalNotePayload: Partial<FiscalNote> = {
          storeId: selectedStore!.id,
          customerName: nfeData.destinatario.nomeRazaoSocial,
          total: subtotal,
          status: 'Rascunho',
          nfeType: 'NFe',
          issueDate: serverTimestamp(),
          requestPayload: JSON.stringify(nfeData),
      };

      await addDoc(collection(db, "fiscalNotes"), fiscalNotePayload);
      toast({ title: "Rascunho Salvo!", description: "Você pode continuar a emissão mais tarde.", className: "bg-emerald-600 text-white" });
      router.push("/notas-fiscais");
    } catch (e) {
      console.error("Error saving draft:", e);
      toast({ title: "Erro ao Salvar Rascunho", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  }


  const handleEmitNote = async () => {
    if (cart.length === 0) {
      toast({ title: "Nota Vazia", description: "Adicione pelo menos um item para emitir a nota.", variant: "destructive" });
      return;
    }
    
    const nfeData = buildNFeData();
    if (!nfeData) {
        return;
    }
    if (!nfeData.focusNfeToken) {
       toast({ title: "Token da API Ausente", description: "Configure o token da API Focus NFe nas configurações fiscais.", variant: "destructive" });
       return;
    }
    
    setIsSubmitting(true);
    try {
      const result = await emitNFe(nfeData);
      if (result.success) {
        toast({ title: "Nota Fiscal Enviada!", description: result.message, className: "bg-emerald-600 text-white" });
        router.push("/notas-fiscais");
      } else {
        toast({ title: "Falha na Emissão", description: result.message, variant: "destructive", duration: 8000 });
      }
    } catch (e) {
      console.error("Error emitting NFe:", e);
      toast({ title: "Erro Inesperado", description: "Ocorreu um erro ao tentar emitir a nota.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const handleCustomerSelectChange = (value: string) => {
    if (value === ADD_NEW_CUSTOMER_KEY) {
        router.push('/clientes/novo');
    } else {
        setSelectedCustomerId(value);
    }
  };
  
  const globalLoading = isProductLoading || isCustomerLoading || loadingStores || isLoadingSettings;

  if (globalLoading) {
    return <div className="flex h-screen items-center justify-center"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>;
  }
  
  if (!selectedStore) {
    return <div className="text-center p-8">Selecione uma loja para continuar.</div>;
  }
  
  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Nova Nota Fiscal Manual"
        description="Preencha todos os dados para emitir uma nova nota fiscal."
        actionButton={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => router.back()}>
              <ArrowLeft className="mr-2 h-4 w-4" /> Voltar
            </Button>
            <Button variant="secondary" onClick={handleSaveDraft} disabled={isSubmitting || cart.length === 0 || globalLoading}>
                {isSubmitting ? <Loader2 className="mr-2 h-5 w-5 animate-spin"/> : null}
                Salvar Rascunho
            </Button>
            <Button size="lg" className="w-full bg-primary hover:bg-primary/90 text-primary-foreground text-lg" onClick={handleEmitNote} disabled={isSubmitting || cart.length === 0 || globalLoading}>
                {isSubmitting ? <Loader2 className="mr-2 h-5 w-5 animate-spin"/> : <FileSignature className="mr-2 h-5 w-5" />}
                Salvar e Emitir
            </Button>
          </div>
        }
      />
      
      <Tabs defaultValue="produtos" className="w-full">
        <TabsList className="grid w-full grid-cols-4 mb-4">
          <TabsTrigger value="produtos">Produtos</TabsTrigger>
          <TabsTrigger value="geral">Dados Gerais</TabsTrigger>
          <TabsTrigger value="transporte">Transporte</TabsTrigger>
          <TabsTrigger value="outros">Outros</TabsTrigger>
        </TabsList>
        
        <TabsContent value="produtos">
          <Card className="shadow-md">
            <CardHeader><CardTitle>Itens da Nota</CardTitle></CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-grow">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                  <Input type="text" placeholder="Buscar produto no catálogo..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10 h-10 bg-input" disabled={isSubmitting}/>
                  {searchResults.length > 0 && <Card className="mt-1 absolute z-10 w-full bg-popover shadow-lg max-h-60 overflow-y-auto border"><CardContent className="p-0">{searchResults.map(p => (<div key={p.id} onClick={() => addToCart(p)} className="flex items-center gap-3 p-2 hover:bg-accent cursor-pointer border-b"><Image src={p.imageUrl || DEFAULT_PLACEHOLDER_IMAGE} alt={p.name} width={36} height={36} className="rounded object-cover" data-ai-hint="product item"/><div><p className="text-sm font-medium">{p.name}</p><p className="text-xs text-muted-foreground">R$ {p.price.toFixed(2)}</p></div></div>))}</CardContent></Card>}
                </div>
                <Button onClick={addManualProduct} variant="outline" className="h-10 shrink-0">
                  <PlusCircle className="mr-2 h-4 w-4"/> Adicionar Item Manualmente
                </Button>
              </div>
            </CardContent>
          </Card>
          <Card className="flex-grow mt-4">
            <CardContent className="p-0">
              <ScrollArea>
                {cart.length === 0 ? <div className="text-center p-12 text-muted-foreground"><Package className="h-10 w-10 mx-auto mb-2" />Nenhum item adicionado.</div> :
                <div className="overflow-x-auto">
                <Table className="min-w-[1200px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[30%]">Descrição</TableHead>
                      <TableHead className="w-[120px]">Qtd.</TableHead>
                      <TableHead className="w-[120px]">V. Unit.</TableHead>
                      <TableHead className="w-[100px]">CFOP</TableHead>
                      <TableHead className="w-[120px]">NCM</TableHead>
                      <TableHead className="w-[120px]">CST ICMS</TableHead>
                      <TableHead className="w-[100px]">Alíq. ICMS</TableHead>
                      <TableHead className="w-[120px]">Valor IPI</TableHead>
                      <TableHead className="w-[120px]">Total</TableHead>
                      <TableHead className="w-[60px]">Ação</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {cart.map(item => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium text-sm">
                           <Input value={item.descricao} onChange={e => updateCartItem(item.id, 'descricao', e.target.value)} className="h-8 bg-input" disabled={isSubmitting} placeholder="Descrição do produto"/>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => updateCartItem(item.id, 'quantidadeComercial', Math.max(1, item.quantidadeComercial - 1))} disabled={isSubmitting}>
                              <MinusCircle size={16}/>
                            </Button>
                            <Input type="number" value={item.quantidadeComercial} onChange={e => updateCartItem(item.id, 'quantidadeComercial', Number(e.target.value))} className="w-16 h-8 bg-input text-center" disabled={isSubmitting} />
                            <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => updateCartItem(item.id, 'quantidadeComercial', item.quantidadeComercial + 1)} disabled={isSubmitting}>
                               <PlusCircle size={16}/>
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell><Input type="number" step="0.01" value={item.valorUnitarioComercial} onChange={e => updateCartItem(item.id, 'valorUnitarioComercial', Number(e.target.value))} className="w-24 h-8 bg-input" disabled={isSubmitting} /></TableCell>
                        <TableCell><Input value={item.cfop} onChange={e => updateCartItem(item.id, 'cfop', e.target.value)} className="w-20 h-8 bg-input" disabled={isSubmitting} /></TableCell>
                        <TableCell><Input value={item.ncm} onChange={e => updateCartItem(item.id, 'ncm', e.target.value)} className="w-24 h-8 bg-input" disabled={isSubmitting} /></TableCell>
                        <TableCell><Input value={item.cstIcms || ""} onChange={e => updateCartItem(item.id, 'cstIcms', e.target.value)} className="w-24 h-8 bg-input" disabled={isSubmitting} /></TableCell>
                        <TableCell><Input type="number" step="0.01" value={item.aliqIcms || 0} onChange={e => updateCartItem(item.id, 'aliqIcms', Number(e.target.value))} className="w-20 h-8 bg-input" disabled={isSubmitting} /></TableCell>
                        <TableCell><Input type="number" step="0.01" value={item.valorIpi || 0} onChange={e => updateCartItem(item.id, 'valorIpi', Number(e.target.value))} className="w-24 h-8 bg-input" disabled={isSubmitting} /></TableCell>
                        <TableCell className="font-semibold">R$ {item.valorTotalBruto.toFixed(2)}</TableCell>
                        <TableCell><Button variant="ghost" size="icon" onClick={() => removeFromCart(item.id)} className="text-destructive" disabled={isSubmitting}><Trash2 className="h-4 w-4" /></Button></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                </div>
                }
              </ScrollArea>
            </CardContent>
            {cart.length > 0 && <CardFooter className="p-4 border-t bg-muted/40 text-right"><p className="w-full text-xl font-bold text-primary">Total: R$ {subtotal.toFixed(2)}</p></CardFooter>}
          </Card>
        </TabsContent>
        
        <TabsContent value="geral">
          <Card>
            <CardHeader><CardTitle>Dados Gerais da NF-e</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="space-y-1">
                      <Label htmlFor="naturezaOperacao">Natureza da Operação (CFOP Padrão)*</Label>
                       <Popover open={comboboxOpen} onOpenChange={setComboboxOpen}>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              role="combobox"
                              aria-expanded={comboboxOpen}
                              className="w-full justify-between bg-input h-10 font-normal"
                              disabled={isSubmitting}
                            >
                              <span className="truncate">
                                {CFOP_OPTIONS.find(option => option.value === naturezaOperacao)?.label || "Selecione o CFOP..."}
                              </span>
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                            <Command>
                              <CommandInput placeholder="Buscar CFOP..." />
                              <CommandEmpty>Nenhum CFOP encontrado.</CommandEmpty>
                              <CommandGroup>
                                <ScrollArea className="h-72">
                                  {CFOP_OPTIONS.map((option) => (
                                    <CommandItem
                                      key={option.value}
                                      value={option.value}
                                      onSelect={(currentValue) => {
                                        handleNaturezaOperacaoChange(currentValue as CFOPOptionValue);
                                        setComboboxOpen(false);
                                      }}
                                    >
                                      <Check
                                        className={cn(
                                          "mr-2 h-4 w-4",
                                          naturezaOperacao === option.value ? "opacity-100" : "opacity-0"
                                        )}
                                      />
                                      {option.label}
                                    </CommandItem>
                                  ))}
                                </ScrollArea>
                              </CommandGroup>
                            </Command>
                          </PopoverContent>
                        </Popover>
                  </div>
                  <div className="space-y-1">
                      <Label htmlFor="finalidade">Finalidade da Emissão*</Label>
                      <Select value={finalidade} onValueChange={(v: NFeFinalidade) => setFinalidade(v)} disabled={isSubmitting}>
                          <SelectTrigger id="finalidade" className="bg-input h-10"><SelectValue/></SelectTrigger>
                          <SelectContent className="bg-popover">{NFE_FINALIDADES.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
                      </Select>
                  </div>
                   <div className="space-y-1">
                      <Label htmlFor="tipoOperacao">Tipo de Operação*</Label>
                      <Select value={tipoOperacao} onValueChange={(v: NFeOperationType) => setTipoOperacao(v)} disabled={isSubmitting}>
                          <SelectTrigger id="tipoOperacao" className="bg-input h-10"><SelectValue/></SelectTrigger>
                          <SelectContent className="bg-popover">
                            <SelectItem value="0">Saída</SelectItem>
                            <SelectItem value="1">Entrada</SelectItem>
                          </SelectContent>
                      </Select>
                  </div>
              </div>
              <Separator />
               <div className="space-y-1">
                  <Label htmlFor="customer">Cliente*</Label>
                  <Select value={selectedCustomerId} onValueChange={handleCustomerSelectChange} disabled={isSubmitting || isCustomerLoading}>
                      <SelectTrigger id="customer" className="h-10 bg-input"><div className="flex items-center gap-2"><User className="h-4 w-4" /><SelectValue placeholder="Selecionar..." /></div></SelectTrigger>
                      <SelectContent className="bg-popover">
                          <SelectItem value={ADD_NEW_CUSTOMER_KEY}><span className="flex items-center text-primary"><PlusCircle className="mr-2 h-4 w-4" /> Cadastrar Novo Cliente...</span></SelectItem>
                          <SelectItem value={DEFAULT_CUSTOMER_ID}>Consumidor Final</SelectItem>
                          {isCustomerLoading && <SelectItem value="loading" disabled>Carregando...</SelectItem>}
                          {allCustomers.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                      </SelectContent>
                  </Select>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transporte">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Truck className="h-5 w-5"/> Transporte</CardTitle></CardHeader>
            <CardContent className="space-y-4">
                <div className="space-y-1">
                    <Label htmlFor="modalidadeFrete">Modalidade do Frete</Label>
                    <Select value={transporte.modalidadeFrete} onValueChange={(v) => setTransporte(p => ({ ...p, modalidadeFrete: v as any }))} disabled={isSubmitting}>
                        <SelectTrigger id="modalidadeFrete" className="bg-input h-10"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-popover">{NFE_MODALIDADES_FRETE.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
                    </Select>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="space-y-1"><Label htmlFor="transp-pesoBruto">Peso Bruto (kg)</Label><Input id="transp-pesoBruto" type="number" className="bg-input"/></div>
                    <div className="space-y-1"><Label htmlFor="transp-pesoLiquido">Peso Líquido (kg)</Label><Input id="transp-pesoLiquido" type="number" className="bg-input"/></div>
                    <div className="space-y-1"><Label htmlFor="transp-volumes">Volumes</Label><Input id="transp-volumes" type="number" className="bg-input"/></div>
                    <div className="space-y-1"><Label htmlFor="transp-especie">Espécie</Label><Input id="transp-especie" className="bg-input"/></div>
                </div>
                <Separator/>
                <h4 className="font-semibold text-muted-foreground">Dados da Transportadora</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1"><Label htmlFor="transp-nome">Nome/Razão Social</Label><Input id="transp-nome" className="bg-input"/></div>
                    <div className="space-y-1"><Label htmlFor="transp-cnpj">CNPJ/CPF</Label><Input id="transp-cnpj" className="bg-input"/></div>
                    <div className="space-y-1"><Label htmlFor="transp-ie">Inscrição Estadual</Label><Input id="transp-ie" className="bg-input"/></div>
                    <div className="space-y-1"><Label htmlFor="transp-endereco">Endereço Completo</Label><Input id="transp-endereco" className="bg-input"/></div>
                </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="outros">
          <Card>
            <CardHeader><CardTitle>Informações Adicionais</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-1">
                  <Label htmlFor="observacoes">Informações Complementares (Impresso na Nota)</Label>
                  <Textarea id="observacoes" value={observacoes} onChange={(e) => setObservacoes(e.target.value)} className="bg-input" disabled={isSubmitting} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

