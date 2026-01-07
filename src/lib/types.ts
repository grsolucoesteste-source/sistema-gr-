

// src/lib/types.ts

/* ======================
 *  UTILITÁRIOS GERAIS
 * ====================== */

export type ID = string;
export type ISODateString = string; // "2025-08-26T12:34:56.000Z"
export type FirestoreTimestampLike = any; // Timestamp | Date | string (mantém compat c/ Firestore)
export type Money = number; // use sempre conversão/format na borda

/* ======================
 *  PERFIL DE USUÁRIO E PLANOS
 * ====================== */

import type { UserPlan } from "./plans";

export interface UserProfile {
  id: ID;
  email: string;
  displayName?: string;
  plan: UserPlan;
  maxStores: number; // Override manual do limite (se diferente do plano)
  isSuperAdmin: boolean;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

/* ======================
 *  ENUMS E CONSTANTES
 * ====================== */

export type PaymentMethod =
  | "Pix"
  | "Cartão de Crédito"
  | "Cartão de Débito"
  | "Dinheiro"
  | "A Prazo"
  | "Outros";

export type ProductUnitOfMeasure =
  | "UN"
  | "PÇ"
  | "CX"
  | "KG"
  | "L"
  | "M"
  | "M²"
  | "M³"
  | "KIT"
  | "PCT";

export const PRODUCT_UNITS_OF_MEASURE: readonly ProductUnitOfMeasure[] = [
  "UN",
  "PÇ",
  "CX",
  "KG",
  "L",
  "M",
  "M²",
  "M³",
  "KIT",
  "PCT",
] as const;

export type ProductOriginType =
  | "0 - Nacional, exceto as indicadas nos códigos 3 a 5"
  | "1 - Estrangeira - Importação direta, exceto a indicada no código 6"
  | "2 - Estrangeira - Adquirida no mercado interno, exceto a indicada no código 7"
  | "3 - Nacional, mercadoria ou bem com Conteúdo de Importação superior a 40% e inferior ou igual a 70%"
  | "4 - Nacional, produção conforme PPB"
  | "5 - Nacional, bem com Conteúdo de Importação <= 40%"
  | "6 - Estrangeira, importação direta, sem similar nacional"
  | "7 - Estrangeira, adquirida no mercado interno, sem similar nacional"
  | "8 - Nacional, bem com Conteúdo de Importação > 70%";

export const PRODUCT_ORIGINS: readonly ProductOriginType[] = [
  "0 - Nacional, exceto as indicadas nos códigos 3 a 5",
  "1 - Estrangeira - Importação direta, exceto a indicada no código 6",
  "2 - Estrangeira - Adquirida no mercado interno, exceto a indicada no código 7",
  "3 - Nacional, mercadoria ou bem com Conteúdo de Importação superior a 40% e inferior ou igual a 70%",
  "4 - Nacional, produção conforme PPB",
  "5 - Nacional, bem com Conteúdo de Importação <= 40%",
  "6 - Estrangeira, importação direta, sem similar nacional",
  "7 - Estrangeira, adquirida no mercado interno, sem similar nacional",
  "8 - Nacional, bem com Conteúdo de Importação > 70%",
] as const;


export type BrazilianState =
  | "AC" | "AL" | "AP" | "AM" | "BA" | "CE" | "DF" | "ES" | "GO" | "MA"
  | "MT" | "MS" | "MG" | "PA" | "PB" | "PR" | "PE" | "PI" | "RJ" | "RN"
  | "RS" | "RO" | "RR" | "SC" | "SP" | "SE" | "TO";


export const BRAZILIAN_STATES: readonly BrazilianState[] = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS",
  "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC",
  "SP", "SE", "TO",
] as const;

/* ======================
 *  FORMULÁRIOS
 * ====================== */

export type ProductFormData = {
  id?: ID;
  name: string;
  category: string;
  price: Money;
  costPrice?: Money;
  description?: string;
  stock?: number;
  unitOfMeasure: ProductUnitOfMeasure;
  brand?: string;
  barcode?: string;
  internalCode?: string;
  ncm?: string;
  cest?: string;
  cfop?: string;
  cstCsosn?: string;
  productOrigin?: ProductOriginType;
  imageUrl?: string;
  additionalImageUrls?: string[];
  image360Url?: string;
  warrantyMonths?: number;
  storageLocation?: string;
  minimumStock?: number;
  visibleOnline?: boolean;
  isActive?: boolean;
  isPromo?: boolean;
  [key: string]: any;
};

