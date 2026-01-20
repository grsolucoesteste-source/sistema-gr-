"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import { useAuth } from "@/contexts/auth-context";

const TIMEOUT_MS = 20 * 60 * 1000; // 20 minutos
const WARNING_MS = 2 * 60 * 1000; // Aviso 2 minutos antes

interface UseSessionTimeoutOptions {
  enabled?: boolean;
}

export function useSessionTimeout(options: UseSessionTimeoutOptions = {}) {
  const { enabled = true } = options;
  const { user, logout } = useAuth();
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const warningRef = useRef<NodeJS.Timeout | null>(null);
  const [showWarning, setShowWarning] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const countdownRef = useRef<NodeJS.Timeout | null>(null);

  const clearAllTimers = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (warningRef.current) {
      clearTimeout(warningRef.current);
      warningRef.current = null;
    }
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
    setShowWarning(false);
    setRemainingSeconds(0);
  }, []);

  const handleLogout = useCallback(async () => {
    clearAllTimers();
    try {
      await logout();
    } catch (error) {
      console.error("Erro ao fazer logout por inatividade:", error);
    }
  }, [logout, clearAllTimers]);

  const resetTimer = useCallback(() => {
    if (!enabled || !user) return;

    clearAllTimers();

    // Timer para mostrar aviso
    warningRef.current = setTimeout(() => {
      setShowWarning(true);
      setRemainingSeconds(Math.floor(WARNING_MS / 1000));
      
      // Countdown
      countdownRef.current = setInterval(() => {
        setRemainingSeconds((prev) => {
          if (prev <= 1) {
            if (countdownRef.current) {
              clearInterval(countdownRef.current);
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }, TIMEOUT_MS - WARNING_MS);

    // Timer para logout
    timeoutRef.current = setTimeout(() => {
      handleLogout();
    }, TIMEOUT_MS);
  }, [enabled, user, clearAllTimers, handleLogout]);

  const extendSession = useCallback(() => {
    setShowWarning(false);
    resetTimer();
  }, [resetTimer]);

  useEffect(() => {
    if (!enabled || !user) {
      clearAllTimers();
      return;
    }

    // Eventos que indicam atividade do usuário
    const events = [
      "mousedown",
      "mousemove",
      "keydown",
      "scroll",
      "touchstart",
      "click",
    ];

    const handleActivity = () => {
      // Só reseta se não estiver mostrando o aviso
      if (!showWarning) {
        resetTimer();
      }
    };

    // Adiciona listeners
    events.forEach((event) => {
      document.addEventListener(event, handleActivity, { passive: true });
    });

    // Inicia o timer
    resetTimer();

    return () => {
      events.forEach((event) => {
        document.removeEventListener(event, handleActivity);
      });
      clearAllTimers();
    };
  }, [enabled, user, resetTimer, clearAllTimers, showWarning]);

  return {
    showWarning,
    remainingSeconds,
    extendSession,
    logout: handleLogout,
  };
}
