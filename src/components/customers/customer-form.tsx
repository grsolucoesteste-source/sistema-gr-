
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Search } from "lucide-react";
import type { Customer, Address, CustomerStatus, CustomerType, BrazilianState } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type CustomerFormData = Omit<Customer, 'id' | 'storeId' | 'createdAt'>;

interface CustomerFormProps {
  initialData?: Partial<CustomerFormData>;
  onSubmit: (data: CustomerFormData) => Promise<void>;
  isSubmitting: boolean;
  submitButtonText: string;
  onCancel?: () => void;
  showCancelButton?: boolean;
}

// Helper to ensure address object is always fully formed with strings
const forceAddress = (address: Partial<Address> | undefined): Address => {
  return {
    street: address?.street || "",
    number: address?.number || "",
    complement: address?.complement || "",
    neighborhood: address?.neighborhood || "",
    city: address?.city || "",
    state: address?.state || "SP",
    zipCode: address?.zipCode || "",
    country: address?.country || "Brasil",
    addressType: address?.addressType || "Residencial",
    referencePoint: address?.referencePoint || "",
  };
};

const defaultInitialData: Partial<CustomerFormData> = {
  name: "",
  phone: "",
  customerType: "Pessoa Física",
  cpf: "",
  cnpj: "",
  email: "",
  birthDate: "",
  status: "Ativo",
  municipalRegistration: "",
  stateRegistration: "",
  address: forceAddress(undefined), // Use helper for default
};

const addressTypes = ["Residencial", "Comercial", "Cobrança", "Entrega", "Outro"];
const BRAZILIAN_STATES: BrazilianState[] = [
    "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", 
    "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", 
    "SP", "SE", "TO"
];

interface ViaCepResponse {
  cep: string;
  logradouro: string;
  complemento: string;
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
  situacao_cadastral?: string;
  descricao_situacao_cadastral?: string;
  erro?: any;
}


