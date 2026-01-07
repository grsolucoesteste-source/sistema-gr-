

"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, KeyRound } from "lucide-react";
import type { CompanySettings, FiscalEnvironment } from "@/lib/types";
import { FISCAL_ENVIRONMENTS, BRAZILIAN_STATES } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";

interface NFeSettingsFormProps {
  storeId: string;
}

// Default values for fields managed by this form
const nfeDefaultValues: Pick<CompanySettings, 
  'certificateFileName' | 'estadoEmissorUF' | 'ambiente' | 
  'serieNFe' | 'numeroInicialNFe' | 'serieNFCe' | 
  'numeroInicialNFCe' | 'tokenCSC' | 'idCSC' | 'storeId' | 'focusNfeToken' | 'numeroInicialOS'
> = {
  storeId: "", // will be set by prop
  certificateFileName: "",
  focusNfeToken: "",
  estadoEmissorUF: BRAZILIAN_STATES[0],
  ambiente: FISCAL_ENVIRONMENTS[0],
  serieNFe: 1,
  numeroInicialNFe: 1,
  serieNFCe: 1,
  numeroInicialNFCe: 1,
  numeroInicialOS: 0,
  tokenCSC: "",
  idCSC: "",
};

export function NFeSettingsForm({ storeId }: NFeSettingsFormProps) {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [certificateFile, setCertificateFile] = React.useState<File | null>(null);
  const [certificatePassword, setCertificatePassword] = React.useState<string>("");

  const { control, handleSubmit, reset, setValue } = useForm<CompanySettings>({
    defaultValues: { ...nfeDefaultValues, storeId },
  });

  React.useEffect(() => {
    const fetchSettings = async () => {
      setIsLoading(true);
      try {
        const settingsDocRef = doc(db, "companySettings", storeId);
        const docSnap = await getDoc(settingsDocRef);
        if (docSnap.exists()) {
          const data = docSnap.data() as CompanySettings;
          // Reset with only the fields this form manages
          reset({
            storeId, // Important to keep storeId
            certificateFileName: data.certificateFileName || nfeDefaultValues.certificateFileName,
            focusNfeToken: data.focusNfeToken || nfeDefaultValues.focusNfeToken,
            estadoEmissorUF: data.estadoEmissorUF || nfeDefaultValues.estadoEmissorUF,
            ambiente: data.ambiente || nfeDefaultValues.ambiente,
            serieNFe: data.serieNFe || nfeDefaultValues.serieNFe,
            numeroInicialNFe: data.numeroInicialNFe === undefined ? nfeDefaultValues.numeroInicialNFe : data.numeroInicialNFe,
            serieNFCe: data.serieNFCe || nfeDefaultValues.serieNFCe,
            numeroInicialNFCe: data.numeroInicialNFCe === undefined ? nfeDefaultValues.numeroInicialNFCe : data.numeroInicialNFCe,
            numeroInicialOS: data.numeroInicialOS === undefined ? nfeDefaultValues.numeroInicialOS : data.numeroInicialOS,
            tokenCSC: data.tokenCSC || nfeDefaultValues.tokenCSC,
            idCSC: data.idCSC || nfeDefaultValues.idCSC,
          });
        } else {
          reset({ ...nfeDefaultValues, storeId });
        }
      } catch (error) {
        console.error("Error fetching NFe settings:", error);
        toast({ title: "Erro ao carregar config. NF-e", variant: "destructive" });
        reset({ ...nfeDefaultValues, storeId });
      } finally {
        setIsLoading(false);
      }
    };

    if (storeId) {
      fetchSettings();
    }
  }, [storeId, reset, toast]);

  const onSubmitForm = async (data: CompanySettings) => {
    setIsSubmitting(true);
    try {
      const settingsDocRef = doc(db, "companySettings", storeId);
      
      const nfeDataToSave: Partial<CompanySettings> = {
        storeId, // Ensure storeId is part of the data to save
        certificateFileName: certificateFile ? certificateFile.name : data.certificateFileName,
        focusNfeToken: data.focusNfeToken,
        estadoEmissorUF: data.estadoEmissorUF,
        ambiente: data.ambiente,
        serieNFe: data.serieNFe,
        numeroInicialNFe: data.numeroInicialNFe,
        serieNFCe: data.serieNFCe,
        numeroInicialNFCe: data.numeroInicialNFCe,
        numeroInicialOS: data.numeroInicialOS,
        tokenCSC: data.tokenCSC,
        idCSC: data.idCSC,
        updatedAt: serverTimestamp(),
      };

      const docSnap = await getDoc(settingsDocRef);
      if (!docSnap.exists()) {
        nfeDataToSave.createdAt = serverTimestamp();
      }
      
      await setDoc(settingsDocRef, nfeDataToSave, { merge: true });
      toast({ title: "Configurações NF-e Salvas!", description: "As configurações fiscais foram atualizadas.", className: "bg-emerald-600 text-white" });
    } catch (error) {
      console.error("Error saving NFe settings:", error);
      toast({ title: "Erro ao Salvar", description: "Não foi possível salvar as configurações NF-e.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCertificateFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.name.toLowerCase().endsWith(".pfx")) {
      setCertificateFile(file);
      setValue("certificateFileName", file.name); // Update form state with filename
    } else if (file) {
      toast({ title: "Arquivo Inválido", description: "Selecione um arquivo .pfx.", variant: "destructive" });
      setCertificateFile(null);
      setValue("certificateFileName", "");
      if (e.target) e.target.value = "";
    }
  };

  if (isLoading) {
    return <div className="flex justify-center items-center h-full"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;
  }

  return (
    <form onSubmit={handleSubmit(onSubmitForm)} className="flex flex-col h-full">
      <ScrollArea className="flex-1 min-h-0 p-1 pr-3">
        <div className="space-y-8 p-6">
          {/* API Token */}
          <section>
            <h3 className="text-xl font-semibold mb-4 border-b pb-2 text-primary">Integração da API (Focus NFe)</h3>
            <div className="space-y-1.5">
                <Label htmlFor="focusNfeToken">Token de Produção*</Label>
                <div className="flex items-center gap-2">
                    <KeyRound className="h-5 w-5 text-muted-foreground"/>
                    <Controller
                        name="focusNfeToken"
                        control={control}
                        render={({ field }) => (
                            <Input
                            {...field}
                            id="focusNfeToken"
                            className="bg-input flex-grow font-mono"
                            placeholder="Seu token de produção da Focus NFe"
                            disabled={isSubmitting}
                            />
                        )}
                    />
                </div>
                 <p className="text-xs text-muted-foreground pt-1">Este é o token principal para autenticar suas requisições na API da Focus NFe.</p>
            </div>
          </section>
          
          <Separator />

          {/* Certificado Digital */}
          <section>
            <h3 className="text-xl font-semibold mb-4 border-b pb-2 text-primary">Certificado Digital (A1 - .pfx)</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="certificateFile">Arquivo do Certificado (.pfx)</Label>
                <div className="flex items-center gap-2">
                  <Input id="certificateFile" type="file" accept=".pfx" onChange={handleCertificateFileChange} className="bg-input flex-grow file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20" disabled={isSubmitting} />
                  { (certificateFile?.name || control._getWatch('certificateFileName')) && 
                    <span className="text-sm text-muted-foreground truncate max-w-[150px]" title={certificateFile?.name || control._getWatch('certificateFileName')}>
                        {certificateFile?.name || control._getWatch('certificateFileName')}
                    </span>
                  }
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="certificatePassword">Senha do Certificado</Label>
                <Input id="certificatePassword" type="password" value={certificatePassword} onChange={(e) => setCertificatePassword(e.target.value)} className="bg-input" placeholder="••••••••" disabled={isSubmitting} />
                <p className="text-xs text-muted-foreground">A senha não é salva. É usada apenas para validação (se implementada).</p>
              </div>
            </div>
          </section>

          <Separator />

          {/* Configurações NF-e / NFC-e */}
          <section>
            <h3 className="text-xl font-semibold mb-4 border-b pb-2 text-primary">Configurações Fiscais (NF-e / NFC-e / OS)</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="estadoEmissorUF">UF Emissora*</Label>
                <Controller name="estadoEmissorUF" control={control}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value} disabled={isSubmitting}>
                      <SelectTrigger id="estadoEmissorUF" className="bg-input"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-popover">{BRAZILIAN_STATES.map(st => <SelectItem key={st} value={st}>{st}</SelectItem>)}</SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ambiente">Ambiente de Emissão*</Label>
                <Controller name="ambiente" control={control}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value} disabled={isSubmitting}>
                      <SelectTrigger id="ambiente" className="bg-input"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-popover">{FISCAL_ENVIRONMENTS.map(env => <SelectItem key={env} value={env}>{env}</SelectItem>)}</SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="serieNFe">Série NF-e*</Label>
                <Controller name="serieNFe" control={control} render={({ field }) => <Input {...field} id="serieNFe" className="bg-input" disabled={isSubmitting} />} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="numeroInicialNFe">Próximo Nº NF-e*</Label>
                <Controller name="numeroInicialNFe" control={control} render={({ field }) => <Input {...field} id="numeroInicialNFe" type="number" className="bg-input" disabled={isSubmitting} onChange={e => field.onChange(parseInt(e.target.value, 10) || 0)} />} />
                <p className="text-xs text-muted-foreground">Atualizado automaticamente.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="serieNFCe">Série NFC-e</Label>
                <Controller name="serieNFCe" control={control} render={({ field }) => <Input {...field} id="serieNFCe" className="bg-input" disabled={isSubmitting} />} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="numeroInicialNFCe">Próximo Nº NFC-e</Label>
                <Controller name="numeroInicialNFCe" control={control} render={({ field }) => <Input {...field} id="numeroInicialNFCe" type="number" className="bg-input" disabled={isSubmitting} onChange={e => field.onChange(parseInt(e.target.value, 10) || 0)} />} />
                 <p className="text-xs text-muted-foreground">Atualizado automaticamente.</p>
              </div>
               <div className="space-y-1.5">
                <Label htmlFor="numeroInicialOS">Próximo Nº OS*</Label>
                <Controller name="numeroInicialOS" control={control} render={({ field }) => <Input {...field} id="numeroInicialOS" type="number" className="bg-input" disabled={isSubmitting} onChange={e => field.onChange(parseInt(e.target.value, 10) || 0)} />} />
                 <p className="text-xs text-muted-foreground">Atualizado automaticamente.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tokenCSC">Token CSC (NFC-e)</Label>
                <Controller name="tokenCSC" control={control} render={({ field }) => <Input {...field} id="tokenCSC" className="bg-input" disabled={isSubmitting} />} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="idCSC">ID do CSC (NFC-e)</Label>
                <Controller name="idCSC" control={control} render={({ field }) => <Input {...field} id="idCSC" className="bg-input" disabled={isSubmitting} />} />
              </div>
            </div>
          </section>
        </div>
      </ScrollArea>
      <div className="flex flex-col sm:flex-row justify-end gap-3 p-4 border-t sticky bottom-0 bg-card z-10 shrink-0">
        <Button type="button" variant="outline" onClick={() => console.log("Validar Certificado (placeholder). Senha usada:", certificatePassword)} disabled={isSubmitting || !certificateFile || !certificatePassword}>
          Validar Certificado
        </Button>
        <Button type="button" variant="secondary" onClick={() => console.log("Ativar Emissão NF-e (placeholder)")} disabled={isSubmitting}>
          Ativar Emissão NF-e
        </Button>
        <Button type="submit" className="bg-primary hover:bg-primary/90 text-primary-foreground min-w-[150px]" disabled={isSubmitting || isLoading}>
          {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Salvar Config. NF-e
        </Button>
      </div>
    </form>
  );
}
