
// src/lib/utils.ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge de classes com Tailwind + clsx */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Moeda BRL segura (aceita null/undefined/NaN) */
export function toBRL(value: unknown): string {
  const num = Number(value);
  const safe = Number.isFinite(num) ? num : 0;
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(safe);
}

/** Formata número com locale pt-BR */
export function formatNumber(value: unknown, minimumFractionDigits = 0, maximumFractionDigits = 2): string {
  const num = Number(value);
  const safe = Number.isFinite(num) ? num : 0;
  return new Intl.NumberFormat("pt-BR", { minimumFractionDigits, maximumFractionDigits }).format(safe);
}

/** Converte string BR ("1.234,56") para número JS (1234.56) */
export function parseNumberBR(input: string | number | null | undefined): number {
  if (typeof input === "number") return Number.isFinite(input) ? input : 0;
  if (!input) return 0;
  const normalized = input.replace(/\./g, "").replace(",", ".");
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

/** Debounce simples (para eventos de input/pesquisa) */
export function debounce<T extends (...args: any[]) => void>(fn: T, delay = 300) {
  let t: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<T>) => {
    if (t) clearTimeout(t);
    t = setTimeout(() => fn(...args), delay);
  };
}

/** Garante um valor (lança erro se falsy) */
export function invariant(condition: any, message = "Invariant violation"): asserts condition {
  if (!condition) throw new Error(message);
}

/** Trunca texto com reticências */
export function truncate(text: string, max = 120) {
  if (!text) return "";
  return text.length > max ? text.slice(0, max - 1) + "…" : text;
}

/** Slug simples para URLs/anchors */
export function slugify(s: string) {
  return (s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9 -]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

/** Helpers de preço parcelado/desconto */
export function priceWithPercentDiscount(price: number, pct: number) {
  const n = Number(price);
  const p = Number(pct);
  if (!Number.isFinite(n) || !Number.isFinite(p)) return 0;
  return Math.max(0, n - n * (p / 100));
}
export function splitInstallments(price: number, max = 10) {
  const total = Number(price);
  const m = Math.max(1, Math.floor(max));
  const per = total / m;
  return { max: m, per };
}
