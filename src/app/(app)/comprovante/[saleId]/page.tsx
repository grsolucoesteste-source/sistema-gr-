"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { doc, getDoc, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Sale, CompanySettings } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { Loader2, Printer, ArrowLeft, ShoppingCart, Store } from "lucide-react";
import Image from "next/image";
import { APP_NAME, LOGO_URL as FALLBACK_LOGO_URL, LOGO_AI_HINT } from "@/lib/constants";
import { useAuth } from "@/contexts/auth-context";
import { useStore as useAppStore } from "@/contexts/store-context";

export default function ComprovantePage() {
  const router = useRouter();
  const params = useParams();
  const { user } = useAuth();
  const { selectedStore: contextSelectedStore } = useAppStore();
  const saleId = params.saleId as string;

  const [saleDetails, setSaleDetails] = React.useState<Sale | null>(null);
  const [companySettings, setCompanySettings] = React.useState<CompanySettings | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [effectiveLogoUrl, setEffectiveLogoUrl] = React.useState<string>(FALLBACK_LOGO_URL);

  React.useEffect(() => {
    const fetchSaleAndSettings = async () => {
      if (!saleId) {
        setError("ID da venda não fornecido.");
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const saleDocRef = doc(db, "sales", saleId);
        const saleDocSnap = await getDoc(saleDocRef);

        if (saleDocSnap.exists()) {
          const saleData = saleDocSnap.data() as Omit<Sale, 'id' | 'createdAt'> & { createdAt: Timestamp };
          const storeIdForCheck = contextSelectedStore?.id || saleData.storeId;

          if (saleData.storeId === storeIdForCheck) {
            const currentSaleDetails = {
              ...saleData,
              id: saleDocSnap.id,
              createdAt: saleData.createdAt.toDate(),
            };
            setSaleDetails(currentSaleDetails);

            if (currentSaleDetails.storeId) {
              const settingsDocRef = doc(db, "companySettings", currentSaleDetails.storeId);
              const settingsSnap = await getDoc(settingsDocRef);
              if (settingsSnap.exists()) {
                const settings = settingsSnap.data() as CompanySettings;
                setCompanySettings(settings);
                setEffectiveLogoUrl(settings.logoUrl || FALLBACK_LOGO_URL);
              } else {
                setEffectiveLogoUrl(FALLBACK_LOGO_URL);
              }
            } else {
              setEffectiveLogoUrl(FALLBACK_LOGO_URL);
            }
          } else {
            setError("Comprovante não encontrado nesta loja ou acesso não permitido.");
            setSaleDetails(null);
            setEffectiveLogoUrl(FALLBACK_LOGO_URL);
          }
        } else {
          setError("Comprovante não encontrado.");
          setSaleDetails(null);
          setEffectiveLogoUrl(FALLBACK_LOGO_URL);
        }
      } catch (err) {
        console.error("Error fetching sale details or settings:", err);
        setError("Falha ao carregar os detalhes da venda.");
        setSaleDetails(null);
        setEffectiveLogoUrl(FALLBACK_LOGO_URL);
      } finally {
        setIsLoading(false);
      }
    };

    fetchSaleAndSettings();
  }, [saleId, contextSelectedStore]);

  const handlePrint = () => {
    window.print();
  };

  const handleBackToPdv = () => {
    router.push("/pdv");
  };

  const handleNewSale = () => {
    router.push("/pdv");
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-var(--header-height,100px)-2rem)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[calc(100vh-var(--header-height,100px)-2rem)] text-destructive">
        <p className="text-xl mb-4">{error}</p>
        <Button onClick={handleBackToPdv} variant="outline">
          <ArrowLeft className="mr-2 h-4 w-4" /> Voltar ao PDV
        </Button>
      </div>
    );
  }

  if (!saleDetails) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[calc(100vh-var(--header-height,100px)-2rem)]">
        <p className="mb-2">Nenhum detalhe da venda para mostrar.</p>
        {!contextSelectedStore && (
          <>
            <p className="text-muted-foreground mb-4">Verifique se uma loja está selecionada.</p>
            <Button onClick={() => router.push('/selecionar-loja')} variant="secondary">
              <Store className="mr-2 h-4 w-4" /> Selecionar Loja
            </Button>
          </>
        )}
        {contextSelectedStore && (
          <Button onClick={handleBackToPdv} variant="outline" className="mt-4">
            <ArrowLeft className="mr-2 h-4 w-4" /> Voltar ao PDV
          </Button>
        )}
      </div>
    );
  }

  const storeDisplayName =
    companySettings?.nomeFantasia ||
    companySettings?.razaoSocial ||
    contextSelectedStore?.name ||
    APP_NAME;
  const companyAddress = companySettings?.logradouro
    ? `${companySettings.logradouro}, ${companySettings.numero} - ${companySettings.bairro}, ${companySettings.cidade} - ${companySettings.uf}`
    : "Endereço não configurado";
  const companyContact =
    companySettings?.telefoneFiscal ||
    companySettings?.emailFiscal ||
    "Contato não configurado";

  return (
    <div className="container mx-auto py-8 max-w-2xl">
      <Card className="shadow-lg print:shadow-none">
        <CardHeader className="text-center print:text-left print:p-2">
          <div className="flex flex-col items-center print:items-start mb-4">
            <Image
              src={effectiveLogoUrl}
              alt={`${storeDisplayName} Logo`}
              width={120}
              height={40}
              data-ai-hint={LOGO_AI_HINT}
              className="mb-2 print:w-24 object-contain"
              onError={() => setEffectiveLogoUrl(FALLBACK_LOGO_URL)}
            />
            <CardTitle className="text-2xl font-bold font-headline print:text-xl">{storeDisplayName}</CardTitle>
            <p className="text-xs text-muted-foreground print:text-[8px]">{companyAddress}</p>
            <p className="text-xs text-muted-foreground print:text-[8px]">{companyContact}</p>
          </div>
          <Separator className="my-2 print:my-1" />
          <h2 className="text-xl font-semibold print:text-lg">Comprovante de Venda</h2>
          <div className="text-sm text-muted-foreground print:text-xs">
            <p>
              ID da Venda: <span className="font-medium text-foreground">{saleDetails.id}</span>
            </p>
            <p>
              Data: <span className="font-medium text-foreground">{new Date(saleDetails.createdAt).toLocaleString('pt-BR')}</span>
            </p>
            <p>
              Atendente: <span className="font-medium text-foreground">{saleDetails.attendantName || user?.displayName || user?.email?.split('@')[0] || "N/A"}</span>
            </p>
            {saleDetails.customerName && (
              <p>
                Cliente: <span className="font-medium text-foreground">{saleDetails.customerName}</span>
              </p>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-6 print:p-2">
          <h3 className="font-semibold mb-2 print:text-sm">Itens:</h3>
          <Table className="print:text-xs">
            <TableHeader className="print:hidden">
              <TableRow>
                <TableHead className="w-[60%]">Produto</TableHead>
                <TableHead className="text-center">Qtd.</TableHead>
                <TableHead className="text-right">Unit.</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableHeader className="hidden print:table-header-group">
              <TableRow>
                <TableHead className="w-[60%] !py-1">Produto</TableHead>
                <TableHead className="text-center !py-1">Qtd.</TableHead>
                <TableHead className="text-right !py-1">Unit.</TableHead>
                <TableHead className="text-right !py-1">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {saleDetails.items.map((item, index) => (
                <TableRow key={item.productId + index} className="print:text-xs">
                  <TableCell className="font-medium print:py-1 print:px-0.5">{item.name}</TableCell>
                  <TableCell className="text-center print:py-1 print:px-0.5">{item.quantity}</TableCell>
                  <TableCell className="text-right print:py-1 print:px-0.5">
                    R$ {item.price.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right print:py-1 print:px-0.5">
                    R$ {item.itemTotal.toFixed(2)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Separator className="my-4 print:my-2" />
          <div className="space-y-1 text-sm print:text-xs">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span className="font-medium">R$ {saleDetails.subtotal.toFixed(2)}</span>
            </div>
            {saleDetails.discount > 0 && (
              <div className="flex justify-between">
                <span>Desconto:</span>
                <span className="font-medium text-red-500">- R$ {saleDetails.discount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-lg print:text-base text-primary">
              <span>TOTAL:</span>
              <span>R$ {saleDetails.total.toFixed(2)}</span>
            </div>
          </div>
          <Separator className="my-4 print:my-2" />
          <div className="text-sm print:text-xs">
            <p>Forma de Pagamento: <span className="font-medium">{saleDetails.paymentMethod}</span></p>
            {saleDetails.paymentMethod === "Dinheiro" && (
              <>
                <p>
                  Valor Recebido: <span className="font-medium">R$ {(saleDetails.amountReceived || 0).toFixed(2)}</span>
                </p>
                <p>
                  Troco: <span className="font-medium">R$ {(saleDetails.change || 0).toFixed(2)}</span>
                </p>
              </>
            )}
          </div>
          <div className="text-center mt-6 print:text-xs print:mt-3">
            <p>Obrigado pela sua compra!</p>
            <p className="text-xs text-muted-foreground print:text-[8px]">Volte sempre!</p>
          </div>
        </CardContent>
        <CardFooter className="flex flex-col sm:flex-row justify-end gap-2 p-6 print:hidden">
          <Button variant="outline" onClick={handleBackToPdv}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Voltar ao PDV
          </Button>
          <Button variant="secondary" onClick={handleNewSale}>
            <ShoppingCart className="mr-2 h-4 w-4" /> Nova Venda
          </Button>
          <Button onClick={handlePrint} className="bg-primary hover:bg-primary/90 text-primary-foreground">
            <Printer className="mr-2 h-4 w-4" /> Imprimir Comprovante
          </Button>
        </CardFooter>
      </Card>

      <style jsx global>{`
        @media print {
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            margin: 0;
            padding: 10px;
            font-size: 10px;
          }
          .container {
            max-width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .print\\:shadow-none { box-shadow: none !important; }
          .print\\:hidden { display: none !important; }
          .print\\:text-left { text-align: left !important; }
          .print\\:p-2 { padding: 0.5rem !important; }
          .print\\:w-24 { width: 6rem !important; }
          .print\\:text-xl { font-size: 1.25rem !important; }
          .print\\:text-lg { font-size: 1.125rem !important; }
          .print\\:text-sm { font-size: 0.875rem !important; }
          .print\\:text-xs { font-size: 0.75rem !important; }
          .print\\:text-\\[8px\\] { font-size: 8px !important; }
          .print\\:my-1 { margin-top: 0.25rem !important; margin-bottom: 0.25rem !important; }
          .print\\:my-2 { margin-top: 0.5rem !important; margin-bottom: 0.5rem !important; }
          .print\\:mb-2 { margin-bottom: 0.5rem !important; }
          .print\\:table-header-group { display: table-header-group !important; }
          .print\\:py-1 { padding-top: 0.25rem !important; padding-bottom: 0.25rem !important; }
          .print\\:px-0\\.5 { padding-left: 0.125rem !important; padding-right: 0.125rem !important; }
          .print\\:text-base { font-size: 1rem !important; }
          .print\\:mt-3 { margin-top: 0.75rem !important; }
          .print\\:border-none { border: none !important; }
          .print\\:table-header-group th, .print\\:table-header-group td {
            border-bottom: 1px solid #e5e7eb;
          }
          .print\\:table-header-group th:last-child, .print\\:table-header-group td:last-child {
            border-right: none;
          }
          .print\\:table-header-group th:first-child, .print\\:table-header-group td:first-child {
            border-left: none;
          }
        }
      `}</style>
    </div>
  );
}