/* ======================
 *  LOJA, PRODUTO, CATEGORIA
 * ====================== */

export interface Store {
  id: ID;
  name: string;
  slug?: string;
  ownerUserId: ID;
  createdAt: FirestoreTimestampLike;
}

export interface Category {
  id: ID;
  storeId: ID;
  name: string;
  parentId?: ID | null;
  showOnWebsite?: boolean;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

export type CategoryWithChildren = Category & { children: Category[] };

export interface Product {
  id: ID;
  storeId: ID;
  name: string;
  internalCode?: string;
  barcode?: string;
  category: string;
  brand?: string;
  stock?: number;
  unitOfMeasure?: ProductUnitOfMeasure;
  costPrice?: Money;
  price: Money;
  /** Preço “de/por” opcional para vitrine */
  compareAtPrice?: Money;
  /** Texto curto usado em buscas na listagem */
  description?: string;
  profitMargin?: number;
  imageUrl?: string;
  additionalImageUrls?: string[];
  image360Url?: string;
  detailedDescription?: string;
  warrantyMonths?: number;
  ncm?: string;
  cest?: string;
  cfop?: string;
  cstCsosn?: string;
  productOrigin?: ProductOriginType;
  storageLocation?: string;
  minimumStock?: number;
  visibleOnline?: boolean;
  isActive?: boolean;
  isPromo?: boolean;
  /** % opcional usado na PDP para mostrar badge */
  discount?: number;
  /** Campos adicionais usados pela vitrine/SEO */
  sku?: string;
  rating?: number;
  bestseller?: boolean;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

/* ======================
 *  CLIENTE
 * ====================== */

export type CustomerStatus = "Ativo" | "Inativo";
export type CustomerType = "Pessoa Física" | "Pessoa Jurídica";
export type CustomerLevel =
  | "Bronze"
  | "Prata"
  | "Ouro"
  | "Platina"
  | "Diamante"
  | "Padrão";

export const CUSTOMER_LEVELS: readonly CustomerLevel[] = [
  "Padrão",
  "Bronze",
  "Prata",
  "Ouro",
  "Platina",
  "Diamante",
] as const;

export type AddressType = "Residencial" | "Comercial" | "Outro";

export interface Address {
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: BrazilianState;
  zipCode: string;
  country: string;
  addressType: string;
  referencePoint: string;
}

export interface Customer {
  id: ID;
  storeId?: ID;
  name: string;
  phone: string;
  customerType: CustomerType;
  cpf?: string;
  cnpj?: string;
  email: string;
  birthDate?: ISODateString;
  address?: Address;
  status: CustomerStatus;
  municipalRegistration?: string;
  stateRegistration?: string;
  customerLevel?: CustomerLevel;
  createdAt?: FirestoreTimestampLike;
  acceptTerms?: boolean;
  receiveOffers?: boolean;
}

/* ======================
 *  FUNCIONÁRIO E PERMISSÕES
 * ====================== */

export type EmployeeStatus = "Ativo" | "Inativo" | "Afastado";
export type EmployeeRole = "Gerente" | "Vendedor" | "Técnico" | "Caixa" | "Personalizado";
export type ContractType = "CLT" | "PJ" | "Temporário" | "Estagiário" | "Outro";

export const PERMISSION_MODULES = {
  dashboard: "Dashboard",
  pdv: "PDV (Ponto de Venda)",
  vendas: "Vendas",
  os: "Ordens de Serviço",
  orcamentos: "Orçamentos",
  agendamentos: "Agendamentos",
  produtos: "Produtos",
  categorias: "Categorias",
  clientes: "Clientes",
  funcionarios: "Funcionários",
  compras: "Compras (NFe)",
  despesas: "Despesas",
  transferencias: "Transferências",
  nfe: "NF-e (Nota Grande)",
  nfce: "NFC-e (Cupom Fiscal)",
  relatorios: "Relatórios",
  notificacoes: "Notificações",
  configuracoes: "Configurações",
  analytics: "Analytics",
} as const;

export type PermissionModuleKey = keyof typeof PERMISSION_MODULES;

export interface Employee {
  id: ID;
  storeId: ID;
  name: string;
  cpf?: string;
  rg?: string;
  birthDate?: ISODateString;
  email?: string;
  phone?: string;
  role: EmployeeRole;
  department?: string;
  admissionDate?: ISODateString;
  contractType?: ContractType;
  workSchedule?: string;
  salary?: Money;
  commission?: number;
  address?: Address;
  status: EmployeeStatus;
  customPermissions?: Partial<Record<PermissionModuleKey, boolean>>;
  createdAt?: FirestoreTimestampLike;
}

/* ======================
 *  VENDAS, ITENS, PDV
 * ====================== */

export interface SaleItemDetail {
  productId: ID;
  name: string;
  quantity: number;
  price: Money;
  itemTotal: Money;
  category?: string;
  barcode?: string;
  imageUrl?: string;
}

export type CartSaleItem = Product & {
  quantity: number;
  itemTotal: Money;
};

export type SalePaymentStatus = "Pago" | "Pendente" | "Atrasado";

export interface Sale {
  id: ID;
  storeId: ID;
  userId: ID;
  attendantName?: string;
  items: SaleItemDetail[];
  subtotal: Money;
  discount: Money;
  total: Money;
  paymentMethod: PaymentMethod;
  amountReceived?: Money;
  change?: Money;
  createdAt: FirestoreTimestampLike;
  customerId?: ID;
  customerName?: string;
  employeeId?: ID;
  employeeCommissionRate?: number;
  fiscalDocumentOptionSelected?: "None" | "NFCe" | "NFe";
  saleNotes?: string;
  finalidadeNFe?: NFeFinalidade;
  cashRegisterSessionId?: ID;
  status?: "Active" | "Canceled";
  paymentStatus?: SalePaymentStatus;
  dueDate?: FirestoreTimestampLike;
  amountPaid?: Money;
  fiscalNoteStatus?: FiscalNoteStatus;
}

/* ======================
 *  ORDEM DE SERVIÇO
 * ====================== */

export type ServiceOrderStatus =
  | "Recebido"
  | "Em andamento"
  | "Pronto"
  | "Finalizado"
  | "Cancelado"
  | "Aguardando Peças"
  | "Aguardando Aprovação";

export interface ServiceOrder {
  id: ID;
  storeId: ID;
  osNumber?: number;
  customerId?: ID;
  customerName: string;
  technicianName: string;
  equipmentType?: string;
  productInvolved?: string;
  problemDescription: string;
  status: ServiceOrderStatus;
  createdAt: ISODateString;
  estimatedCompletion?: ISODateString;
  notes?: string;
  serviceValue?: Money;
  partsValue?: Money;
  usedParts?: SaleItemDetail[];
  discount?: Money;
  total?: Money;
  relatedSaleId?: ID;
}

/* ======================
 *  ORÇAMENTO
 * ====================== */

export type BudgetStatus = "Pendente" | "Aprovado" | "Faturado" | "Cancelado" | "Expirado";
export const BUDGET_STATUSES: readonly BudgetStatus[] = [
  "Pendente",
  "Aprovado",
  "Faturado",
  "Cancelado",
  "Expirado",
] as const;

export interface Budget {
  id: ID;
  storeId: ID;
  userId: ID;
  attendantName?: string;
  items: SaleItemDetail[];
  subtotal: Money;
  discount: Money;
  total: Money;
  createdAt: FirestoreTimestampLike;
  validUntil?: ISODateString;
  customerId?: ID;
  customerName?: string;
  budgetNotes?: string;
  status: BudgetStatus;
}

/* ======================
 *  PEDIDOS (SITE PÚBLICO)
 * ====================== */

export interface CartItem extends Product {
  quantity: number;
}

export interface Order {
  id: ID;
  createdAt: FirestoreTimestampLike;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  items: CartItem[];
  total: Money;
  status: "Pendente" | "Confirmado" | "Enviado" | "Entregue" | "Cancelado";
  shippingMethod: "delivery" | "pickup";
  shippingAddress?: {
    street: string;
    number: string;
    complement?: string;
    neighborhood: string;
    city: string;
    state: BrazilianState;
    zipCode: string;
  };
  paymentMethod: "pix" | "card" | "cash";
  notes?: string;
}

/* ======================
 *  TRANSAÇÕES/FINANCEIRO
 * ====================== */

export interface Transaction {
  id: ID;
  storeId: ID;
  date: ISODateString;
  type: "Venda" | "Pagamento OS" | "Outra Entrada" | "Despesa";
  description: string;
  amount: Money;
}

/* ======================
 *  DESPESAS
 * ====================== */

export type ExpenseCategoryType = string;
export type ExpensePaymentMethodType = string;

export interface Expense {
  id: ID;
  storeId: ID;
  userId: ID;
  description: string;
  amount: Money;
  category: ExpenseCategoryType;
  paymentMethod: ExpensePaymentMethodType;
  expenseDate: ISODateString;
  notes?: string;
  receiptUrl?: string;
  receiptFileName?: string;
  createdAt: FirestoreTimestampLike;
}

/* ======================
 *  TRANSFERÊNCIAS ENTRE LOJAS
 * ====================== */

export interface StoreTransferItem {
  productId: ID;
  productName: string;
  barcode?: string;
  internalCode?: string;
  quantityTransferred: number;
  costPrice?: Money;
  price?: Money;
}

export interface StoreTransfer {
  id: ID;
  userId: ID;
  sourceStoreId: ID;
  sourceStoreName: string;
  destinationStoreId: ID;
  destinationStoreName: string;
  items: StoreTransferItem[];
  transferDate: FirestoreTimestampLike;
  notes?: string;
  status: "Completed";
}

/* ======================
 *  RELATÓRIO PRODUTOS
 * ====================== */

export interface ReportProduct {
  id: ID;
  name: string;
  imageUrl?: string;
  internalCode?: string;
  barcode?: string;
  category?: string;
  costPrice?: Money;
  price: Money;
  stock?: number;
  storeId: ID;
}

/* ======================
 *  SITE: BANNERS
 * ====================== */

export interface Banner {
  id: ID;
  storeId?: ID;
  title?: string;
  subtitle?: string;
  imageUrl: string;
  link?: string;
  linkTo?: string;
  ctaText?: string;
  isActive: boolean;
  order: number;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
}

/* ======================
 *  NOTA FISCAL: NFE E NFCE
 * ====================== */

export type NFeFinalidade =
  | "1 - NF-e normal"
  | "2 - NF-e complementar"
  | "3 - NF-e de ajuste"
  | "4 - Devolução de mercadoria";

export const NFE_FINALIDADES: readonly NFeFinalidade[] = [
  "1 - NF-e normal",
  "2 - NF-e complementar",
  "3 - NF-e de ajuste",
  "4 - Devolução de mercadoria",
] as const;

export const NFE_MODALIDADES_FRETE = [
  { value: "0", label: "0 - Contratação do Frete por conta do Remetente (CIF)" },
  { value: "1", label: "1 - Contratação do Frete por conta do Destinatário (FOB)" },
  { value: "2", label: "2 - Contratação do Frete por conta de Terceiros" },
  { value: "3", label: "3 - Transporte Próprio por conta do Remetente" },
  { value: "4", label: "4 - Transporte Próprio por conta do Destinatário" },
  { value: "9", label: "9 - Sem Ocorrência de Transporte" },
] as const;

export type FiscalEnvironment = "Homologação" | "Produção";
export const FISCAL_ENVIRONMENTS: readonly FiscalEnvironment[] = [
  "Homologação",
  "Produção",
] as const;

export type TaxRegime =
  | "Simples Nacional"
  | "Simples Nacional - excesso de sublimite de receita bruta"
  | "Regime Normal - Lucro Presumido"
  | "Regime Normal - Lucro Real";

export const TAX_REGIMES: readonly TaxRegime[] = [
  "Simples Nacional",
  "Simples Nacional - excesso de sublimite de receita bruta",
  "Regime Normal - Lucro Presumido",
  "Regime Normal - Lucro Real",
] as const;

export interface CompanySettings {
  id: ID;
  /** opcional p/ compat com páginas públicas que não preenchem */
  storeId?: ID;
  logoUrl?: string;
  razaoSocial: string;
  nomeFantasia?: string;
  cnpj: string;
  inscricaoEstadual?: string;
  inscricaoMunicipal?: string;
  regimeTributario: TaxRegime;
  logradouro: string;
  numero: string;
  bairro: string;
  cidade: string;
  uf: BrazilianState;
  cep: string;
  telefone?: string;
  email?: string;

