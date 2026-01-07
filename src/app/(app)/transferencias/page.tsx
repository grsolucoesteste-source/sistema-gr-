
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Search, Store as StoreIcon, PlusCircle, Trash2, ArrowRight, CheckCircle, History, AlertTriangle, Package } from "lucide-react";
import type { Product, Store, StoreTransfer, StoreTransferItem } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, addDoc, writeBatch, doc, query, where, orderBy, serverTimestamp, increment, limit } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useStore as useAppStore } from "@/contexts/store-context";
import Image from "next/image";

const DEFAULT_PLACEHOLDER_IMAGE = "https://placehold.co/40x40.png";

interface ProductForTransfer extends Product {
  quantityToTransfer: number;
}

export default function TransferenciasPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { availableStores, loadingStores: loadingAppStores } = useAppStore();

  const [sourceStoreId, setSourceStoreId] = React.useState<string | undefined>(undefined);
  const [destinationStoreId, setDestinationStoreId] = React.useState<string | undefined>(undefined);
  
  const [sourceStoreProducts, setSourceStoreProducts] = React.useState<Product[]>([]);
  const [isLoadingSourceProducts, setIsLoadingSourceProducts] = React.useState(false);
  const [productSearchTerm, setProductSearchTerm] = React.useState("");
  
  const [productsToTransfer, setProductsToTransfer] = React.useState<ProductForTransfer[]>([]);
  const [notes, setNotes] = React.useState("");

  const [isExecutingTransfer, setIsExecutingTransfer] = React.useState(false);
  const [pastTransfers, setPastTransfers] = React.useState<StoreTransfer[]>([]);
  const [isLoadingPastTransfers, setIsLoadingPastTransfers] = React.useState(false);

  const productsCollectionRef = React.useMemo(() => collection(db, "products"), []);
  const transfersCollectionRef = React.useMemo(() => collection(db, "storeTransfers"), []);


  const fetchProductsForSourceStore = React.useCallback(async () => {
    if (!sourceStoreId) {
      setSourceStoreProducts([]);
      return;
    }
    setIsLoadingSourceProducts(true);
    try {
      const q = query(productsCollectionRef, where("storeId", "==", sourceStoreId), where("isActive", "==", true), orderBy("name"));
      const snapshot = await getDocs(q);
      setSourceStoreProducts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)));
    } catch (error) {
      console.error("Error fetching source store products:", error);
      toast({ title: "Erro ao buscar produtos da loja de origem", variant: "destructive" });
      setSourceStoreProducts([]);
    } finally {
      setIsLoadingSourceProducts(false);
    }
  }, [sourceStoreId, toast, productsCollectionRef]);

  React.useEffect(() => {
    fetchProductsForSourceStore();
  }, [fetchProductsForSourceStore]);
  
  const fetchPastTransfers = React.useCallback(async () => {
    if (!user) return;
    setIsLoadingPastTransfers(true);
    try {
      const q = query(transfersCollectionRef, where("userId", "==", user.uid), orderBy("transferDate", "desc"), limit(10));
      const snapshot = await getDocs(q);
      const fetchedTransfers: StoreTransfer[] = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          transferDate: (data.transferDate as any)?.toDate ? (data.transferDate as any).toDate() : new Date(data.transferDate),
        } as StoreTransfer;
      });
      setPastTransfers(fetchedTransfers);
    } catch (error) {
      console.error("Error fetching past transfers:", error);
      toast({ title: "Erro ao buscar histórico de transferências", variant: "destructive" });
    } finally {
      setIsLoadingPastTransfers(false);
    }
  }, [user, toast, transfersCollectionRef]);

  React.useEffect(() => {
    fetchPastTransfers();
  }, [fetchPastTransfers]);

  React.useEffect(() => {
    if (loadingAppStores) return;

    const sourceStoreStillExists = sourceStoreId ? availableStores.some(s => s.id === sourceStoreId) : false;
    if (sourceStoreId && !sourceStoreStillExists) {
      setSourceStoreId(undefined);
    }

    const destinationStoreStillExists = destinationStoreId ? availableStores.some(s => s.id === destinationStoreId) : false;
    if (destinationStoreId && !destinationStoreStillExists) {
      setDestinationStoreId(undefined);
    }
  }, [availableStores, loadingAppStores, sourceStoreId, destinationStoreId]);


  const handleAddProductToTransfer = (product: Product) => {
    const existing = productsToTransfer.find(p => p.id === product.id);
    if (existing) {
      toast({ title: "Produto já adicionado", description: "Altere a quantidade na lista de transferência.", variant: "default" });
      return;
    }
    if (product.stock === undefined || product.stock <= 0) {
      toast({ title: "Estoque Insuficiente", description: `Produto "${product.name}" sem estoque na loja de origem.`, variant: "destructive" });
      return;
    }
    setProductsToTransfer(prev => [...prev, { ...product, quantityToTransfer: 1 }]);
    setProductSearchTerm("");
  };

  const handleQuantityChange = (productId: string, quantity: number) => {
    setProductsToTransfer(prev => prev.map(p => {
      if (p.id === productId) {
        const sourceProduct = sourceStoreProducts.find(sp => sp.id === productId);
        const maxStock = sourceProduct?.stock ?? 0;
        const newQuantity = Math.max(0, Math.min(quantity, maxStock));
        if (quantity > maxStock && maxStock > 0) {
           toast({ title: "Quantidade Excede Estoque", description: `Máximo de ${maxStock} para ${p.name}.`, variant: "destructive" });
        } else if (quantity > maxStock && maxStock === 0) {
           toast({ title: "Estoque Esgotado", description: `Produto ${p.name} sem estoque.`, variant: "destructive" });
        }
        return { ...p, quantityToTransfer: newQuantity };
      }
      return p;
    }).filter(p => p.quantityToTransfer > 0));
  };

  const handleRemoveProductFromTransfer = (productId: string) => {
    setProductsToTransfer(prev => prev.filter(p => p.id !== productId));
  };

  const filteredSourceProducts = React.useMemo(() => {
    if (!productSearchTerm) return [];
    return sourceStoreProducts.filter(p =>
      p.name.toLowerCase().includes(productSearchTerm.toLowerCase()) ||
      (p.barcode && p.barcode.includes(productSearchTerm)) ||
      (p.internalCode && p.internalCode.toLowerCase().includes(productSearchTerm.toLowerCase()))
    ).slice(0, 5);
  }, [productSearchTerm, sourceStoreProducts]);

  const handleExecuteTransfer = async () => {
    if (!sourceStoreId || !destinationStoreId || sourceStoreId === destinationStoreId) {
      toast({ title: "Seleção Inválida", description: "Selecione lojas de origem e destino válidas e diferentes.", variant: "destructive" });
      return;
    }
    if (productsToTransfer.length === 0) {
      toast({ title: "Nenhum Produto", description: "Adicione produtos para transferir.", variant: "destructive" });
      return;
    }
    if (!user) {
        toast({ title: "Usuário não autenticado.", variant: "destructive" }); return;
    }

    setIsExecutingTransfer(true);
    const batch = writeBatch(db);

    try {
        for (const item of productsToTransfer) {
            if (item.quantityToTransfer <= 0) continue;
            if (item.stock === undefined || item.quantityToTransfer > item.stock) {
                throw new Error(`Estoque insuficiente para "${item.name}" na loja de origem.`);
            }

            const sourceProductRef = doc(db, "products", item.id);
            batch.update(sourceProductRef, { stock: increment(-item.quantityToTransfer) });

            let destProductQuery;
            if (item.barcode) {
                destProductQuery = query(productsCollectionRef, where("storeId", "==", destinationStoreId), where("barcode", "==", item.barcode), limit(1));
            } else if (item.internalCode) {
                 destProductQuery = query(productsCollectionRef, where("storeId", "==", destinationStoreId), where("internalCode", "==", item.internalCode), limit(1));
            } else {
                 destProductQuery = query(productsCollectionRef, where("storeId", "==", destinationStoreId), where("name", "==", item.name), limit(1));
            }
            
            const destProductSnapshot = await getDocs(destProductQuery);

            if (!destProductSnapshot.empty) {
                const destProductDoc = destProductSnapshot.docs[0];
                batch.update(destProductDoc.ref, { stock: increment(item.quantityToTransfer) });
            } else {
                const { id, storeId: srcStoreId, stock, ...sourceProductData } = item;
                const newProductInDestData: Omit<Product, 'id'> & { storeId: string; stock: number } = {
                    ...sourceProductData,
                    storeId: destinationStoreId,
                    stock: item.quantityToTransfer,
                    name: item.name || "Produto Transferido",
                    price: item.price || 0,
                    costPrice: item.costPrice || 0,
                    category: item.category || "Sem Categoria",
                    barcode: item.barcode || "",
                    isActive: item.isActive !== undefined ? item.isActive : true,
                    imageUrl: item.imageUrl || DEFAULT_PLACEHOLDER_IMAGE,
                };
                const newProductRef = doc(collection(db, "products"));
                batch.set(newProductRef, newProductInDestData);
            }
        }

        const sourceStore = availableStores.find(s => s.id === sourceStoreId);
        const destinationStore = availableStores.find(s => s.id === destinationStoreId);

        const transferRecord: Omit<StoreTransfer, 'id'> = {
            userId: user.uid,
            sourceStoreId,
            sourceStoreName: sourceStore?.name || "Origem Desconhecida",
            destinationStoreId,
            destinationStoreName: destinationStore?.name || "Destino Desconhecido",
            items: productsToTransfer.map(p => ({
                productId: p.id,
                productName: p.name,
                barcode: p.barcode,
                internalCode: p.internalCode,
                quantityTransferred: p.quantityToTransfer,
                costPrice: p.costPrice,
                price: p.price,
            })),
            transferDate: serverTimestamp(),
            notes,
            status: 'Completed',
        };
        const newTransferRef = doc(collection(db, "storeTransfers"));
        batch.set(newTransferRef, transferRecord);

        await batch.commit();
        toast({ title: "Transferência Concluída!", description: "Estoque atualizado e transferência registrada.", className: "bg-emerald-600 text-white" });
        setProductsToTransfer([]);
        setNotes("");
        setSourceStoreId(undefined); 
        setDestinationStoreId(undefined); 
        fetchProductsForSourceStore(); 
        fetchPastTransfers();
    } catch (error) {
        console.error("Error executing transfer:", error);
        let message = "Não foi possível concluir a transferência.";
        if (error instanceof Error) message = error.message;
        toast({ title: "Erro na Transferência", description: message, variant: "destructive" });
    } finally {
        setIsExecutingTransfer(false);
    }
  };


  const isLoadingPage = loadingAppStores;

  if (isLoadingPage && !user) {
    return <div className="flex justify-center items-center h-screen"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>;
  }


  return (
    <div className="container mx-auto py-8 space-y-6">
      <PageHeader
        title="Transferência entre Lojas"
        description="Mova produtos e gerencie o estoque entre suas lojas."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 shadow-xl">
          <CardHeader>
            <CardTitle className="font-headline">Nova Transferência</CardTitle>
            <CardDescription>Selecione as lojas e os produtos para transferir.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <div>
                <Label htmlFor="sourceStore">Loja de Origem</Label>
                <Select value={sourceStoreId} onValueChange={setSourceStoreId} disabled={isExecutingTransfer || loadingAppStores}>
                  <SelectTrigger id="sourceStore" className="mt-1 bg-input">
                    <SelectValue placeholder={loadingAppStores ? "Carregando..." : "Selecione a origem"} />
                  </SelectTrigger>
                  <SelectContent className="bg-popover">
                     {loadingAppStores && availableStores.length === 0 && <SelectItem value="loading-src" disabled>Carregando lojas...</SelectItem>}
                     {!loadingAppStores && availableStores.length === 0 && <SelectItem value="no-stores-src" disabled>Nenhuma loja disponível</SelectItem>}
                    {availableStores.map(store => (
                      <SelectItem key={store.id} value={store.id} disabled={store.id === destinationStoreId}>
                        {store.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-center md:mt-6">
                <ArrowRight className="h-6 w-6 text-primary" />
              </div>
              <div>
                <Label htmlFor="destinationStore">Loja de Destino</Label>
                <Select value={destinationStoreId} onValueChange={setDestinationStoreId} disabled={isExecutingTransfer || loadingAppStores}>
                  <SelectTrigger id="destinationStore" className="mt-1 bg-input">
                     <SelectValue placeholder={loadingAppStores ? "Carregando..." : "Selecione o destino"} />
                  </SelectTrigger>
                  <SelectContent className="bg-popover">
                    {loadingAppStores && availableStores.length === 0 && <SelectItem value="loading-dest" disabled>Carregando lojas...</SelectItem>}
                    {!loadingAppStores && availableStores.length === 0 && <SelectItem value="no-stores-dest" disabled>Nenhuma loja disponível</SelectItem>}
                    {availableStores.map(store => (
                      <SelectItem key={store.id} value={store.id} disabled={store.id === sourceStoreId}>
                        {store.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {sourceStoreId && (
              <div className="space-y-2 pt-4">
                <Label htmlFor="productSearch">Adicionar Produto da Origem</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="productSearch"
                    placeholder="Buscar produto por nome, código..."
                    value={productSearchTerm}
                    onChange={(e) => setProductSearchTerm(e.target.value)}
                    className="pl-10 bg-input"
                    disabled={isLoadingSourceProducts || isExecutingTransfer}
                  />
                   {isLoadingSourceProducts && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-primary" />}
                </div>
                {filteredSourceProducts.length > 0 && (
                  <Card className="mt-1 max-h-48 overflow-y-auto border-border shadow-sm">
                    <CardContent className="p-0">
                      {filteredSourceProducts.map(product => (
                        <div key={product.id} onClick={() => handleAddProductToTransfer(product)} className="flex items-center gap-2 p-2 hover:bg-accent cursor-pointer border-b last:border-b-0">
                          <Image src={product.imageUrl || DEFAULT_PLACEHOLDER_IMAGE} alt={product.name} width={32} height={32} className="rounded-sm object-cover" data-ai-hint="product item" />
                          <div className="text-sm">
                            <p className="font-medium">{product.name}</p>
                            <p className="text-xs text-muted-foreground">Estoque Origem: {product.stock ?? 0}</p>
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
            
            <div className="pt-2 space-y-1">
              <Label>Observações</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notas sobre a transferência (opcional)" className="bg-input" disabled={isExecutingTransfer}/>
            </div>

          </CardContent>
          <CardFooter>
             <Button onClick={handleExecuteTransfer} disabled={isExecutingTransfer || productsToTransfer.length === 0 || !sourceStoreId || !destinationStoreId || sourceStoreId === destinationStoreId} className="w-full bg-primary hover:bg-primary/90 text-primary-foreground">
              {isExecutingTransfer ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />}
              Confirmar e Executar Transferência
            </Button>
          </CardFooter>
        </Card>
        
        <Card className="lg:col-span-1 shadow-xl">
          <CardHeader>
            <CardTitle>Produtos a Transferir</CardTitle>
             <CardDescription>({productsToTransfer.length} {productsToTransfer.length === 1 ? 'item' : 'itens'})</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[300px] ">
              {productsToTransfer.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-muted-foreground p-4 text-center">
                    <Package className="h-10 w-10 mb-2 text-primary/50" />
                    <p>Nenhum produto adicionado para transferência.</p>
                    <p className="text-xs">Busque e selecione produtos da loja de origem.</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Produto</TableHead>
                      <TableHead className="w-[100px]">Qtd.</TableHead>
                      <TableHead className="w-[50px]">Ação</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {productsToTransfer.map(item => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium text-sm truncate max-w-[150px]" title={item.name}>{item.name}</TableCell>
                        <TableCell>
                          <Input 
                            type="number" 
                            value={item.quantityToTransfer} 
                            onChange={(e) => handleQuantityChange(item.id, parseInt(e.target.value))} 
                            className="w-20 h-8 bg-input"
                            min="1"
                            max={item.stock}
                            disabled={isExecutingTransfer}
                          />
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => handleRemoveProductFromTransfer(item.id)} className="text-destructive" disabled={isExecutingTransfer}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-xl">
        <CardHeader>
            <div className="flex items-center gap-2">
                <History className="h-6 w-6 text-primary"/>
                <CardTitle>Histórico de Transferências Recentes</CardTitle>
            </div>
          <CardDescription>Últimas 10 transferências realizadas.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
            {isLoadingPastTransfers ? (
                <div className="flex justify-center items-center py-10"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
            ) : pastTransfers.length === 0 ? (
                 <div className="text-center text-muted-foreground py-10 px-6">Nenhuma transferência registrada ainda.</div>
            ) : (
                <Table>
                    <TableHeader>
                        <TableRow>
                        <TableHead>Data</TableHead>
                        <TableHead>Origem</TableHead>
                        <TableHead>Destino</TableHead>
                        <TableHead className="text-center">Itens</TableHead>
                        <TableHead>Observações</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {pastTransfers.map(transfer => (
                        <TableRow key={transfer.id}>
                            <TableCell>{new Date(transfer.transferDate).toLocaleDateString()}</TableCell>
                            <TableCell>{transfer.sourceStoreName}</TableCell>
                            <TableCell>{transfer.destinationStoreName}</TableCell>
                            <TableCell className="text-center">{transfer.items.reduce((sum, item) => sum + item.quantityTransferred, 0)}</TableCell>
                            <TableCell className="truncate max-w-xs" title={transfer.notes}>{transfer.notes || "-"}</TableCell>
                        </TableRow>
                        ))}
                    </TableBody>
                </Table>
            )}
        </CardContent>
      </Card>
    </div>
  );
}
    
