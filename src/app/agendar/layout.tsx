import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/toaster";

// Layout isolado para páginas públicas de agendamento
// Não inclui sidebar, header, nem requer autenticação
export default function AgendarLayout({ children }: { children: ReactNode }) {
    return (
        <div className="min-h-screen bg-gradient-to-br from-background to-muted/30">
            {children}
            <Toaster />
        </div>
    );
}
