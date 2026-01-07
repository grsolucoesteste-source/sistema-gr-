
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Search } from "lucide-react";
import type { Employee, EmployeeStatus, EmployeeRole, ContractType, Address, PermissionModuleKey, BrazilianState } from "@/lib/types";
import { PERMISSION_MODULES } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";

type EmployeeFormData = Omit<Employee, 'id' | 'storeId' | 'createdAt'>;

interface EmployeeFormProps {
  initialData?: Partial<EmployeeFormData>;
  onSubmit: (data: EmployeeFormData) => Promise<void>;
  isSubmitting: boolean;
  submitButtonText: string;
  onCancel?: () => void;
  showCancelButton?: boolean;
}

const employeeRoles: EmployeeRole[] = ["Gerente", "Vendedor", "Técnico", "Caixa", "Personalizado"];
const employeeStatuses: EmployeeStatus[] = ["Ativo", "Inativo", "Afastado"];
const contractTypes: ContractType[] = ["CLT", "PJ", "Temporário", "Estagiário", "Outro"];
const BRAZILIAN_STATES: BrazilianState[] = [
    "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", 
    "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", 
    "SP", "SE", "TO"
];
const addressTypes: Address['addressType'][] = ["Residencial", "Comercial", "Outro"];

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

const defaultInitialData: Partial<EmployeeFormData> = {
  name: "",
  cpf: "",
  rg: "",
  birthDate: "",
  email: "",
  phone: "",
  role: "Vendedor",
  department: "",
  admissionDate: "",
  contractType: "CLT",
  workSchedule: "08h às 18h",
  salary: 0,
  commission: 0,
  status: "Ativo",
  customPermissions: {},
  address: forceAddress(undefined),
};


interface ViaCepResponse {
  cep: string;
  logradouro: string;
  complemento: string;
  bairro: string;
  localidade: string;
  uf: string;
  erro?: boolean;
}

