"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { PlusCircle, Trash2, Search, MinusCircle, Loader2, ArrowLeft, Package } from "lucide-react";
import type { Product, NFeItem, CompanySettings, NFCeData } from "@/lib/types";
import Image from "next/image";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, query, where, orderBy, getDoc } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { format } from "date-fns";
import { emitNFCe } from "@/ai/flows/emit-nfe-flow";

const DEFAULT_PLACEHOLDER_IMAGE = "https://placehold.co/40x40.png";

type CartItem = NFeItem & { imageUrl?: string };

export default function NovaNfcePage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedStore, loadingStores } = useStore();

  const [searchTerm, setSearchTerm] = React.useState("");
  const [cart, setCart] = React.useState<CartItem[]>([]);
  const [allProducts, setAllProducts] = React.useState<Product[]>([]);
  const [searchResults, setSearchResults] = React.useState<Product[]>([]);
  const [customerDocument, setCustomerDocument] = React.useState("");
  const [companySettings, setCompanySettings] = React.useState<CompanySettings | null>(null);
  const [isProductLoading, setIsProductLoading] = React.useState(true);
  const [isLoadingSettings, setIsLoadingSettings] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const productsCollectionRef = React.useMemo(
    () => (selectedStore ? collection(db, "products") : null),
    [selectedStore]
  );
  const settingsDocRef = React.useMemo(
    () => (selectedStore ? doc(db, "companySettings", selectedStore.id) : null),
    [selectedStore]
  );

  // Carrega produtos e config fiscal
  React.useEffect(() => {
    if (selectedStore && productsCollectionRef && settingsDocRef) {
      Promise.all([
        getDocs(
          query(productsCollectionRef, where("storeId", "==", selectedStore.id), orderBy("name"))
        ),
        getDoc(settingsDocRef),
      ])
        .then(([productsSnap, settingsSnap]) => {
          setAllProducts(
            productsSnap.docs.map(
              (doc) => ({ id: doc.id, ...doc.data() } as Product)
            )
          );
          if (settingsSnap.exists()) {
            setCompanySettings(settingsSnap.data() as CompanySettings);
          } else {
            toast({
              title: "Configurações não encontradas",
              description: "Configure os dados fiscais da loja em Configurações > Config. NF-e.",
              variant: "destructive",
            });
          }
        })
        .catch((e) => {
          console.error("Error fetching dependencies:", e);
          toast({ title: "Erro ao carregar dados", variant: "destructive" });
        })
        .finally(() => {
          setIsProductLoading(false);
          setIsLoadingSettings(false);
        });
    }
  }, [selectedStore, productsCollectionRef, settingsDocRef, toast]);

  // Busca produto por nome/código
  React.useEffect(() => {
    if (searchTerm) {
      setSearchResults(
        allProducts
          .filter(
            (p) =>
              p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
              (p.barcode && p.barcode.includes(searchTerm))
          )
          .slice(0, 5)
      );
    } else {
      setSearchResults([]);
    }
  }, [searchTerm, allProducts]);

  // Adiciona ao carrinho ou incrementa quantidade
  const addToCart = (product: Product) => {
    setCart((prevCart) => {
      const index = prevCart.findIndex((item) => item.id === product.id);
      if (index !== -1) {
        // já está no carrinho, soma quantidade
        const newCart = [...prevCart];
        newCart[index].quantidadeComercial += 1;
        newCart[index].valorTotalBruto =
          newCart[index].quantidadeComercial * (product.price || 0);
        return newCart;
      }
      // novo item
      const newItem: CartItem = {
        id: product.id,
        codigoProduto: product.internalCode || product.id,
        descricao: product.name,
        ncm: product.ncm || "00000000",
        cfop: product.cfop || "5102",
        unidadeComercial: product.unitOfMeasure || "UN",
        quantidadeComercial: 1,
        valorUnitarioComercial: product.price,
        valorTotalBruto: product.price,
        cstIcms: product.cstCsosn || "102",
        imageUrl: product.imageUrl,
      };
      return [...prevCart, newItem];
    });
    setSearchTerm("");
  };

  // Edita quantidade do item
  const setCartItemQuantity = (productId: string, newQty: number) => {
    setCart((prevCart) =>
      prevCart
        .map((item) =>
          item.id === productId
            ? {
                ...item,
                quantidadeComercial: newQty,
                valorTotalBruto: newQty * (item.valorUnitarioComercial || 0),
              }
            : item
        )
        .filter((item) => item.quantidadeComercial > 0)
    );
  };

  // Remove item do carrinho
  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== productId));
  };

  const subtotal = React.useMemo(
    () => cart.reduce((sum, item) => sum + (item.valorTotalBruto || 0), 0),
    [cart]
  );

  // Emite a NFC-e (Cupom Fiscal)
  const handleEmitNfce = async () => {
    if (cart.length === 0) {
      toast({ title: "Carrinho Vazio", variant: "destructive" });
      return;
    }
    if (!companySettings) {
      toast({ title: "Configurações Fiscais Ausentes", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);

    const nfceData: NFCeData = {
      ref: `manual_nfce_${Date.now()}`,
      dataEmissao: format(new Date(), "yyyy-MM-dd"),
      emitente: {
        cnpj: companySettings.cnpj,
        razaoSocial: companySettings.razaoSocial,
        logradouro: companySettings.logradouro,
        numero: companySettings.numero,
        bairro: companySettings.bairro,
        cidade: companySettings.cidade,
        uf: companySettings.uf,
        cep: companySettings.cep,
        inscricaoEstadual: companySettings.inscricaoEstadual,
        regimeTributario: companySettings.regimeTributario,
      },
      cpfDestinatario: customerDocument.replace(/\D/g, "") || undefined,
      itens: cart.map(
        ({
          id,
          codigoProduto,
          descricao,
          ncm,
          cfop,
          unidadeComercial,
          quantidadeComercial,
          valorUnitarioComercial,
          valorTotalBruto,
          cstIcms,
        }) => ({
          id,
          codigoProduto,
          descricao,
          ncm,
          cfop,
          unidadeComercial,
          quantidadeComercial,
          valorUnitarioComercial,
          valorTotalBruto,
          cstIcms,
        })
      ),
      cobranca: { formaPagamento: "Outros", valorPagamento: subtotal },
      focusNfeToken: companySettings.focusNfeToken,
      idCSC: companySettings.idCSC,
      tokenCSC: companySettings.tokenCSC,
      storeId: selectedStore!.id,
    };

    try {
      const result = await emitNFCe(nfceData);
      if (result.success) {
        toast({
          title: "NFC-e Emitida!",
          description: result.message,
          className: "bg-emerald-600 text-white",
        });
        router.push("/nfce");
      } else {
        toast({
          title: "Falha na Emissão",
          description: result.message,
          variant: "destructive",
          duration: 8000,
        });
      }
    } catch (e) {
      console.error("Error emitting NFCe:", e);
      toast({
        title: "Erro Inesperado",
        description: "Ocorreu um erro ao tentar emitir o cupom.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const globalLoading =
    isProductLoading || loadingStores || isLoadingSettings;

  if (globalLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Nova NFC-e (Cupom Fiscal)"
        description="Emita um novo cupom fiscal rapidamente."
        actionButton={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => router.back()}>
              <ArrowLeft className="mr-2 h-4 w-4" /> Voltar
            </Button>
            <Button
              size="lg"
              className="bg-primary hover:bg-primary/90 text-primary-foreground"
              onClick={handleEmitNfce}
              disabled={isSubmitting || cart.length === 0}
            >
              {isSubmitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Emitir NFC-e
            </Button>
          </div>
        }
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        <div>
          <Card>
            <CardHeader>
              <CardTitle>Adicionar Produtos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Buscar produto..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 h-10 bg-input"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && searchResults[0]) {
                      addToCart(searchResults[0]);
                    }
                  }}
                />
                {searchResults.length > 0 && (
                  <Card className="mt-1 absolute z-10 w-full bg-popover shadow-lg max-h-60 overflow-y-auto border">
                    <CardContent className="p-0">
                      {searchResults.map((p) => (
                        <div
                          key={p.id}
                          onClick={() => addToCart(p)}
                          className="flex items-center gap-3 p-2 hover:bg-accent cursor-pointer border-b"
                        >
                          <Image
                            src={p.imageUrl || DEFAULT_PLACEHOLDER_IMAGE}
                            alt={p.name}
                            width={36}
                            height={36}
                            className="rounded"
                            data-ai-hint="product item"
                          />
                          <div>
                            <p className="font-medium">{p.name}</p>
                            <p className="text-sm text-muted-foreground">
                              R$ {p.price?.toFixed(2)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}
              </div>
            </CardContent>
          </Card>
          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Itens do Cupom</CardTitle>
            </CardHeader>
            <CardContent>
              {cart.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">
                  <Package className="h-12 w-12 mx-auto mb-2 text-primary/50" />
                  Nenhum item adicionado.
                </div>
              ) : (
                <ul className="space-y-2">
                  {cart.map((item) => (
                    <li
                      key={item.id}
                      className="flex justify-between items-center text-sm p-2 rounded-md bg-muted/50"
                    >
                      <span className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setCartItemQuantity(
                              item.id,
                              Math.max(1, item.quantidadeComercial - 1)
                            )
                          }
                          disabled={item.quantidadeComercial <= 1}
                        >
                          <MinusCircle className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                        </button>
                        <span className="font-bold w-6 text-center">
                          {item.quantidadeComercial}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCartItemQuantity(
                              item.id,
                              item.quantidadeComercial + 1
                            )
                          }
                        >
                          <PlusCircle className="h-4 w-4 text-muted-foreground hover:text-primary" />
                        </button>
                        <span>x {item.descricao}</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <span>R$ {item.valorTotalBruto?.toFixed(2)}</span>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6 text-destructive"
                          onClick={() => removeFromCart(item.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
            {cart.length > 0 && (
              <CardFooter className="font-bold text-lg flex justify-between border-t pt-4">
                <span>Total:</span>
                <span className="text-primary">
                  R$ {subtotal.toFixed(2)}
                </span>
              </CardFooter>
            )}
          </Card>
        </div>
        <div>
          <Card>
            <CardHeader>
              <CardTitle>Informações Adicionais</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <Label htmlFor="customerNfce">
                  Identificar Cliente (Opcional)
                </Label>
                <Input
                  id="customerNfce"
                  placeholder="CPF/CNPJ do consumidor (se informado)"
                  className="bg-input"
                  value={customerDocument}
                  onChange={(e) => setCustomerDocument(e.target.value)}
                  maxLength={18}
                />
                <p className="text-xs text-muted-foreground">
                  Preencha apenas se o cliente solicitar a inclusão do CPF/CNPJ
                  no cupom.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
