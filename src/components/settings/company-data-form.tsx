
"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Search, UploadCloud } from "lucide-react";
import type { CompanySettings, TaxRegime } from "@/lib/types";
import { TAX_REGIMES, BRAZILIAN_STATES } from "@/lib/types";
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
import { db, storage } from "@/lib/firebase"; // Added storage
import { doc, getDoc, setDoc, serverTimestamp, Timestamp } from "firebase/firestore";
import { ref as storageRef, uploadBytesResumable, getDownloadURL, deleteObject } from "firebase/storage"; // Storage functions
import Image from "next/image";
import { LOGO_URL as FALLBACK_LOGO_URL } from "@/lib/constants"; // Fallback logo

interface CompanyDataFormProps {
  storeId: string;
}

interface ViaCepResponse {
  cep: string;
  logradouro: string;
  bairro: string;
  localidade: string;
  uf: string;
  erro?: boolean;
}

interface BrasilApiCnpjResponse {
  cnpj: string;
  razao_social: string;
  nome_fantasia?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  municipio?: string;
  uf?: string;
  cep?: string;
  ddd_telefone_1?: string;
  email?: string;
}


const companyDefaultValues: Pick<CompanySettings, 
  'razaoSocial' | 'nomeFantasia' | 'cnpj' | 'inscricaoEstadual' | 'inscricaoMunicipal' | 
  'cnae' | 'regimeTributario' | 'emailFiscal' | 'telefoneFiscal' | 
  'cep' | 'logradouro' | 'numero' | 'complemento' | 'bairro' | 'cidade' | 'uf' | 'storeId' | 'logoUrl'
> = {
  storeId: "", 
  logoUrl: "",
  razaoSocial: "",
  nomeFantasia: "",
  cnpj: "",
  inscricaoEstadual: "",
  inscricaoMunicipal: "",
  cnae: "",
  regimeTributario: TAX_REGIMES[0],
  emailFiscal: "",
  telefoneFiscal: "",
  cep: "",
  logradouro: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  uf: BRAZILIAN_STATES[0],
};


