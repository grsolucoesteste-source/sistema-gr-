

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
import { useForm, Controller } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { PlusCircle, Edit, Trash2, Loader2, ArrowUp, ArrowDown, ChevronsUpDown, Store, X } from "lucide-react";
import type { Product, Category, ProductUnitOfMeasure, ProductOriginType, CategoryWithChildren } from "@/lib/types";
import { PRODUCT_UNITS_OF_MEASURE, PRODUCT_ORIGINS } from "@/lib/types";
import { PageHeader } from "@/components/shared/page-header";
import Image from 'next/image';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { db, storage } from "@/lib/firebase";
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, where, orderBy } from "firebase/firestore";
import { ref as storageRef, uploadBytesResumable, getDownloadURL, deleteObject } from "firebase/storage";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useRouter } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { UploadImagem } from "@/components/shared/upload-imagem";

type ProductFormData = Omit<Product, 'id' | 'storeId'>;

const DEFAULT_PLACEHOLDER_IMAGE = "https://placehold.co/100x100.png";
const DEFAULT_CATEGORY_NAME = "Sem Categoria";
const ADD_NEW_CATEGORY_KEY = "ADD_NEW_CATEGORY_KEY_PRODUCT_PAGE";
const MAX_GALLERY_IMAGES = 10;

const formatCurrencyForInput = (value: number | undefined): string => {
  if (value === undefined || value === null || isNaN(value)) {
    return '';
  }
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(value);
};