export function CustomerForm({
  initialData: propInitialData,
  onSubmit,
  isSubmitting,
  submitButtonText,
  onCancel,
  showCancelButton = true,
}: CustomerFormProps) {
    const initialFormData = React.useMemo(() => ({
        ...defaultInitialData,
        ...propInitialData,
        address: forceAddress(propInitialData?.address), // Use helper here too
    }), [propInitialData]);

  const [formData, setFormData] = React.useState<Partial<CustomerFormData>>(initialFormData);
  const [isCepLoading, setIsCepLoading] = React.useState(false);
  const [isCnpjLoading, setIsCnpjLoading] = React.useState(false);
  const { toast } = useToast();

  React.useEffect(() => {
    setFormData(initialFormData);
  }, [initialFormData]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    if (name.startsWith("address.")) {
      const addressField = name.split(".")[1] as keyof Address;
      setFormData(prev => ({
        ...prev,
        address: {
          ...(prev?.address || forceAddress(undefined)),
          [addressField]: value,
        },
      }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };
  
  const handleSelectChange = (name: string, value: string) => {
    if (name.startsWith("address.")) {
      const addressField = name.split(".")[1] as keyof Address;
      setFormData(prev => ({
        ...prev,
        address: {
          ...(prev?.address || forceAddress(undefined)),
          [addressField]: value,
        },
      }));
    } else {
        setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleCustomerTypeChange = (value: CustomerType) => {
    setFormData(prev => ({
      ...prev,
      customerType: value,
      cpf: value === "Pessoa Física" ? prev.cpf : "",
      cnpj: value === "Pessoa Jurídica" ? prev.cnpj : "",
      birthDate: value === "Pessoa Física" ? prev.birthDate : "",
      municipalRegistration: value === "Pessoa Jurídica" ? prev.municipalRegistration : "",
      stateRegistration: value === "Pessoa Jurídica" ? prev.stateRegistration : "",
    }));
  };

  const handleCepLookup = async (cepValue?: string) => {
    const cep = cepValue || formData.address?.zipCode || "";
    const cleanedCep = cep.replace(/\D/g, "");

    if (cleanedCep.length !== 8) {
      if (cleanedCep.length > 0) {
        toast({ title: "CEP Inválido", description: "O CEP deve conter 8 dígitos.", variant: "destructive" });
      }
      return;
    }

    setIsCepLoading(true);
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cleanedCep}/json/`);
      if (!response.ok) {
        throw new Error('Falha ao buscar CEP.');
      }
      const data: ViaCepResponse = await response.json();

      if (data.erro) {
        toast({ title: "CEP Não Encontrado", description: "Verifique o CEP digitado.", variant: "destructive" });
        setFormData(prev => ({
          ...prev,
          address: forceAddress({
            ...(prev.address || {}),
            street: "",
            neighborhood: "",
            city: "",
            state: "SP",
          })
        }))
      } else {
        setFormData(prev => ({
          ...prev,
          address: forceAddress({
            ...(prev.address || {}),
            zipCode: data.cep?.replace(/\D/g, "") || prev.address?.zipCode,
            street: data.logradouro || "",
            neighborhood: data.bairro || "",
            city: data.localidade || "",
            state: (data.uf as BrazilianState) || "SP",
            country: "Brasil", 
          }),
        }));
        toast({ title: "Endereço preenchido!", description: "Os campos de endereço foram atualizados via CEP." });
      }
    } catch (error) {
      toast({ title: "Erro na Consulta de CEP", description: "Não foi possível buscar o CEP. Tente novamente.", variant: "destructive" });
    } finally {
      setIsCepLoading(false);
    }
  };

  const handleCnpjLookup = async (cnpjValue?: string) => {
    const cnpj = cnpjValue || formData.cnpj || "";
    const cleanedCnpj = cnpj.replace(/\D/g, "");

    if (cleanedCnpj.length !== 14) {
        if(cleanedCnpj.length > 0){
            toast({ title: "CNPJ Inválido", description: "O CNPJ deve conter 14 dígitos numéricos.", variant: "destructive" });
        }
      return;
    }

    setIsCnpjLoading(true);
    try {
      const response = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cleanedCnpj}`);
      if (!response.ok) {
        if (response.status === 404) {
           toast({ title: "CNPJ Não Encontrado", description: "O CNPJ informado não foi encontrado.", variant: "destructive" });
        } else {
          throw new Error(`Falha ao buscar CNPJ: ${response.statusText}`);
        }
        return; // Exit if not OK
      }
      const data: BrasilApiCnpjResponse = await response.json();

      if (data.erro || !data.razao_social) { // Check for specific error or missing key data
        toast({ title: "CNPJ Não Encontrado", description: "Não foram encontrados dados para o CNPJ informado.", variant: "destructive" });
      } else {
        setFormData(prev => ({
          ...prev,
          name: data.razao_social || prev.name,
          status: data.situacao_cadastral === "ATIVA" ? "Ativo" : "Inativo",
          address: forceAddress({
            ...(prev.address || {}),
            street: data.logradouro || prev.address?.street || "",
            number: data.numero || prev.address?.number || "",
            complement: data.complemento || prev.address?.complement || "",
            neighborhood: data.bairro || prev.address?.neighborhood || "",
            city: data.municipio || prev.address?.city || "",
            state: (data.uf as BrazilianState) || prev.address?.state || "SP",
            zipCode: data.cep?.replace(/\D/g, "") || prev.address?.zipCode || "",
            country: "Brasil",
          }),
        }));
        toast({ title: "Dados do CNPJ preenchidos!", description: "Os campos foram atualizados com base no CNPJ." });
      }
    } catch (error) {
      toast({ title: "Erro na Consulta de CNPJ", description: "Não foi possível buscar o CNPJ. Tente novamente.", variant: "destructive" });
    } finally {
      setIsCnpjLoading(false);
    }
  };


  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const requiredFieldsToast = (field: string) => {
      toast({ title: "Campo Obrigatório", description: `O campo "${field}" é obrigatório.`, variant: "destructive" });
    }

    if (!formData.name?.trim()) { requiredFieldsToast("Nome Completo/Razão Social"); return; }
    if (formData.customerType === "Pessoa Física") {
      if (!formData.cpf?.trim()) { requiredFieldsToast("CPF"); return; }
    } else if (formData.customerType === "Pessoa Jurídica") {
      if (!formData.cnpj?.trim()) { requiredFieldsToast("CNPJ"); return; }
    }
    
    const customerDataToSubmit: CustomerFormData = {
      name: formData.name || "Novo Cliente",
      phone: formData.phone || "",
      customerType: formData.customerType || "Pessoa Física",
      cpf: formData.customerType === "Pessoa Física" ? formData.cpf || "" : "",
      cnpj: formData.customerType === "Pessoa Jurídica" ? formData.cnpj?.replace(/\D/g, "") || "" : "",
      email: formData.email || "",
      birthDate: formData.customerType === "Pessoa Física" ? formData.birthDate || "" : "",
      status: formData.status || "Ativo",
      municipalRegistration: formData.customerType === "Pessoa Jurídica" ? formData.municipalRegistration || "" : "",
      stateRegistration: formData.customerType === "Pessoa Jurídica" ? formData.stateRegistration || "" : "",
      address: forceAddress(formData.address),
    };
    onSubmit(customerDataToSubmit);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col h-full">
      <Tabs defaultValue="dadosPessoais" className="w-full flex-1 flex flex-col min-h-0">
        <TabsList className="grid w-full grid-cols-2 shrink-0 mb-2 bg-card">
          <TabsTrigger value="dadosPessoais">Dados Pessoais</TabsTrigger>
          <TabsTrigger value="endereco">Endereço</TabsTrigger>
        </TabsList>

        <TabsContent value="dadosPessoais"  className="flex-1 overflow-y-auto p-6 pb-[92px]">
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-5">
              <div className="space-y-1.5 lg:col-span-2">
                <Label htmlFor="name">Nome Completo / Razão Social*</Label>
                <Input id="name" name="name" value={formData.name || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting || isCnpjLoading} />
              </div>

              <div className="space-y-1.5">
                  <Label htmlFor="customerType">Tipo de Cliente*</Label>
                  <Select
                      value={formData.customerType}
                      onValueChange={handleCustomerTypeChange}
                      disabled={isSubmitting || isCnpjLoading}
                  >
                      <SelectTrigger id="customerType" className="bg-input">
                        <SelectValue placeholder="Selecione o tipo" />
                      </SelectTrigger>
                      <SelectContent className="bg-popover">
                      <SelectItem value="Pessoa Física">Pessoa Física</SelectItem>
                      <SelectItem value="Pessoa Jurídica">Pessoa Jurídica</SelectItem>
                      </SelectContent>
                  </Select>
              </div>

              {formData.customerType === "Pessoa Física" && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="cpf">CPF*</Label>
                    <Input id="cpf" name="cpf" value={formData.cpf || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
                  </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="birthDate">Data de Nascimento</Label>
                      <Input id="birthDate" name="birthDate" type="date" value={formData.birthDate || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
                  </div>
                </>
              )}

              {formData.customerType === "Pessoa Jurídica" && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="cnpj">CNPJ*</Label>
                      <div className="flex items-center gap-2">
                          <Input 
                              id="cnpj" 
                              name="cnpj" 
                              value={formData.cnpj || ""} 
                              onChange={handleInputChange} 
                              className="bg-input flex-grow" 
                              disabled={isSubmitting || isCnpjLoading}
                              maxLength={18} // 00.000.000/0000-00
                              onBlur={(e) => handleCnpjLookup(e.target.value)}
                              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCnpjLookup((e.target as HTMLInputElement).value); } }}
                          />
                          <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              onClick={() => handleCnpjLookup(formData.cnpj)}
                              disabled={isSubmitting || isCnpjLoading}
                              className="h-10 w-10 shrink-0"
                              >
                              {isCnpjLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
                          </Button>
                      </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="stateRegistration">Inscrição Estadual</Label>
                    <Input id="stateRegistration" name="stateRegistration" value={formData.stateRegistration || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting || isCnpjLoading} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="municipalRegistration">Inscrição Municipal</Label>
                    <Input id="municipalRegistration" name="municipalRegistration" value={formData.municipalRegistration || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting || isCnpjLoading} />
                  </div>
                </>
              )}
              
              <div className="space-y-1.5">
                <Label htmlFor="phone">Telefone</Label>
                <Input id="phone" name="phone" type="tel" value={formData.phone || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting || isCnpjLoading} />
              </div>
              
              <div className="space-y-1.5">
                  <Label htmlFor="status">Situação Cadastral*</Label>
                  <Select
                      value={formData.status}
                      onValueChange={(value) => handleSelectChange("status", value as CustomerStatus)}
                      disabled={isSubmitting || isCnpjLoading}
                  >
                      <SelectTrigger id="status" className="bg-input">
                      <SelectValue placeholder="Selecione a situação" />
                      </SelectTrigger>
                      <SelectContent className="bg-popover">
                      <SelectItem value="Ativo">Ativo</SelectItem>
                      <SelectItem value="Inativo">Inativo</SelectItem>
                      </SelectContent>
                  </Select>
              </div>
              <div className="space-y-1.5 lg:col-span-2">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" name="email" type="email" value={formData.email || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting || isCnpjLoading} />
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="endereco" className="flex-1 overflow-y-auto p-6 pb-[92px]">
          <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                  <div className="space-y-1.5 md:col-span-1">
                      <Label htmlFor="address.zipCode">CEP</Label>
                      <div className="flex items-center gap-2">
                          <Input
                          id="address.zipCode"
                          name="address.zipCode"
                          value={formData.address?.zipCode || ""}
                          onChange={handleInputChange}
                          onBlur={(e) => handleCepLookup(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCepLookup((e.target as HTMLInputElement).value); } }}
                          className="bg-input flex-grow"
                          disabled={isSubmitting || isCepLoading || isCnpjLoading}
                          maxLength={9}
                          />
                          <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => handleCepLookup(formData.address?.zipCode)}
                          disabled={isSubmitting || isCepLoading || isCnpjLoading}
                          className="h-10 w-10 shrink-0"
                          >
                          {isCepLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
                          </Button>
                      </div>
                  </div>

                  <div className="space-y-1.5 md:col-span-1">
                      <Label htmlFor="address.addressType">Tipo de Endereço</Label>
                      <Select
                          value={formData.address?.addressType || ""}
                          onValueChange={(value) => handleSelectChange("address.addressType", value)}
                          disabled={isSubmitting || isCnpjLoading}
                      >
                          <SelectTrigger id="address.addressType" className="bg-input">
                              <SelectValue placeholder="Selecione o tipo" />
                          </SelectTrigger>
                          <SelectContent className="bg-popover">
                          {addressTypes.map(type => (
                              <SelectItem key={type} value={type}>{type}</SelectItem>
                          ))}
                          </SelectContent>
                      </Select>
                  </div>
                  
                  <div className="space-y-1.5">
                      <Label htmlFor="address.street">Logradouro</Label>
                      <Input id="address.street" name="address.street" value={formData.address?.street || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting || isCepLoading || isCnpjLoading} />
                  </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="address.city">Cidade</Label>
                      <Input id="address.city" name="address.city" value={formData.address?.city || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting || isCepLoading || isCnpjLoading} />
                  </div>
                  <div className="space-y-1.5">
                      <Label htmlFor="address.number">Número</Label>
                      <Input id="address.number" name="address.number" value={formData.address?.number || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting || isCnpjLoading} />
                  </div>
                  <div className="space-y-1.5">
                      <Label htmlFor="address.complement">Complemento</Label>
                      <Input id="address.complement" name="address.complement" value={formData.address?.complement || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting || isCnpjLoading} />
                  </div>
                  <div className="space-y-1.5">
                      <Label htmlFor="address.referencePoint">Ponto de Referência</Label>
                      <Input id="address.referencePoint" name="address.referencePoint" value={formData.address?.referencePoint || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting || isCnpjLoading}/>
                  </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="address.neighborhood">Bairro</Label>
                      <Input id="address.neighborhood" name="address.neighborhood" value={formData.address?.neighborhood || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting || isCepLoading || isCnpjLoading} />
                  </div>
                  <div className="space-y-1.5">
                      <Label htmlFor="address.state">Estado (UF)</Label>
                        <Select
                          value={formData.address?.state || ""}
                          onValueChange={(value) => handleSelectChange("address.state", value)}
                          disabled={isSubmitting || isCepLoading || isCnpjLoading}
                      >
                          <SelectTrigger id="address.state" className="bg-input">
                              <SelectValue placeholder="Selecione o estado" />
                          </SelectTrigger>
                          <SelectContent className="bg-popover">
                          {BRAZILIAN_STATES.map(state => (
                              <SelectItem key={state} value={state}>{state}</SelectItem>
                          ))}
                          </SelectContent>
                      </Select>
                  </div>
                  <div className="space-y-1.5">
                      <Label htmlFor="address.country">País</Label>
                      <Input id="address.country" name="address.country" value={formData.address?.country || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting || isCepLoading || isCnpjLoading} />
                  </div>
              </div>
          </div>
        </TabsContent>
      </Tabs>
      
      <div className="flex justify-end gap-2 p-4 border-t sticky bottom-0 bg-card z-10 shrink-0">
        {showCancelButton && onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting || isCnpjLoading} className="px-6 py-3 text-base">
            Cancelar
          </Button>
        )}
        <Button type="submit" className="bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-3 text-base" disabled={isSubmitting || isCepLoading || isCnpjLoading}>
          {isSubmitting || isCnpjLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          {submitButtonText}
        </Button>
      </div>
    </form>
  );
}

