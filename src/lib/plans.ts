// Sistema de Planos para controle de limite de lojas

export type UserPlan = "free" | "starter" | "pro" | "enterprise";

export interface PlanConfig {
    name: string;
    maxStores: number;
    price: number; // em centavos (R$ 49,00 = 4900)
    features: string[];
}

export const PLANS: Record<UserPlan, PlanConfig> = {
    free: {
        name: "Gratuito",
        maxStores: 1,
        price: 0,
        features: [
            "1 loja",
            "Funcionalidades básicas",
            "Suporte por email",
        ],
    },
    starter: {
        name: "Starter",
        maxStores: 3,
        price: 4900, // R$ 49,00
        features: [
            "Até 3 lojas",
            "Relatórios avançados",
            "Suporte prioritário",
        ],
    },
    pro: {
        name: "Profissional",
        maxStores: 10,
        price: 9900, // R$ 99,00
        features: [
            "Até 10 lojas",
            "Todos os relatórios",
            "API de integração",
            "Suporte 24/7",
        ],
    },
    enterprise: {
        name: "Empresarial",
        maxStores: 999, // Praticamente ilimitado
        price: 0, // Sob consulta
        features: [
            "Lojas ilimitadas",
            "Customizações",
            "Gerente de conta dedicado",
            "SLA garantido",
        ],
    },
};

export const PLAN_OPTIONS: UserPlan[] = ["free", "starter", "pro", "enterprise"];

export function getPlanConfig(plan: UserPlan): PlanConfig {
    return PLANS[plan] || PLANS.free;
}

export function canCreateMoreStores(currentStores: number, plan: UserPlan, customLimit?: number): boolean {
    const limit = customLimit ?? getPlanConfig(plan).maxStores;
    return currentStores < limit;
}

export function formatPrice(priceInCents: number): string {
    if (priceInCents === 0) return "Grátis";
    return `R$ ${(priceInCents / 100).toFixed(2).replace(".", ",")}`;
}
