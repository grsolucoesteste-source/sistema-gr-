
import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Package,
  Users,
  ClipboardList,
  ShoppingCart,
  BarChart3,
  LayoutGrid,
  UsersRound,
  FilePlus2,
  Wallet,
  ArrowLeftRight,
  ReceiptText,
  Settings,
  FileText,
  BarChartBig,
  FileSignature,
  Bell,
  HandCoins,
  CalendarDays,
  Landmark,
  Scale,
  Boxes,
  TrendingDown,
  TrendingUp,
  List,
  Network
} from "lucide-react";

/** ===== Navegação do app (painel) ===== */
export interface NavLink {
  href: string;
  label: string;
  icon: LucideIcon;
  bottom?: boolean; // itens “ajustes/perfil” que ficam no rodapé do menu
}

export const NAV_LINKS: Readonly<NavLink[]> = Object.freeze([
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/pdv", label: "PDV (NFC-e)", icon: ShoppingCart },
  { href: "/vendas", label: "Vendas", icon: ReceiptText },
  { href: "/os", label: "OS", icon: ClipboardList },
  { href: "/orcamentos", label: "Orçamentos", icon: FileSignature },
  { href: "/agendamentos", label: "Agendamentos", icon: CalendarDays },
  { href: "/gerenciar-produtos", label: "Produtos", icon: Package },
  { href: "/categorias", label: "Categorias", icon: LayoutGrid },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/funcionarios", label: "Funcionários", icon: UsersRound },
  { href: "/compras", label: "Compras (NFe)", icon: FilePlus2 },
  { href: "/despesas", label: "Despesas", icon: Wallet },
  { href: "/contas-a-receber", label: "Contas a Receber", icon: HandCoins },
  { href: "/transferencias", label: "Transferências", icon: ArrowLeftRight },
  { href: "/notas-fiscais", label: "NF-e (Nota Grande)", icon: FileText },
  { href: "/nfce", label: "NFC-e (Cupom Fiscal)", icon: ReceiptText },
  { href: "/relatorios", label: "Relatórios", icon: BarChartBig },
  { href: "/notificacoes", label: "Notificações", icon: Bell },
  { href: "/configuracoes", label: "Configurações", icon: Settings, bottom: true },
]);

/** ===== Branding/App ===== */
export const APP_NAME = "G.R SOLUÇÕES" as const;
export const LOGO_URL = "/assets/images/logo.jpg" as const; // coloque o arquivo no /public
export const LOGO_AI_HINT = "GR Solucoes" as const;

/** ===== Preferências de vitrine (defaults) ===== */
export const CURRENCY_LOCALE = "pt-BR" as const;
export const CURRENCY_CODE = "BRL" as const;
export const DEFAULT_PIX_DISCOUNT_PCT = 7 as const;
export const DEFAULT_MAX_INSTALLMENTS = 10 as const;
export const FREE_SHIPPING_THRESHOLD = 299 as const;

/** ===== CFOP utilitário ===== */
export const CFOP_OPTIONS = [
  { value: "5101", label: "[5101] Venda de produção do estabelecimento" },
  { value: "5102", label: "[5102] Venda de mercadoria adquirida de terceiros" },
  { value: "5115", label: "[5115] Venda de mercadoria em consignação mercantil" },
  { value: "5401", label: "[5401] Venda com substituição tributária - produção" },
  { value: "5405", label: "[5405] Venda com substituição tributária - terceiros" },
  { value: "5411", label: "[5411] Venda ambulante com substituição tributária" },
  { value: "5110", label: "[5110] Venda de produção - consignação mercantil" },
  { value: "5111", label: "[5111] Venda de produção - consignação industrial" },
  { value: "5120", label: "[5120] Venda de terceiros - consignação industrial" },
  { value: "5201", label: "[5201] Devolução de compra para industrialização" },
  { value: "5202", label: "[5202] Devolução de compra para comercialização" },
  { value: "5205", label: "[5205] Devolução de compra com ST" },
  { value: "5206", label: "[5206] Devolução de compra - ativo imobilizado" },
  { value: "5409", label: "[5409] Retorno simbólico - industrialização" },
  { value: "5410", label: "[5410] Bonificação, doação ou brinde" },
  { value: "5901", label: "[5901] Remessa para industrialização por encomenda" },
  { value: "5902", label: "[5902] Retorno de industrialização por encomenda" },
  { value: "5910", label: "[5910] Bonificação, doação ou brinde (outra forma)" },
  { value: "5915", label: "[5915] Demonstração" },
  { value: "5922", label: "[5922] Transporte de UF diversa" },
  { value: "6101", label: "[6101] Venda de produção do estabelecimento - fora do estado" },
  { value: "6102", label: "[6102] Venda de mercadoria de terceiros - fora do estado" },
  { value: "6401", label: "[6401] Venda com ST - fora do estado" },
  { value: "6910", label: "[6910] Bonificação, doação ou brinde - fora do estado" },
  { value: "6108", label: "[6108] Venda para não contribuinte - fora do estado" },
  { value: "1101", label: "[1101] Compra para industrialização" },
  { value: "1102", label: "[1102] Compra para comercialização" },
  { value: "1111", label: "[1111] Compra com ST para industrialização" },
  { value: "1120", label: "[1120] Compra por consignação industrial" },
  { value: "1121", label: "[1121] Devolução de venda da produção" },
  { value: "1202", label: "[1202] Devolução de venda de terceiros" },
  { value: "1410", label: "[1410] Retorno de mercadoria de conserto" },
  { value: "1910", label: "[1910] Entrada de bem por doação" },
] as const;