  // SEO / Site
  metaTitle?: string;
  metaDescription?: string;
  ogImageUrl?: string;

  // Fiscais
  focusNfeToken?: string;
  idCSC?: string;
  tokenCSC?: string;
  serieNFe?: number;
  numeroInicialNFe?: number;
  serieNFCe?: number;
  numeroInicialNFCe?: number;
  numeroInicialOS?: number;
  ambiente?: FiscalEnvironment;
  certificadoDigital?: string;
  certificadoSenha?: string;
  cnae?: string;
  emailFiscal?: string;
  telefoneFiscal?: string;

  complemento?: string;
  estadoEmissorUF?: BrazilianState;
  createdAt?: FirestoreTimestampLike;
  updatedAt?: FirestoreTimestampLike;
  certificateFileName?: string;
}

/* --- NFe Emitente/Destinatário/Item/Transporte/Etc --- */

export interface NFeEmitente {
  razaoSocial: string;
  cnpj: string;
  logradouro: string;
  numero: string;
  bairro: string;
  cidade: string;
  uf: BrazilianState;
  cep: string;
  telefone?: string;
  inscricaoEstadual?: string;
  regimeTributario: TaxRegime;
}

export interface NFeDestinatario {
  nomeRazaoSocial: string;
  cpfCnpj?: string;
  inscricaoEstadual?: string;
  email?: string;
  telefone?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  codigoMunicipio?: string;
  nomeMunicipio?: string;
  uf?: BrazilianState;
  cep?: string;
  codigoPais?: string;
  nomePais?: string;
}

export interface NFeItem {
  id: ID;
  codigoProduto: string;
  descricao: string;
  ncm: string;
  cfop: string;
  unidadeComercial: string;
  quantidadeComercial: number;
  valorUnitarioComercial: number;
  valorTotalBruto: number;
  valorDesconto?: number;
  cstIcms?: string;
  aliqIcms?: number;
  valorIpi?: number;
  valorIcms?: number;
  valorPis?: number;
  valorCofins?: number;
}

export interface NFeTransportadora {
  nomeRazaoSocial?: string;
  cpfCnpj?: string;
  inscricaoEstadual?: string;
  enderecoCompleto?: string;
}

export interface NFeTransporte {
  modalidadeFrete: "0" | "1" | "2" | "3" | "4" | "9";
  transportadora?: NFeTransportadora;
}

export interface NFeCobranca {
  formaPagamento: PaymentMethod;
  valorPagamento: Money;
}

export interface NFeInformacoesAdicionais {
  infCpl?: string;
}

export interface NFeData {
  naturezaOperacao: string;
  finalidadeEmissao: NFeFinalidade;
  dataEmissao: ISODateString;
  dataHoraSaidaEntrada?: ISODateString;
  emitente: NFeEmitente;
  destinatario: Partial<NFeDestinatario>;
  itens: NFeItem[];
  transporte: Partial<NFeTransporte>;
  cobranca: Partial<NFeCobranca>;
  informacoesAdicionais: Partial<NFeInformacoesAdicionais>;
  focusNfeToken?: string;
  storeId?: ID;
  ref: string;
}

/* --- NFC-e (modelo 65) --- */
export interface NFCeData {
  ref: string;
  dataEmissao: ISODateString;
  emitente: NFeEmitente;
  cpfDestinatario?: string;
  itens: NFeItem[];
  cobranca: NFeCobranca;
  focusNfeToken?: string;
  idCSC?: string;
  tokenCSC?: string;
  storeId?: ID;
}

/* ----- STATUS DAS NOTAS FISCAIS ----- */

export type FiscalNoteStatus =
  | "Rascunho"
  | "autorizado"
  | "processando_autorizacao"
  | "erro_autorizacao"
  | "cancelado"
  | "denegado";

export interface FiscalNote {
  id?: ID;
  storeId: ID;
  saleId: ID;
  customerId?: ID;
  customerName: string;
  nfeType: "NFe" | "NFCe";
  issueDate: FirestoreTimestampLike;
  nfeNumber: string;
  series: string;
  total: Money;
  status: FiscalNoteStatus;
  accessKey?: string;
  danfeUrl?: string;
  xmlUrl?: string;
  apiMessage?: string;
  requestPayload?: string;
  lastUpdatedAt?: FirestoreTimestampLike;
}

export interface Inutilizacao {
  id?: ID;
  storeId: ID;
  serie: number;
  numero_inicial: number;
  numero_final: number;
  justificativa: string;
  status: "inutilizada" | "erro";
  apiMessage: string;
  data: FirestoreTimestampLike;
}

/* ======================
 *  COMPATIBILIDADE DE PRODUTOS
 * ====================== */

export interface Compatibility {
  id: ID;
  model: string;
  compatibleModels: string[];
  type: "Película" | "Outro";
  storeId: ID;
}

/* ======================
 *  AGENDAMENTOS
 * ====================== */

export type AppointmentStatus =
  | "Pendente"
  | "Agendado"
  | "Confirmado"
  | "Concluído"
  | "Cancelado"
  | "Não Compareceu";

export const APPOINTMENT_STATUSES: readonly AppointmentStatus[] = [
  "Pendente",
  "Agendado",
  "Confirmado",
  "Concluído",
  "Cancelado",
  "Não Compareceu",
] as const;

export interface Appointment {
  id: ID;
  storeId: ID;
  userId?: ID;
  customerId?: ID;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  serviceDescription: string;
  appointmentDate: FirestoreTimestampLike;
  status: AppointmentStatus;
  notes?: string;
  createdAt: FirestoreTimestampLike;
}

/* ======================
 *  NOTIFICAÇÕES
 * ====================== */

export type NotificationType = "info" | "alert" | "success" | "system";

export interface Notification {
  id: ID;
  storeId: ID;
  userId?: ID;
  title: string;
  description: string;
  type: NotificationType;
  read: boolean;
  createdAt: FirestoreTimestampLike;
  link?: string;
}

/* ======================
 *  ANALYTICS
 * ====================== */

export type AnalyticsEventType =
  | "LOGIN"
  | "LOGOUT"
  | "PAGE_VIEW"
  | "BUTTON_CLICK"
  | "ACTION_SUCCESS"
  | "ACTION_FAILURE"
  | "ERROR_APP"
  | "ERROR_LOAD"
  | "PERFORMANCE";

export interface InternalAnalyticsEvent {
  id?: ID;
  userId?: ID;
  userEmail?: string;
  storeId?: ID;
  storeName?: string;
  timestamp: FirestoreTimestampLike;
  eventType: AnalyticsEventType;
  eventName: string;
  pageOrModule: string;
  deviceType: "desktop" | "mobile" | "unknown";
  details?: Record<string, any>;
}

/* ======================
 *  CAIXA (PDV)
 * ====================== */

export type CashRegisterStatus = "Open" | "Closed";

export interface CashRegisterSession {
  id: ID;
  storeId: ID;
  userId: ID;
  openingTime: FirestoreTimestampLike;
  closingTime?: FirestoreTimestampLike;
  openingBalance: Money;
  calculatedSalesTotal?: Money;
  totalCashDrops?: Money;
  countedClosingBalance?: Money;
  difference?: Money;
  status: CashRegisterStatus;
  notesOpen?: string;
  notesClose?: string;
}

export interface CashDropRecord {
  id: ID;
  storeId: ID;
  userId: ID;
  cashRegisterSessionId: ID;
  amount: Money;
  reason?: string;
  timestamp: FirestoreTimestampLike;
}

/* ======================
 *  SUPORTE PARA IMPORTAÇÃO NFE E OUTROS
 * ====================== */

export interface NFeImportRecord {
  id?: ID;
  storeId: ID;
  userId: ID;
  fileName: string;
  fileUrl: string;
  importedAt: FirestoreTimestampLike;
  productsAddedCount: number;
  nfeKey?: string;
  nfeNumber?: string;
  nfeSeries?: string;
  nfeIssueDate?: ISODateString;
  nfeTotalAmount?: Money;
  supplierName?: string;
  supplierDocument?: string;
}

export interface NFeProductExtract {
  name: string;
  costPrice: Money;
  barcode?: string;
  stock?: number;
  internalCode?: string;
  ncm?: string;
  cfop?: string;
  unitOfMeasure?: string;
  cest?: string;
  origin?: string;
}
/* ==================================
 * ERROS DE PERMISSÃO DO FIREBASE
 * ================================== */
export type SecurityRuleContext = {
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete' | 'write';
  requestResourceData?: any;
  isEmulator?: boolean;
  error?: any;
};
