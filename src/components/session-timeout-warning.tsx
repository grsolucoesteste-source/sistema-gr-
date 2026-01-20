"use client";

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Clock, LogOut, RefreshCw } from "lucide-react";

interface SessionTimeoutWarningProps {
    open: boolean;
    remainingSeconds: number;
    onExtend: () => void;
    onLogout: () => void;
}

export function SessionTimeoutWarning({
    open,
    remainingSeconds,
    onExtend,
    onLogout,
}: SessionTimeoutWarningProps) {
    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, "0")}`;
    };

    return (
        <AlertDialog open={open}>
            <AlertDialogContent className="max-w-md">
                <AlertDialogHeader>
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-orange-100 rounded-full">
                            <Clock className="h-6 w-6 text-orange-600" />
                        </div>
                        <AlertDialogTitle className="text-xl">
                            Sessão Expirando
                        </AlertDialogTitle>
                    </div>
                    <AlertDialogDescription className="text-base">
                        Por motivos de segurança, sua sessão será encerrada em{" "}
                        <span className="font-bold text-orange-600 text-lg">
                            {formatTime(remainingSeconds)}
                        </span>{" "}
                        devido à inatividade.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="flex-col sm:flex-row gap-2">
                    <AlertDialogCancel
                        onClick={onLogout}
                        className="flex items-center gap-2"
                    >
                        <LogOut className="h-4 w-4" />
                        Sair Agora
                    </AlertDialogCancel>
                    <AlertDialogAction
                        onClick={onExtend}
                        className="flex items-center gap-2 bg-primary"
                    >
                        <RefreshCw className="h-4 w-4" />
                        Continuar Logado
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