export function CompanyDataForm({ storeId }: CompanyDataFormProps) {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isCepLoading, setIsCepLoading] = React.useState(false);
  const [isCnpjLoading, setIsCnpjLoading] = React.useState(false);


  const [logoFile, setLogoFile] = React.useState<File | null>(null);
  const [logoPreview, setLogoPreview] = React.useState<string | null>(FALLBACK_LOGO_URL);
  const [logoUploadProgress, setLogoUploadProgress] = React.useState<number>(0);
  const [currentLogoUrl, setCurrentLogoUrl] = React.useState<string | undefined>(undefined);


  const { control, handleSubmit, reset, setValue, watch, getValues } = useForm<CompanySettings>({
    defaultValues: { ...companyDefaultValues, storeId },
  });
  
  const watchedCep = watch("cep");
  const watchedLogoUrl = watch("logoUrl");

  React.useEffect(() => {
    setLogoPreview(watchedLogoUrl || FALLBACK_LOGO_URL);
    setCurrentLogoUrl(watchedLogoUrl);
  }, [watchedLogoUrl]);


  React.useEffect(() => {
    const fetchSettings = async () => {
      setIsLoading(true);
      try {
        const settingsDocRef = doc(db, "companySettings", storeId);
        const docSnap = await getDoc(settingsDocRef);
        if (docSnap.exists()) {
          const data = docSnap.data() as CompanySettings;
          reset({ 
            ...companyDefaultValues, 
            ...data, 
            storeId,
            logoUrl: data.logoUrl || "",
            // Exclude NFe/Cert fields that are not part of this form's responsibility
            certificateFileName: undefined,
            estadoEmissorUF: data.estadoEmissorUF || BRAZILIAN_STATES[0],
            ambiente: data.ambiente || undefined,
            serieNFe: data.serieNFe || undefined,
            numeroInicialNFe: data.numeroInicialNFe === undefined ? 1 : data.numeroInicialNFe,
            serieNFCe: data.serieNFCe || undefined,
            numeroInicialNFCe: data.numeroInicialNFCe === undefined ? 1 : data.numeroInicialNFCe,
            tokenCSC: data.tokenCSC || undefined,
            idCSC: data.idCSC || undefined,
          });
          setCurrentLogoUrl(data.logoUrl);
          setLogoPreview(data.logoUrl || FALLBACK_LOGO_URL);
        } else {
          reset({ ...companyDefaultValues, storeId });
          setCurrentLogoUrl(undefined);
          setLogoPreview(FALLBACK_LOGO_URL);
        }
      } catch (error) {
        console.error("Error fetching company settings:", error);
        toast({ title: "Erro ao carregar dados da empresa", variant: "destructive" });
        reset({ ...companyDefaultValues, storeId });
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
    setLogoUploadProgress(0);
    let finalLogoUrl = currentLogoUrl || "";

    try {
      if (logoFile) {
        const fileExtension = logoFile.name.split('.').pop();
        const logoRefPath = `store_logos/${storeId}/logo_${Date.now()}.${fileExtension}`;
        const logoSRef = storageRef(storage, logoRefPath);
        const uploadTask = uploadBytesResumable(logoSRef, logoFile);

        finalLogoUrl = await new Promise<string>((resolve, reject) => {
          uploadTask.on('state_changed',
            (snapshot) => setLogoUploadProgress((snapshot.bytesTransferred / snapshot.totalBytes) * 100),
            (error) => {
              console.error("Logo upload error:", error);
              toast({ title: "Erro no Upload do Logo", variant: "destructive" });
              reject(error);
            },
            async () => {
              try {
                const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                // Delete old logo if it exists and is different from new one and not a placeholder
                if (currentLogoUrl && currentLogoUrl !== FALLBACK_LOGO_URL && currentLogoUrl !== downloadURL) {
                    try { await deleteObject(storageRef(storage, currentLogoUrl)); } 
                    catch (e) { console.warn("Old logo deletion failed:", e); }
                }
                resolve(downloadURL);
              } catch (urlError) { reject(urlError); }
            }
          );
        });
      }
      
      const settingsDocRef = doc(db, "companySettings", storeId);
      const companyDataToSave: Partial<CompanySettings> = {
        ...data, // includes all form fields
        storeId,
        logoUrl: finalLogoUrl,
        updatedAt: serverTimestamp(),
      };
      
      // Remove NFe specific fields and timestamps if they were accidentally included from a full 'data' spread
      // This form only manages company data and logo
      const fieldsThisFormManages: (keyof CompanySettings)[] = [
        'storeId', 'logoUrl', 'razaoSocial', 'nomeFantasia', 'cnpj', 'inscricaoEstadual', 
        'inscricaoMunicipal', 'cnae', 'regimeTributario', 'emailFiscal', 'telefoneFiscal', 
        'cep', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf', 'updatedAt'
      ];
      
      Object.keys(companyDataToSave).forEach(key => {
        if (!fieldsThisFormManages.includes(key as keyof CompanySettings)) {
            delete companyDataToSave[key as keyof CompanySettings];
        }
      });


      const docSnap = await getDoc(settingsDocRef);
      if (!docSnap.exists()) {
        companyDataToSave.createdAt = serverTimestamp();
      }

      await setDoc(settingsDocRef, companyDataToSave, { merge: true });
      toast({ title: "Dados da Empresa Salvos!", description: "As informações da empresa foram atualizadas.", className: "bg-emerald-600 text-white"});
      setCurrentLogoUrl(finalLogoUrl);
      setLogoFile(null); // Reset file input after successful upload
    } catch (error) {
      console.error("Error saving company data:", error);
      toast({ title: "Erro ao Salvar", description: "Não foi possível salvar os dados da empresa.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
      setLogoUploadProgress(0);
    }
  };
  
  const handleCepLookup = async (cepValue?: string) => {
    const cep = cepValue || watchedCep || "";
    const cleanedCep = cep.replace(/\D/g, "");

    if (cleanedCep.length !== 8) {
      if (cleanedCep.length > 0) toast({ title: "CEP Inválido", description: "O CEP deve conter 8 dígitos.", variant: "destructive" });
      return;
    }
    setIsCepLoading(true);
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cleanedCep}/json/`);
      if (!response.ok) throw new Error('Falha ao buscar CEP.');
      const data: ViaCepResponse = await response.json();
      if (data.erro) {
        toast({ title: "CEP Não Encontrado", variant: "destructive" });
        setValue("logradouro", ""); setValue("bairro", ""); setValue("cidade", ""); setValue("uf", BRAZILIAN_STATES[0]);
      } else {
        setValue("logradouro", data.logradouro || "");
        setValue("bairro", data.bairro || "");
        setValue("cidade", data.localidade || "");
        setValue("uf", (BRAZILIAN_STATES.find(s => s === data.uf) || BRAZILIAN_STATES[0]) as typeof BRAZILIAN_STATES[number]);
        toast({ title: "Endereço preenchido via CEP!" });
      }
    } catch (error) {
      toast({ title: "Erro na Consulta de CEP", variant: "destructive" });
    } finally {
      setIsCepLoading(false);
    }
  };

  const handleCnpjLookup = async (cnpjValue?: string) => {
    const cnpj = cnpjValue || getValues("cnpj") || "";
    const cleanedCnpj = cnpj.replace(/\D/g, "");

    if (cleanedCnpj.length !== 14) {
      if(cleanedCnpj.length > 0) {
        toast({ title: "CNPJ Inválido", description: "O CNPJ deve conter 14 dígitos.", variant: "destructive" });
      }
      return;
    }

    setIsCnpjLoading(true);
    try {
      const response = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cleanedCnpj}`);
      
      if (response.status === 404) {
          toast({ title: "CNPJ Não Encontrado", description: `O CNPJ ${cleanedCnpj} não foi encontrado.`, variant: "destructive" });
          return;
      }
      if (!response.ok) {
        throw new Error(`Erro na API: ${response.statusText}`);
      }

      const data: BrasilApiCnpjResponse = await response.json();

      setValue("razaoSocial", data.razao_social || getValues("razaoSocial"));
      setValue("nomeFantasia", data.nome_fantasia || data.razao_social || getValues("nomeFantasia"));
      setValue("logradouro", data.logradouro || "");
      setValue("numero", data.numero || "");
      setValue("complemento", data.complemento || "");
      setValue("bairro", data.bairro || "");
      setValue("cidade", data.municipio || "");
      setValue("uf", (BRAZILIAN_STATES.find(s => s === data.uf) || getValues("uf")) as typeof BRAZILIAN_STATES[number]);
      setValue("cep", data.cep?.replace(/\D/g, "") || "");
      setValue("telefoneFiscal", data.ddd_telefone_1 || getValues("telefoneFiscal"));
      setValue("emailFiscal", data.email?.toLowerCase() || getValues("emailFiscal"));

      toast({ title: "Dados do CNPJ preenchidos!", description: "Verifique as informações e complete o restante." });
    } catch (error) {
      console.error("Error looking up CNPJ:", error);
      toast({ title: "Erro na Consulta de CNPJ", description: "Não foi possível buscar o CNPJ. Tente novamente.", variant: "destructive" });
    } finally {
      setIsCnpjLoading(false);
    }
  };


  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) { // Max 2MB
        toast({ title: "Arquivo Muito Grande", description: "O logo deve ter no máximo 2MB.", variant: "destructive"});
        e.target.value = ""; // Clear the input
        return;
      }
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
        toast({ title: "Formato Inválido", description: "Apenas JPG, PNG, WEBP ou GIF são permitidos.", variant: "destructive"});
        e.target.value = ""; // Clear the input
        return;
      }
      setLogoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setLogoPreview(reader.result as string);
      reader.readAsDataURL(file);
    } else {
      setLogoFile(null);
      setLogoPreview(currentLogoUrl || FALLBACK_LOGO_URL);
    }
  };


  if (isLoading) {
    return <div className="flex justify-center items-center h-full"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;
  }

  return (
    <form onSubmit={handleSubmit(onSubmitForm)} className="flex flex-col h-full">
      <ScrollArea className="flex-1 min-h-0 p-1 pr-3">
        <div className="space-y-8 p-6">
          {/* Logo da Empresa */}
          <section>
            <h3 className="text-xl font-semibold mb-4 border-b pb-2 text-primary">Logo da Loja</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-4 items-center">
              <div className="md:col-span-1 space-y-2 flex flex-col items-center">
                  <Image
                    src={logoPreview || FALLBACK_LOGO_URL}
                    alt="Logo da Loja"
                    width={150}
                    height={150}
                    className="rounded-md border object-contain aspect-square bg-muted"
                    data-ai-hint="store logo"
                  />
                  {isSubmitting && logoUploadProgress > 0 && logoUploadProgress < 100 && (
                    <div className="w-full bg-muted rounded-full h-2.5 mt-2">
                        <div className="bg-primary h-2.5 rounded-full" style={{ width: `${logoUploadProgress}%` }}></div>
                        <p className="text-xs text-center mt-1">{Math.round(logoUploadProgress)}%</p>
                    </div>
                  )}
              </div>
              <div className="md:col-span-2 space-y-1.5">
                  <Label htmlFor="logoFile">Selecionar Novo Logo</Label>
                  <Input 
                    id="logoFile" 
                    type="file" 
                    accept="image/png, image/jpeg, image/webp, image/gif" 
                    onChange={handleLogoFileChange} 
                    className="bg-input file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20" 
                    disabled={isSubmitting}
                  />
                  <p className="text-xs text-muted-foreground">Tamanho máx: 2MB. Formatos: PNG, JPG, WEBP, GIF.</p>
                  <p className="text-xs text-muted-foreground">Dica: Para melhor visualização, use logos com fundo transparente (PNG) ou quadrados.</p>
              </div>
            </div>
          </section>

          <Separator/>

          {/* Dados Básicos da Empresa */}
          <section>
            <h3 className="text-xl font-semibold mb-4 border-b pb-2 text-primary">Dados Básicos</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
               <div className="space-y-1.5">
                <Label htmlFor="cnpj">CNPJ*</Label>
                 <div className="flex items-center gap-2">
                    <Controller
                    name="cnpj"
                    control={control}
                    render={({ field }) => (
                        <Input
                        {...field}
                        id="cnpj"
                        className="bg-input flex-grow"
                        disabled={isSubmitting || isCnpjLoading}
                        onBlur={(e) => handleCnpjLookup(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCnpjLookup((e.target as HTMLInputElement).value); } }}
                        />
                    )}
                    />
                    <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => handleCnpjLookup(getValues("cnpj"))}
                    disabled={isSubmitting || isCnpjLoading}
                    className="h-10 w-10 shrink-0"
                    >
                    {isCnpjLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
                    </Button>
                </div>
              </div>
              <div className="md:col-span-1 space-y-1.5">
                <Label htmlFor="razaoSocial">Razão Social*</Label>
                <Controller name="razaoSocial" control={control} render={({ field }) => <Input {...field} id="razaoSocial" className="bg-input" disabled={isSubmitting || isCnpjLoading} />} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nomeFantasia">Nome Fantasia</Label>
                <Controller name="nomeFantasia" control={control} render={({ field }) => <Input {...field} id="nomeFantasia" className="bg-input" disabled={isSubmitting || isCnpjLoading} />} />
              </div>
             
              <div className="space-y-1.5">
                <Label htmlFor="inscricaoEstadual">Inscrição Estadual</Label>
                <Controller name="inscricaoEstadual" control={control} render={({ field }) => <Input {...field} id="inscricaoEstadual" className="bg-input" disabled={isSubmitting} />} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inscricaoMunicipal">Inscrição Municipal</Label>
                <Controller name="inscricaoMunicipal" control={control} render={({ field }) => <Input {...field} id="inscricaoMunicipal" className="bg-input" disabled={isSubmitting} />} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cnae">CNAE</Label>
                <Controller name="cnae" control={control} render={({ field }) => <Input {...field} id="cnae" className="bg-input" disabled={isSubmitting} />} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="regimeTributario">Regime Tributário*</Label>
                <Controller
                  name="regimeTributario"
                  control={control}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value || TAX_REGIMES[0]} disabled={isSubmitting}>
                      <SelectTrigger id="regimeTributario" className="bg-input"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-popover">{TAX_REGIMES.map(rt => <SelectItem key={rt} value={rt}>{rt}</SelectItem>)}</SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>
          </section>

          <Separator />

          {/* Contato Fiscal */}
          <section>
            <h3 className="text-xl font-semibold mb-4 border-b pb-2 text-primary">Contato Fiscal</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="emailFiscal">E-mail Fiscal*</Label>
                <Controller name="emailFiscal" control={control} render={({ field }) => <Input {...field} id="emailFiscal" type="email" className="bg-input" disabled={isSubmitting || isCnpjLoading} />} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="telefoneFiscal">Telefone</Label>
                <Controller name="telefoneFiscal" control={control} render={({ field }) => <Input {...field} id="telefoneFiscal" type="tel" className="bg-input" disabled={isSubmitting || isCnpjLoading} />} />
              </div>
            </div>
          </section>

          <Separator />

          {/* Endereço */}
          <section>
            <h3 className="text-xl font-semibold mb-4 border-b pb-2 text-primary">Endereço</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-4">
              <div className="md:col-span-1 space-y-1.5">
                <Label htmlFor="cep">CEP*</Label>
                <div className="flex items-center gap-2">
                    <Controller name="cep" control={control} render={({ field }) => <Input {...field} id="cep" className="bg-input flex-grow" disabled={isSubmitting || isCepLoading || isCnpjLoading} maxLength={9} onBlur={(e) => handleCepLookup(e.target.value)} />} />
                    <Button type="button" variant="outline" size="icon" onClick={() => handleCepLookup(watchedCep)} disabled={isSubmitting || isCepLoading || isCnpjLoading} className="h-10 w-10 shrink-0">
                        {isCepLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
                    </Button>
                </div>
              </div>
              <div className="md:col-span-2 space-y-1.5">
                <Label htmlFor="logradouro">Logradouro*</Label>
                <Controller name="logradouro" control={control} render={({ field }) => <Input {...field} id="logradouro" className="bg-input" disabled={isSubmitting || isCepLoading || isCnpjLoading} />} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="numero">Número*</Label>
                <Controller name="numero" control={control} render={({ field }) => <Input {...field} id="numero" className="bg-input" disabled={isSubmitting || isCnpjLoading} />} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="complemento">Complemento</Label>
                <Controller name="complemento" control={control} render={({ field }) => <Input {...field} id="complemento" className="bg-input" disabled={isSubmitting || isCnpjLoading} />} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bairro">Bairro*</Label>
                <Controller name="bairro" control={control} render={({ field }) => <Input {...field} id="bairro" className="bg-input" disabled={isSubmitting || isCepLoading || isCnpjLoading} />} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cidade">Cidade*</Label>
                <Controller name="cidade" control={control} render={({ field }) => <Input {...field} id="cidade" className="bg-input" disabled={isSubmitting || isCepLoading || isCnpjLoading} />} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="uf">Estado (UF)*</Label>
                 <Controller
                    name="uf" control={control}
                    render={({ field }) => (
                        <Select onValueChange={field.onChange} value={field.value || BRAZILIAN_STATES[0]} disabled={isSubmitting || isCepLoading || isCnpjLoading}>
                        <SelectTrigger id="uf" className="bg-input"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-popover">{BRAZILIAN_STATES.map(st => <SelectItem key={st} value={st}>{st}</SelectItem>)}</SelectContent>
                        </Select>
                    )}
                />
              </div>
            </div>
          </section>
        </div>
      </ScrollArea>
      <div className="flex justify-end gap-3 p-4 border-t sticky bottom-0 bg-card z-10 shrink-0">
        <Button type="submit" className="bg-primary hover:bg-primary/90 text-primary-foreground min-w-[150px]" disabled={isSubmitting || isLoading || isCnpjLoading || isCepLoading}>
          {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Salvar Dados
        </Button>
      </div>
    </form>
  );
}

