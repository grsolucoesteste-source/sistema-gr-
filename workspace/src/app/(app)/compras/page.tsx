
"use client";

import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FilePlus2, Loader2, Upload, Download, ListChecks, FileText as FileTextIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useStore } from "@/contexts/store-context";
import * as React from "react";
import { useToast } from "@/hooks/use-toast";
import { db, storage } from "@/lib/firebase";
import { ref as storageRef, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { collection, addDoc, writeBatch, doc, query, where, orderBy, getDocs, serverTimestamp, Timestamp } from "firebase/firestore";
import type { Category, Product, ProductUnitOfMeasure, ProductOriginType, NFeProductExtract, NFeImportRecord } from "@/lib/types";
import { PRODUCT_UNITS_OF_MEASURE, PRODUCT_ORIGINS } from "@/lib/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/contexts/auth-context";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import Link from "next/link";


const DEFAULT_PLACEHOLDER_IMAGE = "https://placehold.co/100x100.png";
const DEFAULT_CATEGORY_FROM_XML = "Sem Categoria";

interface NFeHeaderData {
  nfeKey?: string;
  nfeNumber?: string;
  nfeSeries?: string;
  nfeIssueDate?: string;
  nfeTotalAmount?: number;
  supplierName?: string;
  supplierDocument?: string;
}

type ProductFormData = Omit<Product, 'id' | 'storeId'>;

const mapNFeUnitToProductUnit = (nfeUnit?: string): ProductUnitOfMeasure => {
  if (!nfeUnit) return "UN";
  const upperNfeUnit = nfeUnit.toUpperCase();
  const foundUnit = PRODUCT_UNITS_OF_MEASURE.find(pu => pu === upperNfeUnit);
  if (foundUnit) return foundUnit;
  if (upperNfeUnit === "PC") return "PÇ";
  return "UN";
};

const mapNFeOriginToProductOrigin = (nfeOrig?: string): ProductOriginType | undefined => {
  if (!nfeOrig) return undefined;
  const originNumber = nfeOrig.trim();
  return PRODUCT_ORIGINS.find(po => po.startsWith(originNumber + " -"));
};

export default function ComprasPage() {
  const router = useRouter();
  const { selectedStore } = useStore();
  const { user } = useAuth();
  const { toast } = useToast();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [isReadingXml, setIsReadingXml] = React.useState(false);
  const [isSubmittingXml, setIsSubmittingXml] = React.useState(false);
  const [xmlProductsToReview, setXmlProductsToReview] = React.useState<ProductFormData[]>([]);
  const [isXmlReviewModalOpen, setIsXmlReviewModalOpen] = React.useState(false);
  const [allStoreProducts, setAllStoreProducts] = React.useState<Product[]>([]);
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = React.useState(false);

  const [currentNFeFile, setCurrentNFeFile] = React.useState<File | null>(null);
  const [currentNFeHeaderData, setCurrentNFeHeaderData] = React.useState<NFeHeaderData | null>(null);
  const [uploadProgress, setUploadProgress] = React.useState(0);

  const [importedNfes, setImportedNfes] = React.useState<NFeImportRecord[]>([]);
  const [isLoadingImportedNfes, setIsLoadingImportedNfes] = React.useState(true);
  const [isGeneratingPdfId, setIsGeneratingPdfId] = React.useState<string | null>(null);


  const productsCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "products");
  }, [user, selectedStore]);

  const categoriesCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "categories");
  }, [user, selectedStore]);

  const nfeImportsCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "nfeImports");
  }, [user, selectedStore]);


  const fetchAllStoreProducts = React.useCallback(async () => {
    if (!productsCollectionRef || !selectedStore) return;
    try {
      const q = query(productsCollectionRef, where("storeId", "==", selectedStore.id));
      const data = await getDocs(q);
      setAllStoreProducts(data.docs.map((doc) => ({ ...(doc.data() as Product), id: doc.id })));
    } catch (error) {
      console.error("Error fetching all store products:", error);
    }
  }, [productsCollectionRef, selectedStore]);

  const fetchCategories = React.useCallback(async () => {
    if (!categoriesCollectionRef || !selectedStore) return;
    setIsLoadingCategories(true);
    try {
      const q = query(categoriesCollectionRef, where("storeId", "==", selectedStore.id), orderBy("name"));
      const data = await getDocs(q);
      setCategories(data.docs.map((doc) => ({ ...(doc.data() as Category), id: doc.id })));
    } catch (error) {
      console.error("Error fetching categories for XML review:", error);
    } finally {
      setIsLoadingCategories(false);
    }
  }, [categoriesCollectionRef, selectedStore]);

  const fetchImportedNfes = React.useCallback(async () => {
    if (!nfeImportsCollectionRef || !selectedStore) {
        setIsLoadingImportedNfes(false);
        setImportedNfes([]);
        return;
    }
    setIsLoadingImportedNfes(true);
    try {
        const q = query(nfeImportsCollectionRef, where("storeId", "==", selectedStore.id), orderBy("importedAt", "desc"));
        const data = await getDocs(q);
        const fetchedImports: NFeImportRecord[] = data.docs.map((doc) => ({
            id: doc.id,
            ...(doc.data() as Omit<NFeImportRecord, 'id' | 'importedAt'>),
            importedAt: (doc.data().importedAt as Timestamp)?.toDate() || new Date(),
        }));
        setImportedNfes(fetchedImports);
    } catch (error) {
        console.error("Error fetching imported NFes:", error);
        toast({ title: "Erro ao buscar NFes importadas", variant: "destructive"});
    } finally {
        setIsLoadingImportedNfes(false);
    }
  }, [nfeImportsCollectionRef, selectedStore, toast]);


  React.useEffect(() => {
    if (selectedStore && user) {
      fetchAllStoreProducts();
      fetchCategories();
      fetchImportedNfes();
    } else {
        setAllStoreProducts([]);
        setCategories([]);
        setImportedNfes([]);
        setIsLoadingImportedNfes(false);
    }
  }, [selectedStore, user, fetchAllStoreProducts, fetchCategories, fetchImportedNfes]);


  const handleXmlImportClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleNFeFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && (file.type === "text/xml" || file.name.endsWith(".xml"))) {
      setIsReadingXml(true);
      setCurrentNFeFile(file);
      const reader = new FileReader();
      reader.onload = async (e) => {
        const xmlString = e.target?.result as string;
        if (xmlString) await processNFeXmlContent(xmlString, file.name);
        else { toast({ title: "Erro", description: "Não foi possível ler o XML.", variant: "destructive" }); setIsReadingXml(false); }
      };
      reader.onerror = () => { toast({ title: "Erro", description: "Ocorreu um erro ao ler o XML.", variant: "destructive" }); setIsReadingXml(false); }
      reader.readAsText(file);
    } else if (file) {
      toast({ title: "Arquivo Inválido", description: "Selecione um XML.", variant: "destructive" });
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const processNFeXmlContent = async (xmlString: string, fileName: string) => {
    setIsReadingXml(true);
    const defaultFormDataBase: Partial<ProductFormData> = {
      price: 0, imageUrl: DEFAULT_PLACEHOLDER_IMAGE, isActive: true, visibleOnline: false,
      profitMargin: 0, minimumStock: 0, additionalImageUrls: [], image360Url: "",
      detailedDescription: "", warrantyMonths: 0, cstCsosn: "", storageLocation: "", brand: "",
    };

    try {
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(xmlString, "application/xml");
      if (xmlDoc.querySelector("parsererror")) {
        toast({ title: "Erro de Parsing XML", description: "XML inválido.", variant: "destructive" });
        setIsReadingXml(false); return;
      }

      const infNFe = xmlDoc.querySelector("infNFe");
      const ide = xmlDoc.querySelector("ide");
      const emit = xmlDoc.querySelector("emit");
      const total = xmlDoc.querySelector("total ICMSTot");

      const nfeHeaderData: NFeHeaderData = {
        nfeKey: infNFe?.getAttribute("Id")?.replace("NFe", "") || undefined,
        nfeNumber: ide?.querySelector("nNF")?.textContent || undefined,
        nfeSeries: ide?.querySelector("serie")?.textContent || undefined,
        nfeIssueDate: ide?.querySelector("dhEmi")?.textContent || undefined,
        nfeTotalAmount: parseFloat(total?.querySelector("vNF")?.textContent || "0") || undefined,
        supplierName: emit?.querySelector("xNome")?.textContent || undefined,
        supplierDocument: emit?.querySelector("CNPJ")?.textContent || emit?.querySelector("CPF")?.textContent || undefined,
      };
      setCurrentNFeHeaderData(nfeHeaderData);

      const extractedNFeProducts: NFeProductExtract[] = [];
      xmlDoc.querySelectorAll("det").forEach(detail => {
        const prod = detail.querySelector("prod");
        if (prod) {
          const name = prod.querySelector("xProd")?.textContent?.trim();
          const costPriceStr = prod.querySelector("vUnCom")?.textContent?.trim();
          const nfeOriginTag = detail.querySelector("imposto ICMS > * > orig");

          if (name && costPriceStr) {
            extractedNFeProducts.push({
              name, costPrice: parseFloat(costPriceStr) || 0,
              barcode: prod.querySelector("cEAN")?.textContent?.trim() || prod.querySelector("cProd")?.textContent?.trim() || undefined,
              stock: parseFloat(prod.querySelector("qCom")?.textContent?.trim() || "0") || 0,
              internalCode: prod.querySelector("cProd")?.textContent?.trim() || undefined,
              ncm: prod.querySelector("NCM")?.textContent?.trim() || undefined,
              cfop: prod.querySelector("CFOP")?.textContent?.trim() || undefined,
              unitOfMeasure: prod.querySelector("uCom")?.textContent?.trim() || undefined,
              cest: prod.querySelector("CEST")?.textContent?.trim() || undefined,
              origin: nfeOriginTag?.textContent?.trim() || undefined,
            });
          }
        }
      });

      if (extractedNFeProducts.length === 0) {
        toast({ title: "Importação XML", description: "Nenhum produto encontrado no XML.", variant: "default" });
        setIsReadingXml(false); return;
      }

      const productsForReview: ProductFormData[] = extractedNFeProducts.map(p => ({
        ...defaultFormDataBase, name: p.name, costPrice: p.costPrice, price: p.costPrice, // Price defaults to costPrice
        barcode: p.barcode || "", stock: p.stock || 0, internalCode: p.internalCode || "",
        ncm: p.ncm || "", cfop: p.cfop || "", unitOfMeasure: mapNFeUnitToProductUnit(p.unitOfMeasure),
        cest: p.cest || "", productOrigin: mapNFeOriginToProductOrigin(p.origin) || PRODUCT_ORIGINS[0],
        category: categories.find(c => c.name === DEFAULT_CATEGORY_FROM_XML)?.name || (categories.length > 0 ? categories[0].name : DEFAULT_CATEGORY_FROM_XML),
      }));

      setXmlProductsToReview(productsForReview);
      setIsXmlReviewModalOpen(true);
    } catch (error) {
      console.error("Error processing NFe XML:", error);
      toast({ title: "Erro ao Processar XML", variant: "destructive" });
    } finally {
      setIsReadingXml(false);
    }
  };

  const handleReviewedProductChange = (index: number, field: keyof ProductFormData, value: string | number | boolean) => {
    setXmlProductsToReview(prev => prev.map((p, i) => {
      if (i === index) { return { ...p, [field]: value }; }
      return p;
    }));
  };

  const handleSaveReviewedXmlProducts = async () => {
    if (!productsCollectionRef || !selectedStore || !user || !nfeImportsCollectionRef || !currentNFeFile || !currentNFeHeaderData) {
      toast({ title: "Erro de Conexão/Dados", description: "Dados essenciais para importação estão faltando.", variant: "destructive" }); return;
    }
    if (xmlProductsToReview.length === 0) {
      toast({ title: "Nenhum Produto", variant: "default" }); return;
    }

    setIsSubmittingXml(true);
    setUploadProgress(0);

    try {
        const batch = writeBatch(db);
        let newProductsAddedCount = 0;

        for (const reviewedProd of xmlProductsToReview) {
            const productExists = allStoreProducts.some(p =>
                (reviewedProd.barcode && p.barcode === reviewedProd.barcode) ||
                (!reviewedProd.barcode && reviewedProd.internalCode && p.internalCode === reviewedProd.internalCode)
            );
            if (!productExists) {
                const newProductRef = doc(productsCollectionRef);
                batch.set(newProductRef, { ...reviewedProd, storeId: selectedStore.id });
                newProductsAddedCount++;
            }
        }

        if (newProductsAddedCount > 0) {
            await batch.commit();
            toast({ title: "Produtos Catalogados!", description: `${newProductsAddedCount} novos produtos adicionados.`, className: "bg-emerald-600 text-white" });
            fetchAllStoreProducts();
        } else {
            toast({ title: "Nenhum Produto Novo", description: "Produtos com códigos já existentes foram ignorados.", variant: "default" });
        }

        const xmlFileRefPath = `nfe_xmls/${selectedStore.id}/${Date.now()}_${currentNFeFile.name}`;
        const xmlSRef = storageRef(storage, xmlFileRefPath);
        const uploadTask = uploadBytesResumable(xmlSRef, currentNFeFile);

        const fileUrl = await new Promise<string>((resolve, reject) => {
            uploadTask.on('state_changed',
                (snapshot) => setUploadProgress((snapshot.bytesTransferred / snapshot.totalBytes) * 100),
                (error) => {
                    console.error("XML upload error:", error);
                    toast({ title: "Erro no Upload do XML", variant: "destructive" });
                    reject(error);
                },
                async () => {
                    try {
                        const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                        resolve(downloadURL);
                    } catch (urlError) { reject(urlError); }
                }
            );
        });

        const importRecord: NFeImportRecord = {
            storeId: selectedStore.id,
            userId: user.uid,
            fileName: currentNFeFile.name,
            fileUrl: fileUrl,
            importedAt: serverTimestamp(),
            productsAddedCount: newProductsAddedCount,
            ...currentNFeHeaderData,
        };
        await addDoc(nfeImportsCollectionRef, importRecord);
        toast({ title: "Registro de Importação Salvo!", description: "A NFe foi registrada com sucesso.", className: "bg-emerald-600 text-white" });
        fetchImportedNfes();

    } catch (error) {
        console.error("Error saving reviewed XML products or NFe record:", error);
        toast({ title: "Erro ao Salvar", description: "Ocorreu um erro durante o processo de salvamento.", variant: "destructive" });
    } finally {
        setIsSubmittingXml(false);
        setIsXmlReviewModalOpen(false);
        setXmlProductsToReview([]);
        setCurrentNFeFile(null);
        setCurrentNFeHeaderData(null);
        setUploadProgress(0);
    }
};


  const getTagValue = (element: Element | null | undefined, tagName: string): string => {
    return element?.querySelector(tagName)?.textContent || "";
  };
  
  const getAttributeValue = (element: Element | null | undefined, attributeName: string): string => {
    return element?.getAttribute(attributeName) || "";
  };

  const handleGeneratePdfSummary = async (nfeRecord: NFeImportRecord) => {
      if (!nfeRecord.fileUrl) {
          toast({ title: "Erro", description: "URL do XML não encontrada.", variant: "destructive" });
          return;
      }
      setIsGeneratingPdfId(nfeRecord.id!);
      try {
          const proxyUrl = `/api/proxy?url=${encodeURIComponent(nfeRecord.fileUrl)}`;
          const response = await fetch(proxyUrl);
          
          if (!response.ok) {
              const errorText = await response.text();
              throw new Error(`Falha ao buscar XML: ${errorText}`);
          }

          const xmlString = await response.text();
          const parser = new DOMParser();
          const xmlDoc = parser.parseFromString(xmlString, "application/xml");

          if (xmlDoc.querySelector("parsererror")) {
              toast({ title: "Erro de Parsing XML", description: "XML inválido para gerar PDF.", variant: "destructive" });
              setIsGeneratingPdfId(null);
              return;
          }

          const infNFe = xmlDoc.querySelector("infNFe");
          const ide = infNFe?.querySelector("ide");
          const emit = infNFe?.querySelector("emit");
          const dest = infNFe?.querySelector("dest");
          const total = infNFe?.querySelector("total ICMSTot");
          const detElements = infNFe?.querySelectorAll("det");
          
          const dhEmiStr = getTagValue(ide, "dhEmi");
          const dhEmiFormatted = dhEmiStr ? new Date(dhEmiStr).toLocaleString('pt-BR') : "-";
          const dhSaiEntStr = getTagValue(ide, "dhSaiEnt");
          const dhSaiEntFormatted = dhSaiEntStr ? new Date(dhSaiEntStr).toLocaleString('pt-BR') : "-";
          const totalNfStr = getTagValue(total, "vNF") || "0";
          const totalNfFormatted = (parseFloat(totalNfStr) || 0).toFixed(2);

          let productsHtml = "";
          detElements?.forEach(det => {
              const prod = det.querySelector("prod");
              const qCom = (parseFloat(getTagValue(prod, "qCom") || "0") || 0).toFixed(2);
              const vUnCom = (parseFloat(getTagValue(prod, "vUnCom") || "0") || 0).toFixed(2);
              const vProd = (parseFloat(getTagValue(prod, "vProd") || "0") || 0).toFixed(2);

              productsHtml += `
                  <tr>
                      <td>${getTagValue(prod, "cProd") || "-"}</td>
                      <td style="text-align: left;">${getTagValue(prod, "xProd") || "-"}</td>
                      <td>${getTagValue(prod, "NCM") || "-"}</td>
                      <td>${getTagValue(prod, "CFOP") || "-"}</td>
                      <td>${qCom}</td>
                      <td>${getTagValue(prod, "uCom") || "-"}</td>
                      <td>${vUnCom}</td>
                      <td>${vProd}</td>
                  </tr>
              `;
          });

          const htmlContent = `
              <div style="font-family: Arial, sans-serif; margin: 20px; font-size: 10px; color: black;">
                  <h1 style="text-align: center; border-bottom: 1px solid #ccc; padding-bottom: 10px;">Resumo da Nota Fiscal Eletrônica</h1>
                  
                  <table style="width: 100%; margin-bottom: 15px; border-collapse: collapse;">
                    <tbody>
                      <tr>
                        <td style="width: 68%; vertical-align: top; padding-right: 10px;">
                          <strong>Emitente:</strong> ${getTagValue(emit, "xNome") || "-"} <br/>
                          CNPJ: ${getTagValue(emit, "CNPJ") || "-"}  IE: ${getTagValue(emit?.querySelector("enderEmit"), "IE") || "-"}<br/>
                          End: ${getTagValue(emit?.querySelector("enderEmit"), "xLgr") || "-"}, ${getTagValue(emit?.querySelector("enderEmit"), "nro") || "-"} - ${getTagValue(emit?.querySelector("enderEmit"), "xBairro") || "-"}<br/>
                          ${getTagValue(emit?.querySelector("enderEmit"), "xMun") || "-"} - ${getTagValue(emit?.querySelector("enderEmit"), "UF") || "-"} CEP: ${getTagValue(emit?.querySelector("enderEmit"), "CEP") || "-"} Fone: ${getTagValue(emit?.querySelector("enderEmit"), "fone") || "-"}
                        </td>
                        <td style="width: 32%; vertical-align: top; border: 1px solid #000; padding: 5px; text-align: center;">
                          <strong>NFe</strong><br/>
                          Nº: ${getTagValue(ide, "nNF") || "-"} Série: ${getTagValue(ide, "serie") || "-"}<br/>
                          Emissão: ${dhEmiFormatted}<br/>
                          Saída: ${dhSaiEntFormatted}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <div style="border: 1px solid #ccc; padding: 8px; margin-bottom: 15px;">
                      <strong>Chave de Acesso:</strong><br/>
                      <span style="font-size: 12px; word-break: break-all;">${getAttributeValue(infNFe, "Id").replace("NFe","") || "-"}</span>
                  </div>

                  <div style="border: 1px solid #ccc; padding: 8px; margin-bottom: 15px;">
                      <strong>Destinatário:</strong> ${getTagValue(dest, "xNome") || "-"}
                      <br/>
                      CNPJ/CPF: ${getTagValue(dest, "CNPJ") || getTagValue(dest, "CPF") || "-"}
                      <br/>
                      End: ${getTagValue(dest?.querySelector("enderDest"), "xLgr") || "-"}, ${getTagValue(dest?.querySelector("enderDest"), "nro") || "-"} - ${getTagValue(dest?.querySelector("enderDest"), "xBairro") || "-"}
                      <br/>
                      ${getTagValue(dest?.querySelector("enderDest"), "xMun") || "-"} - ${getTagValue(dest?.querySelector("enderDest"), "UF") || "-"} CEP: ${getTagValue(dest?.querySelector("enderDest"), "CEP") || "-"}
                  </div>

                  <h2 style="border-bottom: 1px solid #eee; padding-bottom: 5px; margin-top: 20px;">Produtos/Serviços</h2>
                  <table style="width: 100%; border-collapse: collapse; font-size: 9px;">
                      <thead>
                          <tr style="background-color: #f2f2f2;">
                              <th style="border: 1px solid #ddd; padding: 4px; text-align: left;">Cód.</th>
                              <th style="border: 1px solid #ddd; padding: 4px; text-align: left;">Descrição</th>
                              <th style="border: 1px solid #ddd; padding: 4px; text-align: left;">NCM</th>
                              <th style="border: 1px solid #ddd; padding: 4px; text-align: left;">CFOP</th>
                              <th style="border: 1px solid #ddd; padding: 4px; text-align: right;">Qtd</th>
                              <th style="border: 1px solid #ddd; padding: 4px; text-align: left;">Un</th>
                              <th style="border: 1px solid #ddd; padding: 4px; text-align: right;">V.Unit</th>
                              <th style="border: 1px solid #ddd; padding: 4px; text-align: right;">V.Total</th>
                          </tr>
                      </thead>
                      <tbody>
                          ${productsHtml}
                      </tbody>
                  </table>

                  <div style="margin-top: 20px; text-align: right; border-top: 1px solid #ccc; padding-top: 10px;">
                      <strong>Valor Total da Nota: R$ ${totalNfFormatted}</strong>
                  </div>
                  <p style="font-size: 8px; text-align: center; margin-top: 20px;">Este é um resumo da NFe, não substitui o DANFE oficial.</p>
              </div>
          `;
          
          // Dynamically import html2pdf.js only when needed on the client-side
          const html2pdf = (await import('html2pdf.js')).default;

          const opt = {
              margin:       [10, 5, 10, 5], // top, left, bottom, right in mm
              filename:     `resumo_nfe_${nfeRecord.nfeNumber || nfeRecord.id}.pdf`,
              image:        { type: 'jpeg', quality: 0.95 },
              html2canvas:  { scale: 2, useCORS: true, logging: false },
              jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
          };

          html2pdf().from(htmlContent).set(opt).save();

      } catch (error) {
          console.error("Error generating PDF summary:", error);
          const description = error instanceof Error ? error.message : "Ocorreu um erro desconhecido ao gerar o PDF.";
          toast({ title: "Erro ao Gerar PDF", description, variant: "destructive" });
      } finally {
          setIsGeneratingPdfId(null);
      }
  };


  return (
    <div className="container mx-auto py-8 space-y-6">
      <PageHeader
        title="Gestão de Compras e Entrada de NFe"
        description={selectedStore ? `Registre e gerencie as compras e NFes da loja: ${selectedStore.name}` : "Registre e gerencie as compras e NFes."}
        actionButton={
          <div className="flex gap-2">
            <input type="file" accept=".xml" ref={fileInputRef} onChange={handleNFeFileSelected} style={{ display: 'none' }} disabled={!selectedStore || isReadingXml || isSubmittingXml} />
            <Button onClick={handleXmlImportClick} variant="outline" disabled={!selectedStore || isReadingXml || isSubmittingXml}>
              {isReadingXml ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              {isReadingXml ? "Lendo XML..." : "Importar NFe de Compra"}
            </Button>
            <Button disabled={!selectedStore || isReadingXml || isSubmittingXml}>
              <FilePlus2 className="mr-2 h-4 w-4" /> Nova Compra Manual
            </Button>
          </div>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>Importar Nova NFe</CardTitle>
          <CardDescription>
            Importe NFes de compra para cadastrar novos produtos e registrar a entrada no sistema.
          </CardDescription>
        </CardHeader>
        <CardContent className="h-[150px] flex items-center justify-center bg-muted/30 rounded-md">
          <div className="text-center text-muted-foreground">
            <FilePlus2 className="h-12 w-12 mx-auto mb-2 text-primary" />
            <p>Use o botão "Importar NFe de Compra" para carregar produtos de um XML.</p>
            {isSubmittingXml && uploadProgress > 0 && uploadProgress < 100 && (
              <div className="w-full max-w-xs mx-auto bg-muted rounded-full h-2.5 mt-4">
                <div className="bg-primary h-2.5 rounded-full" style={{ width: `${uploadProgress}%` }}></div>
                <p className="text-xs mt-1">Enviando XML: {Math.round(uploadProgress)}%</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
            <div className="flex items-center gap-2">
                <ListChecks className="h-6 w-6 text-primary"/>
                <CardTitle>NFes Importadas Recentemente</CardTitle>
            </div>
          <CardDescription>
            Lista das últimas NFes de compra importadas para a loja selecionada.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
            {isLoadingImportedNfes && selectedStore ? (
                <div className="flex justify-center items-center py-10">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            ) : importedNfes.length === 0 ? (
                <div className="text-center text-muted-foreground py-10 px-6">
                    Nenhuma NFe importada encontrada para esta loja.
                </div>
            ) : (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Data Import.</TableHead>
                            <TableHead>Arquivo</TableHead>
                            <TableHead>Nº NFe</TableHead>
                            <TableHead>Fornecedor</TableHead>
                            <TableHead className="text-center">Prod. Add</TableHead>
                            <TableHead className="text-right">Valor NFe</TableHead>
                            <TableHead className="text-center">Ações</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {importedNfes.map((nfe) => (
                            <TableRow key={nfe.id}>
                                <TableCell>{new Date(nfe.importedAt).toLocaleDateString()}</TableCell>
                                <TableCell className="truncate max-w-xs" title={nfe.fileName}>{nfe.fileName}</TableCell>
                                <TableCell>{nfe.nfeNumber || "-"}</TableCell>
                                <TableCell className="truncate max-w-xs" title={nfe.supplierName || "N/A"}>{nfe.supplierName || "N/A"}</TableCell>
                                <TableCell className="text-center">{nfe.productsAddedCount}</TableCell>
                                <TableCell className="text-right">R$ {(nfe.nfeTotalAmount || 0).toFixed(2)}</TableCell>
                                <TableCell className="text-center space-x-1">
                                    <Button asChild variant="outline" size="icon" title="Baixar XML" disabled={isGeneratingPdfId === nfe.id}>
                                        <Link href={nfe.fileUrl} target="_blank" rel="noopener noreferrer">
                                            <Download className="h-4 w-4" />
                                        </Link>
                                    </Button>
                                    <Button 
                                      variant="outline" 
                                      size="icon" 
                                      title="Gerar PDF Resumido" 
                                      onClick={() => handleGeneratePdfSummary(nfe)}
                                      disabled={isGeneratingPdfId === nfe.id}
                                    >
                                        {isGeneratingPdfId === nfe.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <FileTextIcon className="h-4 w-4" />}
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            )}
        </CardContent>
        {importedNfes.length > 0 && (
            <CardFooter className="py-4 border-t">
                <p className="text-sm text-muted-foreground">Total de NFes importadas: {importedNfes.length}</p>
            </CardFooter>
        )}
      </Card>


      <Dialog open={isXmlReviewModalOpen} onOpenChange={(isOpen) => { if (!isOpen) { setIsXmlReviewModalOpen(false); setXmlProductsToReview([]); setCurrentNFeFile(null); setCurrentNFeHeaderData(null); } else { setIsXmlReviewModalOpen(isOpen); } }}>
        <DialogContent className="max-w-3xl bg-card">
          <DialogHeader>
            <DialogTitle className="font-headline">Revisar Produtos do XML da Compra</DialogTitle>
            <DialogDescription>Revise ou edite os campos antes de adicionar ao catálogo. Produtos com código de barras ou interno já existente serão ignorados.</DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh] p-1 pr-3">
            <div className="space-y-6 py-4">
              {xmlProductsToReview.map((product, index) => (
                <Card key={index} className="p-4 shadow-sm">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div><Label htmlFor={`xml_name_${index}`}>Nome*</Label><Input id={`xml_name_${index}`} value={product.name} onChange={(e) => handleReviewedProductChange(index, 'name', e.target.value)} className="mt-1 bg-input" disabled={isSubmittingXml} /></div>
                    <div><Label htmlFor={`xml_costPrice_${index}`}>Preço Custo (R$)*</Label><Input id={`xml_costPrice_${index}`} type="number" step="0.01" value={product.costPrice} onChange={(e) => handleReviewedProductChange(index, 'costPrice', parseFloat(e.target.value))} className="mt-1 bg-input" disabled={isSubmittingXml} /></div>
                    <div><Label htmlFor={`xml_price_${index}`}>Preço Venda (R$)*</Label><Input id={`xml_price_${index}`} type="number" step="0.01" value={product.price} onChange={(e) => handleReviewedProductChange(index, 'price', parseFloat(e.target.value))} className="mt-1 bg-input" disabled={isSubmittingXml} /></div>
                    <div><Label htmlFor={`xml_barcode_${index}`}>Cód. Barras</Label><Input id={`xml_barcode_${index}`} value={product.barcode} onChange={(e) => handleReviewedProductChange(index, 'barcode', e.target.value)} className="mt-1 bg-input" disabled={isSubmittingXml} /></div>
                    <div><Label htmlFor={`xml_internalCode_${index}`}>Cód. Interno</Label><Input id={`xml_internalCode_${index}`} value={product.internalCode} onChange={(e) => handleReviewedProductChange(index, 'internalCode', e.target.value)} className="mt-1 bg-input" disabled={isSubmittingXml} /></div>
                    <div><Label htmlFor={`xml_stock_${index}`}>Estoque NFe</Label><Input id={`xml_stock_${index}`} type="number" value={product.stock} onChange={(e) => handleReviewedProductChange(index, 'stock', parseInt(e.target.value, 10))} className="mt-1 bg-input" disabled={isSubmittingXml} /></div>
                    <div className="md:col-span-1">
                      <Label htmlFor={`xml_category_${index}`}>Categoria*</Label>
                      <Select value={product.category} onValueChange={(value) => handleReviewedProductChange(index, 'category', value)} disabled={isSubmittingXml || isLoadingCategories}>
                        <SelectTrigger id={`xml_category_${index}`} className="mt-1 bg-input"><SelectValue placeholder={isLoadingCategories ? "Carregando..." : "Selecione"} /></SelectTrigger>
                        <SelectContent className="bg-popover">
                          {isLoadingCategories && categories.length === 0 ? <SelectItem value="loading_cat" disabled>Carregando...</SelectItem> : categories.map((cat) => <SelectItem key={cat.id} value={cat.name}>{cat.name}</SelectItem>)}
                          <SelectItem value={DEFAULT_CATEGORY_FROM_XML}>{DEFAULT_CATEGORY_FROM_XML}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div><Label htmlFor={`xml_ncm_${index}`}>NCM</Label><Input id={`xml_ncm_${index}`} value={product.ncm} onChange={(e) => handleReviewedProductChange(index, 'ncm', e.target.value)} className="mt-1 bg-input" disabled={isSubmittingXml} /></div>
                    <div><Label htmlFor={`xml_unitOfMeasure_${index}`}>Un. Medida</Label>
                      <Select value={product.unitOfMeasure || "UN"} onValueChange={(v) => handleReviewedProductChange(index, 'unitOfMeasure', v as ProductUnitOfMeasure)} disabled={isSubmittingXml}>
                        <SelectTrigger className="mt-1 bg-input"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-popover">{PRODUCT_UNITS_OF_MEASURE.map(unit => <SelectItem key={unit} value={unit}>{unit}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="md:col-span-1 lg:col-span-2"><Label htmlFor={`xml_productOrigin_${index}`}>Origem</Label>
                      <Select value={product.productOrigin || PRODUCT_ORIGINS[0]} onValueChange={(v) => handleReviewedProductChange(index, 'productOrigin', v as ProductOriginType)} disabled={isSubmittingXml}>
                        <SelectTrigger className="mt-1 bg-input"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-popover max-w-[400px]">{PRODUCT_ORIGINS.map(origin => <SelectItem key={origin} value={origin} className="text-xs whitespace-normal">{origin}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  </div>
                </Card>
              ))}
              {xmlProductsToReview.length === 0 && <p className="text-muted-foreground text-center py-4">Nenhum produto para revisar.</p>}
            </div>
          </ScrollArea>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setIsXmlReviewModalOpen(false); setXmlProductsToReview([]); setCurrentNFeFile(null); setCurrentNFeHeaderData(null); }} disabled={isSubmittingXml}>Cancelar</Button>
            <Button onClick={handleSaveReviewedXmlProducts} className="bg-primary hover:bg-primary/90 text-primary-foreground" disabled={isSubmittingXml || xmlProductsToReview.length === 0}>
              {isSubmittingXml ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Salvar ({xmlProductsToReview.filter(p => !allStoreProducts.some(ap => (p.barcode && ap.barcode === p.barcode) || (!p.barcode && p.internalCode && ap.internalCode === p.internalCode))).length} novos) & Registrar NFe
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}

    