export default function ProdutosPage() {
  const router = useRouter();
  const [allProducts, setAllProducts] = React.useState<Product[]>([]);
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<Product | null>(null);
  
  const [galleryImages, setGalleryImages] = React.useState<string[]>([]);
  const [isUploadingGallery, setIsUploadingGallery] = React.useState(false);

  const defaultFormData: ProductFormData = {
    name: "", price: 0, costPrice: 0, category: DEFAULT_CATEGORY_NAME, barcode: "", imageUrl: DEFAULT_PLACEHOLDER_IMAGE,
    stock: 0, isActive: true, visibleOnline: false, profitMargin: 0, minimumStock: 0, unitOfMeasure: "UN",
    internalCode: "", brand: "", additionalImageUrls: [], image360Url: "", detailedDescription: "", warrantyMonths: 0,
    ncm: "", cest: "", cfop: "", cstCsosn: "", productOrigin: PRODUCT_ORIGINS[0], storageLocation: "",
  };

  const { control, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<ProductFormData>({ defaultValues: defaultFormData });

  const [isLoadingProducts, setIsLoadingProducts] = React.useState(true);
  const [isLoadingCategories, setIsLoadingCategories] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  
  const [searchTerm, setSearchTerm] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("");
  const [filteredProducts, setFilteredProducts] = React.useState<Product[]>([]);
  const [stockSortOrder, setStockSortOrder] = React.useState<'asc' | 'desc' | null>(null);
  const [priceSortOrder, setPriceSortOrder] = React.useState<'asc' | 'desc' | null>(null);

  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();
  
  const productsCollectionRef = React.useMemo(() => (user && selectedStore) ? collection(db, "products") : null, [user, selectedStore]);
  const categoriesCollectionRef = React.useMemo(() => (user && selectedStore) ? collection(db, "categories") : null, [user, selectedStore]);

  const fetchProducts = React.useCallback(async () => {
    if (!productsCollectionRef || !selectedStore) { setIsLoadingProducts(false); setAllProducts([]); return; }
    setIsLoadingProducts(true);
    try {
      const q = query(productsCollectionRef, where("storeId", "==", selectedStore.id), orderBy("name"));
      const data = await getDocs(q);
      const fetchedProducts: Product[] = data.docs.map((doc) => ({ ...(doc.data() as Omit<Product, 'id'>), id: doc.id }));
      setAllProducts(fetchedProducts);
    } catch (error) { console.error("Error fetching products:", error); toast({ title: "Erro ao buscar produtos", variant: "destructive" }); }
    finally { setIsLoadingProducts(false); }
  }, [productsCollectionRef, selectedStore, toast]);

  const fetchCategories = React.useCallback(async () => {
    if (!categoriesCollectionRef || !selectedStore) { setIsLoadingCategories(false); setCategories([]); return; }
    setIsLoadingCategories(true);
    try {
      const q = query(categoriesCollectionRef, where("storeId", "==", selectedStore.id), orderBy("name"));
      const data = await getDocs(q);
      const fetchedCategories: Category[] = data.docs.map((doc) => ({ ...(doc.data() as Omit<Category, 'id'>), id: doc.id }));
      setCategories(fetchedCategories);
    } catch (error) { console.error("Error fetching categories:", error); toast({ title: "Erro ao buscar categorias", variant: "destructive" }); }
    finally { setIsLoadingCategories(false); }
  }, [categoriesCollectionRef, selectedStore, toast]);

  React.useEffect(() => {
    if (user && selectedStore) { fetchProducts(); fetchCategories(); }
    else { setIsLoadingProducts(false); setIsLoadingCategories(false); setAllProducts([]); setCategories([]); }
  }, [user, selectedStore, fetchProducts, fetchCategories]);

  React.useEffect(() => {
    let tempProducts = [...allProducts];
    if (searchTerm) { tempProducts = tempProducts.filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase()) || (p.barcode && p.barcode.toLowerCase().includes(searchTerm.toLowerCase())) || (p.internalCode && p.internalCode.toLowerCase().includes(searchTerm.toLowerCase()))); }
    if (categoryFilter) { tempProducts = tempProducts.filter(p => p.category === categoryFilter); }
    if (stockSortOrder) { tempProducts.sort((a, b) => { const stockA = a.stock ?? 0; const stockB = b.stock ?? 0; return stockSortOrder === 'asc' ? stockA - stockB : stockB - stockA; }); } 
    else if (priceSortOrder) { tempProducts.sort((a, b) => { const priceA = a.price ?? 0; const priceB = b.price ?? 0; return priceSortOrder === 'asc' ? priceA - priceB : priceB - priceA; }); }
    setFilteredProducts(tempProducts);
  }, [allProducts, searchTerm, categoryFilter, stockSortOrder, priceSortOrder]);

  const watchedPrice = watch('price');
  const watchedCostPrice = watch('costPrice');

  React.useEffect(() => {
    const cost = watchedCostPrice; const price = watchedPrice;
    if (typeof cost === 'number' && typeof price === 'number' && cost > 0) {
      const margin = ((price - cost) / cost) * 100;
      if (isFinite(margin)) { const roundedMargin = parseFloat(margin.toFixed(2)); setValue('profitMargin', roundedMargin); }
    }
  }, [watchedCostPrice, watchedPrice, setValue]);

  const handleGalleryUpload = async (files: FileList) => {
    if (!selectedStore) return;
    const filesToUpload = Array.from(files).slice(0, MAX_GALLERY_IMAGES - galleryImages.length);

    if (filesToUpload.length === 0) {
        toast({ title: "Limite de imagens atingido." });
        return;
    }

    setIsUploadingGallery(true);
    const uploadPromises = filesToUpload.map(file => {
        return new Promise<string>((resolve, reject) => {
            const uniqueFileName = `${Date.now()}_${file.name}`;
            const fileRef = storageRef(storage, `product_images/${selectedStore?.id}/gallery/${uniqueFileName}`);
            const uploadTask = uploadBytesResumable(fileRef, file);

            uploadTask.on('state_changed',
                null,
                reject,
                async () => {
                    const url = await getDownloadURL(uploadTask.snapshot.ref);
                    resolve(url);
                }
            );
        });
    });

    try {
        const urls = await Promise.all(uploadPromises);
        const newGalleryImages = [...galleryImages, ...urls];
        setGalleryImages(newGalleryImages);
        setValue("additionalImageUrls", newGalleryImages);
        toast({ title: "Imagens enviadas!", className: "bg-emerald-600 text-white" });
    } catch (error) {
        toast({ title: "Erro no envio da galeria", variant: "destructive" });
    } finally {
        setIsUploadingGallery(false);
    }
  };

  const removeGalleryImage = async (urlToRemove: string) => {
      setGalleryImages(prev => prev.filter(url => url !== urlToRemove));
      setValue("additionalImageUrls", galleryImages.filter(url => url !== urlToRemove));
      if (urlToRemove.includes('firebasestorage.googleapis.com')) {
          try { await deleteObject(storageRef(storage, urlToRemove)); } 
          catch (e) { console.warn("Failed to delete gallery image:", e); }
      }
  };
  
  const onSubmit = async (data: ProductFormData) => {
    if (!productsCollectionRef || !selectedStore || !user) { toast({ title: "Erro", description: "Loja ou usuário não selecionado.", variant: "destructive" }); return; }
    setIsSubmitting(true);
    try {
      const productDataSubmit: Product & { storeId: string } = {
        ...defaultFormData, ...data, id: editingProduct?.id || '', storeId: selectedStore.id,
        additionalImageUrls: galleryImages,
      };
      
      let productId: string;
      if (editingProduct) {
        productId = editingProduct.id;
        if(editingProduct.imageUrl && editingProduct.imageUrl !== data.imageUrl && editingProduct.imageUrl.includes('firebasestorage')) {
          try { await deleteObject(storageRef(storage, editingProduct.imageUrl)); } catch (e) { console.warn("Old image deletion failed:", e); }
        }
        const productDoc = doc(db, "products", editingProduct.id);
        const { id, storeId, ...updateData } = productDataSubmit;
        await updateDoc(productDoc, updateData);
        toast({ title: "Produto atualizado!", description: "Os dados do produto foram salvos." });
      } else {
        const { id, ...createData } = productDataSubmit;
        const newDocRef = await addDoc(productsCollectionRef, createData);
        productId = newDocRef.id;
        toast({ title: "Produto adicionado!", description: "Novo produto registrado com sucesso." });
      }
      
      try {
        const apiPayload = {
          id_firebase: user.uid,
          descricao: productDataSubmit.detailedDescription || productDataSubmit.name,
          fotos: productDataSubmit.additionalImageUrls || [],
          cor: "Não especificado", 
          preco: productDataSubmit.price,
          data: new Date().toISOString().slice(0, 19).replace('T', ' '),
        };

        const targetUrl = 'https://grsolucoesdistribuidor.com.br/api/intermediador.php';
        const proxyUrl = `/api/proxy?url=${encodeURIComponent(targetUrl)}`;

        const response = await fetch(proxyUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(apiPayload),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`API Externa: ${errorText || response.statusText || 'Erro desconhecido'}`);
        }
        
        const responseData = await response.json();
        toast({ title: "Sincronizado!", description: `Produto enviado para a API externa. Status: ${responseData.status}` });

      } catch (apiError) {
          console.error("Error calling external API:", apiError);
          toast({ title: "Erro de Sincronização", description: `O produto foi salvo, mas falhou ao enviar para a API externa. Detalhes: ${apiError instanceof Error ? apiError.message : 'Erro desconhecido.'}`, variant: "destructive", duration: 8000 });
      }

      fetchProducts();
      closeModal();
    } catch (error) {
      console.error("Error submitting product:", error);
      toast({ title: "Erro ao salvar", description: `Ocorreu um erro: ${error instanceof Error ? error.message : "Erro desconhecido"}`, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openModal = (product?: Product) => {
    if (!isLoadingCategories && categories.length === 0 && selectedStore && user) { fetchCategories(); }
    if (product) {
      setEditingProduct(product); reset({ ...defaultFormData, ...product });
      setGalleryImages(product.additionalImageUrls || []);
    } else {
      setEditingProduct(null); reset({ ...defaultFormData, category: categories.length > 0 ? categories[0].name : DEFAULT_CATEGORY_NAME });
      setGalleryImages([]);
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false); setEditingProduct(null); reset(defaultFormData); setGalleryImages([]);
  };

  const handleDelete = async (productId: string, imageUrl?: string) => {
    if (!selectedStore) return;
    setIsSubmitting(true);
    try {
      const productDoc = doc(db, "products", productId); await deleteDoc(productDoc);
      if (imageUrl && imageUrl !== DEFAULT_PLACEHOLDER_IMAGE && imageUrl.includes('firebasestorage.googleapis.com')) { 
        try { await deleteObject(storageRef(storage, imageUrl)); } 
        catch (e) { console.warn("Image deletion failed (it may have been already deleted or not exist):", e); } 
      }
      toast({ title: "Produto excluído!", description: "O produto foi removido com sucesso." });
      fetchProducts();
    } catch (error) {
      console.error("Error deleting product:", error); toast({ title: "Erro ao excluir", description: "Não foi possível remover o produto.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleSort = (column: 'stock' | 'price') => {
    if (column === 'stock') { setPriceSortOrder(null); setStockSortOrder(prev => prev === 'asc' ? 'desc' : prev === 'desc' ? null : 'asc'); } 
    else { setStockSortOrder(null); setPriceSortOrder(prev => prev === 'asc' ? 'desc' : prev === 'desc' ? null : 'asc'); }
  };

  const groupedCategories = React.useMemo(() => {
    const parents = categories.filter((c) => !c.parentId);
    const childrenMap = new Map<string, Category[]>();
    categories.forEach((c) => {
      if (c.parentId) {
        if (!childrenMap.has(c.parentId)) { childrenMap.set(c.parentId, []); }
        childrenMap.get(c.parentId)!.push(c);
      }
    });
    return parents.map((p) => ({ ...p, children: childrenMap.get(p.id) || [] }));
  }, [categories]);

  const isLoadingPage = isLoadingProducts || isLoadingCategories || loadingStores;

  if (isLoadingPage && !selectedStore) { return ( <div className="container mx-auto py-8 flex justify-center items-center h-[calc(100vh-200px)]"><Loader2 className="h-12 w-12 animate-spin text-primary" /><p className="ml-2">Aguardando seleção da loja...</p></div> ); }

  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Produtos"
        description={selectedStore ? `Gerencie produtos da loja: ${selectedStore.name}` : "Gerencie seus produtos e estoque."}
        actionButton={<Button onClick={() => openModal()} className="bg-primary hover:bg-primary/90 text-primary-foreground" disabled={isLoadingPage || isSubmitting || !selectedStore}><PlusCircle className="mr-2 h-4 w-4" /> Novo Produto</Button>}
      />

      <Card className="mb-6 shadow-md">
        <CardHeader><CardTitle className="text-lg font-medium">Filtros e Busca</CardTitle></CardHeader>
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-grow w-full md:w-auto"><Label htmlFor="searchProduct" className="mb-1 block text-sm font-medium">Buscar Produto</Label><Input id="searchProduct" placeholder="Nome, cód. barras, cód. interno..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="bg-input h-10" disabled={isLoadingPage || isSubmitting || !selectedStore} /></div>
          <div className="w-full md:w-auto md:min-w-[200px]"><Label htmlFor="categoryFilter" className="mb-1 block text-sm font-medium">Categoria</Label><Select value={categoryFilter || "all"} onValueChange={(value) => setCategoryFilter(value === "all" ? "" : value)} disabled={isLoadingCategories || categories.length === 0 || isSubmitting || !selectedStore}><SelectTrigger id="categoryFilter" className="bg-input h-10"><SelectValue placeholder="Todas" /></SelectTrigger><SelectContent className="bg-popover"><SelectItem value="all">Todas</SelectItem>{isLoadingCategories && categories.length === 0 ? <SelectItem value="loading" disabled>Carregando...</SelectItem> : categories.map((cat) => <SelectItem key={cat.id} value={cat.name}>{cat.name}</SelectItem>)}</SelectContent></Select></div>
        </CardContent>
      </Card>

      {!selectedStore ? (<div className="text-center text-muted-foreground py-12"><Store className="h-16 w-16 mx-auto mb-4 text-primary" /><p className="text-xl">Nenhuma loja selecionada.</p><p>Por favor, selecione uma loja para visualizar os produtos.</p><Button onClick={() => router.push('/selecionar-loja')} className="mt-6">Selecionar Loja</Button></div>) : 
      isLoadingPage ? (<div className="flex justify-center items-center py-10"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>) : 
      (<Card className="shadow-xl"><CardContent className="p-0"><Table><TableHeader><TableRow><TableHead className="w-[80px]">Imagem</TableHead><TableHead>Nome</TableHead><TableHead><Button variant="ghost" onClick={() => toggleSort('price')} className="px-1 hover:bg-muted" disabled={isSubmitting}>{priceSortOrder === 'asc' ? <ArrowUp className="mr-1 h-4 w-4" /> : priceSortOrder === 'desc' ? <ArrowDown className="mr-1 h-4 w-4" /> : <ChevronsUpDown className="mr-1 h-4 w-4 opacity-50" />}Preço Venda</Button></TableHead><TableHead>Categoria</TableHead><TableHead>Cód. Barras</TableHead><TableHead><Button variant="ghost" onClick={() => toggleSort('stock')} className="px-1 hover:bg-muted" disabled={isSubmitting}>{stockSortOrder === 'asc' ? <ArrowUp className="mr-1 h-4 w-4" /> : stockSortOrder === 'desc' ? <ArrowDown className="mr-1 h-4 w-4" /> : <ChevronsUpDown className="mr-1 h-4 w-4 opacity-50" />}Estoque</Button></TableHead><TableHead>Status</TableHead><TableHead className="text-right">Ações</TableHead></TableRow></TableHeader>
      <TableBody>{allProducts.length === 0 ? (<TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-12">Nenhum produto cadastrado para esta loja.</TableCell></TableRow>) : 
      filteredProducts.length === 0 ? (<TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-12">Nenhum produto encontrado com os filtros.</TableCell></TableRow>) : 
      (filteredProducts.map((product) => (<TableRow key={product.id}><TableCell><Image src={product.imageUrl || DEFAULT_PLACEHOLDER_IMAGE} alt={product.name} width={40} height={40} className="rounded-md object-cover" data-ai-hint="product item" /></TableCell><TableCell className="font-medium">{product.name}</TableCell><TableCell>R$ {(product.price || 0).toFixed(2)}</TableCell><TableCell>{product.category}</TableCell><TableCell>{product.barcode}</TableCell><TableCell>{product.stock === undefined ? 'N/A' : product.stock}</TableCell><TableCell>{product.isActive ? "Ativo" : "Inativo"}</TableCell><TableCell className="text-right space-x-2"><Button variant="outline" size="icon" onClick={() => openModal(product)} disabled={isSubmitting}><Edit className="h-4 w-4" /></Button><Button variant="destructive" size="icon" onClick={() => handleDelete(product.id, product.imageUrl)} disabled={isSubmitting}><Trash2 className="h-4 w-4" /></Button></TableCell></TableRow>)))}
      </TableBody></Table></CardContent></Card>)}

      <Dialog open={isModalOpen} onOpenChange={(isOpen) => { if (!isOpen) closeModal(); else setIsModalOpen(isOpen);}}>
        <DialogContent className="sm:max-w-4xl bg-card flex flex-col max-h-[90vh]">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle className="font-headline">{editingProduct ? "Editar Produto" : "Novo Produto"}</DialogTitle>
            <DialogDescription>{editingProduct ? "Atualize os detalhes do produto." : "Adicione um novo produto ao seu catálogo."}</DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handleSubmit(onSubmit)} className="flex-grow min-h-0 flex flex-col">
            <Tabs defaultValue="dadosBasicos" className="w-full flex-1 flex flex-col overflow-hidden">
                <TabsList className="grid w-full grid-cols-1 sm:grid-cols-2 md:grid-cols-4 flex-shrink-0">
                  <TabsTrigger value="dadosBasicos">Dados Básicos</TabsTrigger>
                  <TabsTrigger value="precoEstoque">Preço e Estoque</TabsTrigger>
                  <TabsTrigger value="detalhes">Detalhes e Mídia</TabsTrigger>
                  <TabsTrigger value="fiscal">Fiscal</TabsTrigger>
                </TabsList>
                
                <div className="flex-1 overflow-y-auto mt-4">
                  <ScrollArea className="h-full pr-3">
                    <div className="space-y-6 p-1">
                      <TabsContent value="dadosBasicos" className="space-y-6 m-0">
                          <UploadImagem
                            setValue={setValue}
                            fieldName="imageUrl"
                            currentImageUrl={watch("imageUrl")}
                            folderPath={`product_images/${selectedStore?.id}`}
                          />
                          <div className="space-y-1.5"><Label htmlFor="name">Nome do Produto*</Label><Controller name="name" control={control} render={({ field }) => <Input {...field} className="bg-input" disabled={isSubmitting} />} /></div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1.5"><Label htmlFor="internalCode">Código Interno</Label><Controller name="internalCode" control={control} render={({ field }) => <Input {...field} className="bg-input" disabled={isSubmitting} />} /></div>
                            <div className="space-y-1.5"><Label htmlFor="barcode">Código de Barras (EAN)</Label><Controller name="barcode" control={control} render={({ field }) => <Input {...field} className="bg-input" disabled={isSubmitting} />} /></div>
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor="category">Categoria*</Label>
                            <Controller name="category" control={control}
                              render={({ field }) => (
                                <Select onValueChange={(value) => { if(value === ADD_NEW_CATEGORY_KEY) { router.push('/categorias'); return; } field.onChange(value); setValue("category", value); }} value={field.value} disabled={isSubmitting || isLoadingCategories}>
                                <SelectTrigger className="bg-input"><SelectValue placeholder={isLoadingCategories ? "Carregando..." : "Selecione"} /></SelectTrigger>
                                <SelectContent className="bg-popover"><SelectItem value={ADD_NEW_CATEGORY_KEY}><span className="flex items-center text-primary"><PlusCircle className="mr-2 h-4 w-4" />Nova Categoria</span></SelectItem><Separator className="my-1"/><SelectItem value={DEFAULT_CATEGORY_NAME}>{DEFAULT_CATEGORY_NAME}</SelectItem>
                                {groupedCategories.map(parent => (<SelectGroup key={parent.id}><SelectItem value={parent.name} className="font-semibold">{parent.name}</SelectItem>{parent.children.map(child => (<SelectItem key={child.id} value={child.name} className="pl-8">{child.name}</SelectItem>))}</SelectGroup>))}
                                </SelectContent></Select>)} />
                          </div>
                          <div className="space-y-1.5"><Label htmlFor="brand">Marca</Label><Controller name="brand" control={control} render={({ field }) => <Input {...field} className="bg-input" disabled={isSubmitting} />} /></div>
                      </TabsContent>
                      <TabsContent value="precoEstoque" className="space-y-6 m-0">
                        <h4 className="font-semibold text-muted-foreground border-b pb-1">Preços e Custos</h4>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="space-y-1.5">
                            <Label htmlFor="costPrice">Preço de Custo (R$)</Label>
                            <Controller
                                name="costPrice"
                                control={control}
                                render={({ field }) => (
                                    <Input
                                        type="text"
                                        value={formatCurrencyForInput(field.value)}
                                        onChange={(e) => {
                                            const value = e.target.value.replace(/\D/g, '');
                                            const numberValue = value === '' ? 0 : parseFloat(value) / 100;
                                            setValue('costPrice', numberValue);
                                            field.onChange(numberValue);
                                        }}
                                        className="bg-input"
                                        placeholder="0,00"
                                        disabled={isSubmitting}
                                    />
                                )}
                            />
                          </div>
                           <div className="space-y-1.5">
                                <Label htmlFor="price">Preço de Venda (R$)*</Label>
                                <Controller
                                    name="price"
                                    control={control}
                                    render={({ field }) => (
                                        <Input
                                            type="text"
                                            value={formatCurrencyForInput(field.value)}
                                            onChange={(e) => {
                                                const value = e.target.value.replace(/\D/g, '');
                                                const numberValue = value === '' ? 0 : parseFloat(value) / 100;
                                                setValue('price', numberValue);
                                                field.onChange(numberValue);
                                            }}
                                            className="bg-input"
                                            placeholder="0,00"
                                            disabled={isSubmitting}
                                        />
                                    )}
                                />
                            </div>
                          <div className="space-y-1.5"><Label htmlFor="profitMargin">Margem de Lucro (%)</Label><Controller name="profitMargin" control={control} render={({ field }) => <Input type="number" {...field} onChange={e => field.onChange(parseFloat(e.target.value))} className="bg-input" disabled={isSubmitting} />} /></div>
                        </div>
                        <h4 className="font-semibold text-muted-foreground border-b pb-1">Estoque e Armazenamento</h4>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="space-y-1.5"><Label htmlFor="stock">Quantidade em Estoque</Label><Controller name="stock" control={control} render={({ field }) => <Input type="number" {...field} onChange={e => field.onChange(parseInt(e.target.value, 10))} className="bg-input" disabled={isSubmitting} />} /></div>
                          <div className="space-y-1.5"><Label htmlFor="minimumStock">Estoque Mínimo</Label><Controller name="minimumStock" control={control} render={({ field }) => <Input type="number" {...field} onChange={e => field.onChange(parseInt(e.target.value, 10))} className="bg-input" disabled={isSubmitting} />} /></div>
                          <div className="space-y-1.5"><Label htmlFor="storageLocation">Local de Armazenamento</Label><Controller name="storageLocation" control={control} render={({ field }) => <Input {...field} className="bg-input" disabled={isSubmitting} />} /></div>
                        </div>
                      </TabsContent>
                      <TabsContent value="detalhes" className="space-y-6 m-0">
                        <div className="space-y-1.5">
                          <Label htmlFor="detailedDescription">Descrição Detalhada (Aceita Markdown)</Label>
                          <Controller name="detailedDescription" control={control} render={({ field }) => <Textarea {...field} className="bg-input min-h-[150px] font-mono" disabled={isSubmitting} placeholder="Use Markdown para formatar: **negrito**, *itálico*, ![img](url)..." />} />
                          <p className="text-xs text-muted-foreground">Você pode usar formatação <a href="https://www.markdownguide.org/basic-syntax/" target="_blank" rel="noopener noreferrer" className="text-primary underline">Markdown</a> para adicionar imagens, listas e muito mais.</p>
                        </div>
                        
                        <div className="space-y-4">
                            <Label>Galeria de Imagens para o Site (máx. 10)</Label>
                            <Input
                                id="gallery-upload"
                                type="file"
                                multiple
                                accept="image/*"
                                onChange={(e) => e.target.files && handleGalleryUpload(e.target.files)}
                                disabled={isUploadingGallery || galleryImages.length >= MAX_GALLERY_IMAGES}
                                className="bg-input file:text-primary file:font-semibold"
                            />
                            {isUploadingGallery && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                            <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-2">
                                {galleryImages.map((url, index) => (
                                    <div key={index} className="relative group aspect-square">
                                        <Image src={url} alt={`Imagem da galeria ${index + 1}`} fill className="object-cover rounded-md border" />
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="destructive"
                                            className="absolute -top-2 -right-2 h-6 w-6 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                                            onClick={() => removeGalleryImage(url)}
                                        >
                                            <X className="h-4 w-4" />
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        </div>
                        
                        <div className="space-y-1.5"><Label htmlFor="warrantyMonths">Garantia (meses)</Label><Controller name="warrantyMonths" control={control} render={({ field }) => <Input type="number" {...field} onChange={e => field.onChange(parseInt(e.target.value, 10))} className="bg-input" disabled={isSubmitting} />} /></div>
                        <div className="flex items-center space-x-2 pt-2"><Controller name="isActive" control={control} render={({ field }) => <Switch id="isActive" checked={field.value} onCheckedChange={field.onChange} disabled={isSubmitting} />} /><Label htmlFor="isActive" className="cursor-pointer">Produto Ativo (disponível para venda)</Label></div>
                        <div className="flex items-center space-x-2"><Controller name="visibleOnline" control={control} render={({ field }) => <Switch id="visibleOnline" checked={field.value} onCheckedChange={field.onChange} disabled={isSubmitting} />} /><Label htmlFor="visibleOnline" className="cursor-pointer">Visível na Loja Online</Label></div>
                      </TabsContent>
                      <TabsContent value="fiscal" className="space-y-6 m-0">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          <div className="space-y-1.5"><Label htmlFor="ncm">NCM</Label><Controller name="ncm" control={control} render={({ field }) => <Input {...field} className="bg-input" disabled={isSubmitting} />} /></div>
                          <div className="space-y-1.5"><Label htmlFor="cest">CEST</Label><Controller name="cest" control={control} render={({ field }) => <Input {...field} className="bg-input" disabled={isSubmitting} />} /></div>
                          <div className="space-y-1.5"><Label htmlFor="cfop">CFOP Padrão</Label><Controller name="cfop" control={control} render={({ field }) => <Input {...field} className="bg-input" disabled={isSubmitting} />} /></div>
                          <div className="space-y-1.5"><Label htmlFor="cstCsosn">CST/CSOSN</Label><Controller name="cstCsosn" control={control} render={({ field }) => <Input {...field} className="bg-input" disabled={isSubmitting} />} /></div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1.5"><Label htmlFor="unitOfMeasure">Unidade de Medida</Label><Controller name="unitOfMeasure" control={control} render={({ field }) => (<Select onValueChange={field.onChange} value={field.value} disabled={isSubmitting}><SelectTrigger className="bg-input"><SelectValue /></SelectTrigger><SelectContent className="bg-popover">{PRODUCT_UNITS_OF_MEASURE.map(unit => <SelectItem key={unit} value={unit}>{unit}</SelectItem>)}</SelectContent></Select>)} /></div>
                          <div className="space-y-1.5"><Label htmlFor="productOrigin">Origem do Produto</Label><Controller name="productOrigin" control={control} render={({ field }) => (<Select onValueChange={field.onChange} value={field.value} disabled={isSubmitting}><SelectTrigger className="bg-input"><SelectValue /></SelectTrigger><SelectContent className="bg-popover max-w-[400px]">{PRODUCT_ORIGINS.map(origin => <SelectItem key={origin} value={origin} className="text-xs whitespace-normal">{origin}</SelectItem>)}</SelectContent></Select>)} /></div>
                        </div>
                      </TabsContent>
                    </div>
                  </ScrollArea>
                </div>
            </Tabs>
            <DialogFooter className="mt-auto flex-shrink-0 border-t pt-4">
                <DialogClose asChild><Button variant="outline" onClick={closeModal} disabled={isSubmitting}>Cancelar</Button></DialogClose>
                <Button type="submit" className="bg-primary hover:bg-primary/90 text-primary-foreground" disabled={isSubmitting}>{isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}{editingProduct ? "Salvar Alterações" : "Adicionar Produto"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