export function EmployeeForm({
  initialData: propInitialData,
  onSubmit,
  isSubmitting,
  submitButtonText,
  onCancel,
  showCancelButton = true,
}: EmployeeFormProps) {
  const initialFormData = React.useMemo(() => {
    const base = { ...defaultInitialData, ...propInitialData };
    base.address = forceAddress(propInitialData?.address);
    return base;
  }, [propInitialData]);

  const [formData, setFormData] = React.useState<Partial<EmployeeFormData>>(initialFormData);
  const [isCepLoading, setIsCepLoading] = React.useState(false);
  const { toast } = useToast();
  const watchedRole = formData.role;

  React.useEffect(() => {
    setFormData(initialFormData);
  }, [initialFormData]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type } = e.target;
    if (name.startsWith("address.")) {
      const addressField = name.split(".")[1] as keyof Address;
      setFormData(prev => ({
        ...prev,
        address: {
          ...(prev?.address || forceAddress(undefined)),
          [addressField]: value,
        },
      }));
    } else if (type === 'number') {
      setFormData(prev => ({ ...prev, [name]: value === '' ? undefined : parseFloat(value) }));
    }
    else {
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

  const handlePermissionChange = (module: PermissionModuleKey, checked: boolean) => {
    setFormData(prev => ({
      ...prev,
      customPermissions: {
        ...(prev.customPermissions || {}),
        [module]: checked,
      },
    }));
  };

  const handleCepLookup = async (cepValue?: string) => {
    const cep = cepValue || formData.address?.zipCode || "";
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
        setFormData(prev => ({ ...prev, address: { ...(forceAddress(prev.address)), street: "", neighborhood: "", city: "", state: "SP" }}));
      } else {
        setFormData(prev => ({
          ...prev,
          address: {
            ...(forceAddress(prev.address)),
            zipCode: data.cep?.replace(/\D/g, "") || prev.address?.zipCode || "",
            street: data.logradouro || "",
            neighborhood: data.bairro || "",
            city: data.localidade || "",
            state: (data.uf as BrazilianState) || "SP",
            country: "Brasil",
          },
        }));
        toast({ title: "Endereço preenchido via CEP!" });
      }
    } catch (error) {
      toast({ title: "Erro na Consulta de CEP", variant: "destructive" });
    } finally {
      setIsCepLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const requiredFieldToast = (field: string) => toast({ title: "Campo Obrigatório", description: `O campo "${field}" é obrigatório.`, variant: "destructive" });

    if (!formData.name?.trim()) { requiredFieldToast("Nome Completo"); return; }
    if (!formData.cpf?.trim()) { requiredFieldToast("CPF"); return; }
    if (!formData.admissionDate) { requiredFieldToast("Data de Admissão"); return; }
    if (!formData.role) { requiredFieldToast("Cargo"); return; }
    if (!formData.status) { requiredFieldToast("Situação"); return; }

    const employeeDataToSubmit: EmployeeFormData = {
      name: formData.name || "Novo Funcionário",
      cpf: formData.cpf || "",
      rg: formData.rg || "",
      birthDate: formData.birthDate || "",
      email: formData.email || "",
      phone: formData.phone || "",
      role: formData.role || "Vendedor",
      department: formData.department || "",
      admissionDate: formData.admissionDate || "",
      contractType: formData.contractType || "CLT",
      workSchedule: formData.workSchedule || "",
      salary: formData.salary || 0,
      commission: formData.commission || 0,
      status: formData.status || "Ativo",
      customPermissions: formData.role === 'Personalizado' ? formData.customPermissions : {},
      address: forceAddress(formData.address),
    };
    onSubmit(employeeDataToSubmit);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col h-full">
      <Tabs defaultValue="dadosPessoais" className="w-full flex-1 flex flex-col min-h-0">
        <TabsList className="grid w-full grid-cols-3 shrink-0 mb-2 bg-card">
          <TabsTrigger value="dadosPessoais">Dados Pessoais</TabsTrigger>
          <TabsTrigger value="infoContrato">Informações do Contrato</TabsTrigger>
          <TabsTrigger value="endereco">Endereço</TabsTrigger>
        </TabsList>

        <TabsContent value="dadosPessoais" className="flex-1 overflow-y-auto p-6 pb-[92px]">
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-5">
              <div className="space-y-1.5 lg:col-span-2">
                <Label htmlFor="name">Nome Completo*</Label>
                <Input id="name" name="name" value={formData.name || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cpf">CPF*</Label>
                <Input id="cpf" name="cpf" value={formData.cpf || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rg">RG</Label>
                <Input id="rg" name="rg" value={formData.rg || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="birthDate">Data de Nascimento</Label>
                <Input id="birthDate" name="birthDate" type="date" value={formData.birthDate || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Telefone</Label>
                <Input id="phone" name="phone" type="tel" value={formData.phone || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
              </div>
              <div className="space-y-1.5 lg:col-span-2">
                <Label htmlFor="email">E-mail de Login*</Label>
                <Input id="email" name="email" type="email" value={formData.email || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
                <p className="text-xs text-muted-foreground pt-1">Este e-mail será usado para o login do funcionário no sistema. Ele deve corresponder a um usuário de autenticação do Firebase.</p>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="infoContrato" className="flex-1 overflow-y-auto p-6 pb-[92px]">
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-5">
              <div className="space-y-1.5">
                <Label htmlFor="role">Cargo*</Label>
                <Select value={formData.role} onValueChange={(v) => handleSelectChange("role", v as EmployeeRole)} disabled={isSubmitting}>
                  <SelectTrigger id="role" className="bg-input"><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent className="bg-popover">{employeeRoles.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">O cargo define as permissões de acesso do funcionário no sistema.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="department">Setor / Departamento</Label>
                <Input id="department" name="department" value={formData.department || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admissionDate">Data de Admissão*</Label>
                <Input id="admissionDate" name="admissionDate" type="date" value={formData.admissionDate || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contractType">Tipo de Contrato</Label>
                <Select value={formData.contractType} onValueChange={(v) => handleSelectChange("contractType", v as ContractType)} disabled={isSubmitting}>
                  <SelectTrigger id="contractType" className="bg-input"><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent className="bg-popover">{contractTypes.map(ct => <SelectItem key={ct} value={ct}>{ct}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="workSchedule">Jornada de Trabalho</Label>
                <Input id="workSchedule" name="workSchedule" value={formData.workSchedule || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
              </div>
               <div className="space-y-1.5">
                <Label htmlFor="salary">Salário (R$)</Label>
                <Input id="salary" name="salary" type="number" step="0.01" value={formData.salary === undefined ? "" : formData.salary} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="commission">Comissão (%)</Label>
                <Input id="commission" name="commission" type="number" step="0.01" min="0" max="100" value={formData.commission === undefined ? "" : formData.commission} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="status">Situação do Funcionário*</Label>
                <Select value={formData.status} onValueChange={(v) => handleSelectChange("status", v as EmployeeStatus)} disabled={isSubmitting}>
                  <SelectTrigger id="status" className="bg-input"><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent className="bg-popover">{employeeStatuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            {watchedRole === 'Personalizado' && (
                <>
                    <Separator />
                    <div className="space-y-4">
                        <h3 className="text-lg font-semibold text-primary">Permissões de Acesso Personalizadas</h3>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 p-4 border rounded-md">
                            {(Object.keys(PERMISSION_MODULES) as PermissionModuleKey[]).map((key) => (
                                <div key={key} className="flex items-center space-x-2">
                                    <Checkbox
                                        id={`perm-${key}`}
                                        checked={!!formData.customPermissions?.[key]}
                                        onCheckedChange={(checked) => handlePermissionChange(key, !!checked)}
                                        disabled={isSubmitting}
                                    />
                                    <Label htmlFor={`perm-${key}`} className="font-normal cursor-pointer">
                                        {PERMISSION_MODULES[key]}
                                    </Label>
                                </div>
                            ))}
                        </div>
                    </div>
                </>
            )}
          </div>
        </TabsContent>

        <TabsContent value="endereco" className="flex-1 overflow-y-auto p-6 pb-[92px]">
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                <div className="space-y-1.5 md:col-span-1">
                    <Label htmlFor="address.zipCode">CEP</Label>
                    <div className="flex items-center gap-2">
                        <Input id="address.zipCode" name="address.zipCode" value={formData.address?.zipCode || ""} onChange={handleInputChange} onBlur={(e) => handleCepLookup(e.target.value)} className="bg-input flex-grow" disabled={isSubmitting || isCepLoading} maxLength={9}/>
                        <Button type="button" variant="outline" size="icon" onClick={() => handleCepLookup(formData.address?.zipCode)} disabled={isSubmitting || isCepLoading} className="h-10 w-10 shrink-0">
                            {isCepLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
                        </Button>
                    </div>
                </div>
                <div className="space-y-1.5 md:col-span-1">
                    <Label htmlFor="address.addressType">Tipo de Endereço</Label>
                    <Select value={formData.address?.addressType || ""} onValueChange={(v) => handleSelectChange("address.addressType", v)} disabled={isSubmitting}>
                        <SelectTrigger id="address.addressType" className="bg-input"><SelectValue placeholder="Selecione" /></SelectTrigger>
                        <SelectContent className="bg-popover">{addressTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                    </Select>
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="address.street">Logradouro</Label>
                    <Input id="address.street" name="address.street" value={formData.address?.street || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting || isCepLoading} />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="address.number">Número</Label>
                    <Input id="address.number" name="address.number" value={formData.address?.number || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="address.complement">Complemento</Label>
                    <Input id="address.complement" name="address.complement" value={formData.address?.complement || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="address.neighborhood">Bairro</Label>
                    <Input id="address.neighborhood" name="address.neighborhood" value={formData.address?.neighborhood || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting || isCepLoading} />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="address.city">Cidade</Label>
                    <Input id="address.city" name="address.city" value={formData.address?.city || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting || isCepLoading} />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="address.state">Estado (UF)</Label>
                    <Select value={formData.address?.state || ""} onValueChange={(v) => handleSelectChange("address.state", v)} disabled={isSubmitting || isCepLoading}>
                        <SelectTrigger id="address.state" className="bg-input"><SelectValue placeholder="Selecione" /></SelectTrigger>
                        <SelectContent className="bg-popover">{BRAZILIAN_STATES.map(s => <SelectItem key={s} value={s as string}>{s}</SelectItem>)}</SelectContent>
                    </Select>
                </div>
                 <div className="space-y-1.5">
                    <Label htmlFor="address.referencePoint">Ponto de Referência</Label>
                    <Input id="address.referencePoint" name="address.referencePoint" value={formData.address?.referencePoint || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting}/>
                </div>
                 <div className="space-y-1.5">
                    <Label htmlFor="address.country">País</Label>
                    <Input id="address.country" name="address.country" value={formData.address?.country || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting || isCepLoading} />
                </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>
      
      <CardFooter className="flex justify-end gap-2 p-4 border-t sticky bottom-0 bg-card z-10 shrink-0">
        {showCancelButton && onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting || isCepLoading} className="px-6 py-3 text-base">
            Cancelar
          </Button>
        )}
        <Button type="submit" className="bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-3 text-base" disabled={isSubmitting || isCepLoading}>
          {isSubmitting || isCepLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          {submitButtonText}
        </Button>
      </CardFooter>
    </form>
  );
}
