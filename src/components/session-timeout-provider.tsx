"use client";

import { useSessionTimeout } from "@/hooks/use-session-timeout";
import { SessionTimeoutWarning } from "./session-timeout-warning";

interface SessionTimeoutProviderProps {
    children: React.ReactNode;
}

export function SessionTimeoutProvider({ children }: SessionTimeoutProviderProps) {
    const { showWarning, remainingSeconds, extendSession, logout } = useSessionTimeout();

    return (
        <>
            {children}
            <SessionTimeoutWarning
                open={showWarning}
                remainingSeconds={remainingSeconds}
                onExtend={extendSession}
                onLogout={logout}
            />
        </>
    );
}
