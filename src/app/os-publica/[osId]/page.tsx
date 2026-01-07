

"use client";

// This page is intended to be publicly accessible without login.
// Ensure Firebase Security Rules allow unauthenticated reads for 'serviceOrders/{osId}'
// and 'companySettings/{storeId}' for this page to function correctly for public users.

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { doc, getDoc, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { ServiceOrder, CompanySettings } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Loader2, ChevronLeft, Info, Package, User, CalendarDays, StickyNote, MessageSquare, Star, Printer, QrCode, Copy } from "lucide-react";
import Image from "next/image";
import { APP_NAME, LOGO_URL as FALLBACK_LOGO_URL, LOGO_AI_HINT } from "@/lib/constants";
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Label } from "@/components/ui/label"; 
import { Input } from "@/components/ui/input"; // Ensure Input is imported
import QRCode from 'qrcode.react';
import { useToast } from "@/hooks/use-toast";

export default function OsPublicaPage() {
  const router = useRouter();
  const params = useParams();
  const osId = params.osId as string;
  const { toast } = useToast();

  const [serviceOrder, setServiceOrder] = React.useState<ServiceOrder | null>(null);
  const [companySettings, setCompanySettings] = React.useState<CompanySettings | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [effectiveLogoUrl, setEffectiveLogoUrl] = React.useState<string>(FALLBACK_LOGO_URL);
  const [printMode, setPrintMode] = React.useState<'store' | 'customer' | null>(null);
  const [currentUrl, setCurrentUrl] = React.useState<string>("");

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      setCurrentUrl(window.location.href);
    }
  }, []);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(currentUrl);
    toast({
      title: "Link Copiado!",
      description: "O link de acompanhamento foi copiado.",
    });
  };

  React.useEffect(() => {
    const fetchOsAndSettings = async () => {
      if (!osId) {
        setError("ID da Ordem de Serviço não fornecido.");
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const osDocRef = doc(db, "serviceOrders", osId);
        const osDocSnap = await getDoc(osDocRef);

        if (osDocSnap.exists()) {
          const osData = osDocSnap.data() as Omit<ServiceOrder, 'id' | 'createdAt' | 'estimatedCompletion'> & { createdAt: Timestamp, estimatedCompletion?: string };
          const currentServiceOrder = {
            ...osData,
            id: osDocSnap.id,
            createdAt: osData.createdAt.toDate().toISOString(),
            estimatedCompletion: osData.estimatedCompletion, 
          };
          setServiceOrder(currentServiceOrder);

          if (currentServiceOrder.storeId) {
            const settingsDocRef = doc(db, "companySettings", currentServiceOrder.storeId);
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
          setError("Ordem de Serviço não encontrada.");
           setEffectiveLogoUrl(FALLBACK_LOGO_URL);
        }
      } catch (err) {
        console.error("Error fetching OS details or settings:", err);
        setError("Falha ao carregar os detalhes da Ordem de Serviço.");
        setEffectiveLogoUrl(FALLBACK_LOGO_URL);
      } finally {
        setIsLoading(false);
      }
    };
    fetchOsAndSettings();
  }, [osId]);

  React.useEffect(() => {
    if (printMode) {
      const printTimeout = setTimeout(() => {
        window.print();
        setPrintMode(null); 
      }, 150); 
      return () => clearTimeout(printTimeout);
    }
  }, [printMode]);

  const getStatusBadgeVariant = (status?: ServiceOrder["status"]) => {
    if (!status) return "outline";
    switch (status) {
      case "Recebido": return "outline";
      case "Em andamento": return "secondary";
      case "Pronto": return "default";
      case "Finalizado": return "destructive"; 
      case "Cancelado": return "destructive";
      case "Aguardando Peças":
      case "Aguardando Aprovação":
        return "secondary";
      default: return "outline";
    }
  };


  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-muted/40 p-4">
        <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
        <p className="text-muted-foreground">Carregando detalhes da Ordem de Serviço...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-muted/40 p-4">
         <Image 
            src={effectiveLogoUrl} 
            alt={`${APP_NAME} Logo`} 
            width={150} 
            height={50} 
            data-ai-hint={LOGO_AI_HINT} 
            className="mb-6 object-contain"
            onError={() => setEffectiveLogoUrl(FALLBACK_LOGO_URL)}
        />
        <Card className="w-full max-w-lg text-center shadow-lg">
          <CardHeader>
            <CardTitle className="text-destructive">Erro ao Carregar OS</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-destructive-foreground">{error}</p>
          </CardContent>
          <CardFooter>
            <Button onClick={() => router.push('/')} variant="outline" className="w-full">
              <ChevronLeft className="mr-2 h-4 w-4" /> Voltar para o Início
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  if (!serviceOrder) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-muted/40 p-4">
         <Image 
            src={effectiveLogoUrl} 
            alt={`${APP_NAME} Logo`} 
            width={150} 
            height={50} 
            data-ai-hint={LOGO_AI_HINT} 
            className="mb-6 object-contain"
            onError={() => setEffectiveLogoUrl(FALLBACK_LOGO_URL)}
        />
        <Card className="w-full max-w-lg text-center shadow-lg">
            <CardHeader><CardTitle>Ordem de Serviço Não Encontrada</CardTitle></CardHeader>
            <CardContent><p>Nenhuma informação para exibir.</p></CardContent>
        </Card>
      </div>
    );
  }
  
  const storeDisplayName = companySettings?.nomeFantasia || companySettings?.razaoSocial || APP_NAME;
  const qrCodeSize = 128; // Increased size and unified for display and print

  return (
    <main className="flex flex-col items-center min-h-screen bg-background py-8 px-4">
      <div className="w-full max-w-2xl">
         <div className="text-center mb-8 print:mb-4">
            <Image 
                src={effectiveLogoUrl} 
                alt={`${storeDisplayName} Logo`} 
                width={180} 
                height={60} 
                data-ai-hint={LOGO_AI_HINT} 
                className="mx-auto rounded-md object-contain print:w-32"
                onError={() => setEffectiveLogoUrl(FALLBACK_LOGO_URL)}
            />
            <h1 className="text-3xl font-bold mt-4 text-primary font-headline print:text-xl">{storeDisplayName}</h1>
            <p className="text-muted-foreground print:text-sm">Acompanhamento de Ordem de Serviço</p>
          </div>

        <Card className="w-full shadow-2xl print:shadow-none print:border-none">
          <CardHeader className="bg-muted/30 print:bg-transparent print:p-2">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center">
                <div>
                    <CardTitle className="text-2xl font-headline print:text-lg">Ordem de Serviço #{serviceOrder.osNumber || serviceOrder.id.substring(0, 8)}</CardTitle>
                </div>
                <Badge variant={getStatusBadgeVariant(serviceOrder.status)} className="mt-2 sm:mt-0 text-lg px-4 py-1.5 print:text-sm print:px-2 print:py-0.5">
                    {serviceOrder.status}
                </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-6 space-y-6 print:p-2 print:space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground flex items-center print:text-[10px]"><User className="mr-2 h-4 w-4 text-primary print:h-3 print:w-3" /> Cliente</Label>
                <p className="font-medium text-lg print:text-base">{serviceOrder.customerName}</p>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground flex items-center print:text-[10px]"><Package className="mr-2 h-4 w-4 text-primary print:h-3 print:w-3" /> Produto/Equipamento</Label>
                <p className="font-medium text-lg print:text-base">{serviceOrder.productInvolved || "Não especificado"}</p>
              </div>
            </div>
            
            <Separator className="print:my-2"/>

            <div className="space-y-1">
                <Label className="text-xs text-muted-foreground flex items-center print:text-[10px]"><Info className="mr-2 h-4 w-4 text-primary print:h-3 print:w-3" /> Descrição do Problema</Label>
                <p className="text-foreground whitespace-pre-wrap bg-muted/50 p-3 rounded-md text-sm print:text-xs print:p-1.5">{serviceOrder.problemDescription}</p>
            </div>
            
            {serviceOrder.notes && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground flex items-center print:text-[10px]"><StickyNote className="mr-2 h-4 w-4 text-primary print:h-3 print:w-3" /> Observações do Técnico</Label>
                <p className="text-foreground whitespace-pre-wrap bg-amber-100 dark:bg-amber-900/30 p-3 rounded-md text-sm print:text-xs print:p-1.5">{serviceOrder.notes}</p>
              </div>
            )}

            <Separator className="print:my-2"/>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:gap-3">
                <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground flex items-center print:text-[10px]"><CalendarDays className="mr-2 h-4 w-4 text-primary print:h-3 print:w-3" /> Data de Entrada</Label>
                    <p className="font-medium print:text-sm">{format(parseISO(serviceOrder.createdAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</p>
                </div>
                {serviceOrder.estimatedCompletion && (
                    <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground flex items-center print:text-[10px]"><CalendarDays className="mr-2 h-4 w-4 text-green-500 print:h-3 print:w-3" /> Previsão de Entrega</Label>
                        <p className="font-medium print:text-sm">{format(parseISO(serviceOrder.estimatedCompletion), "dd/MM/yyyy", { locale: ptBR })}</p>
                    </div>
                )}
            </div>

            {currentUrl && (
              <div className="mt-6 pt-4 border-t print:flex print:flex-col print:items-center print:gap-1">
                <Label className="text-xs text-muted-foreground flex items-center mb-2 print:mb-1 print:text-[10px]">
                  <QrCode className="mr-2 h-4 w-4 text-primary print:h-3 print:w-3" /> Acompanhe Online:
                </Label>
                <div className="flex flex-col sm:flex-row items-center gap-4 print:flex-col print:items-center print:gap-1">
                  <div className="p-2 border rounded-md bg-white print:p-1 self-start print:self-center">
                    <QRCode
                      value={currentUrl}
                      size={qrCodeSize}
                      level="H"
                      renderAs="svg"
                    />
                  </div>
                  <div className="flex-grow flex items-center gap-2 w-full sm:w-auto print:hidden">
                    <Input type="text" readOnly value={currentUrl} className="bg-input text-sm flex-grow" />
                    <Button variant="outline" size="icon" onClick={copyToClipboard}><Copy className="h-4 w-4"/></Button>
                  </div>
                   <p className="hidden print:block print:text-[8px] print:leading-tight break-all print:max-w-full text-center">
                    {currentUrl}
                  </p>
                </div>
              </div>
            )}
            
            {/* Legal term for customer print copy */}
            {printMode === 'customer' && (
              <div className="pt-4 mt-4 border-t print:pt-2 print:mt-2 print:border-t">
                <h4 className="font-semibold text-sm mb-1 text-gray-700 dark:text-gray-300 print:text-xs print:mb-0.5">TERMO DE RETIRADA:</h4>
                <p className="text-xs text-gray-600 dark:text-gray-400 print:text-[9px] print:leading-tight">
                  O cliente tem o prazo de 90 (noventa) dias, a contar da data de conclusão do serviço comunicada pela loja, para retirar o equipamento. Após este prazo, caso o equipamento não seja retirado, o mesmo poderá ser retido pela loja como forma de cobrir custos de armazenamento e serviço, ou as peças poderão ser reutilizadas/descartadas, isentando a loja de qualquer responsabilidade posterior sobre o equipamento.
                </p>
              </div>
            )}

            {serviceOrder.status === "Finalizado" && printMode !== 'customer' && printMode !== 'store' && ( 
              <>
                <Separator className="print:hidden"/>
                <div className="space-y-3 pt-2 print:hidden">
                  <h3 className="text-lg font-semibold flex items-center"><MessageSquare className="mr-2 h-5 w-5 text-primary"/> Deixe sua Avaliação</h3>
                  <div className="flex items-center justify-center gap-2 py-4">
                    {[1,2,3,4,5].map(star => <Star key={star} className="h-8 w-8 text-yellow-400 hover:text-yellow-500 cursor-pointer"/>)}
                  </div>
                  <p className="text-sm text-muted-foreground text-center">Funcionalidade de avaliação em breve.</p>
                </div>
              </>
            )}
          </CardContent>
          <CardFooter className="flex flex-col sm:flex-row justify-between items-center gap-3 p-6 bg-muted/30 print:hidden">
            <p className="text-xs text-muted-foreground sm:mr-auto">
                Em caso de dúvidas, entre em contato com a loja.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                <Button variant="outline" onClick={() => setPrintMode('store')} className="w-full sm:w-auto">
                    <Printer className="mr-2 h-4 w-4" /> Imprimir Via Loja
                </Button>
                <Button onClick={() => setPrintMode('customer')} className="w-full sm:w-auto bg-primary hover:bg-primary/90 text-primary-foreground">
                    <Printer className="mr-2 h-4 w-4" /> Imprimir Via Cliente
                </Button>
            </div>
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
