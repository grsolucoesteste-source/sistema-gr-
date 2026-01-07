

"use client";

import { useEffect } from 'react';
import { useToast } from "@/hooks/use-toast";
import { errorEmitter } from '@/lib/firebase/error-emitter';

// This component is intended to be used within a layout or provider
// to listen for globally emitted permission errors and display them.
export function FirebaseErrorListener() {
  const { toast } = useToast();

  useEffect(() => {
    const handlePermissionError = (error: any) => {
      console.error("Contextual Firestore Error:", error); // Log the full contextual error to the console for devs

      // We throw the error here so Next.js Development Overlay can catch it
      // and display it with full context. In production, this would be handled
      // by a global error boundary.
      if (process.env.NODE_ENV === 'development') {
        // We add a delay to ensure the toast is visible before the overlay takes over
        setTimeout(() => {
           throw error;
        }, 100);
      }

      toast({
        variant: "destructive",
        title: "Erro de Permissão",
        description: "Sua ação foi bloqueada pelas regras de segurança. Verifique o console para detalhes.",
        duration: 8000,
      });
    };

    errorEmitter.on('permission-error', handlePermissionError);

    return () => {
      errorEmitter.off('permission-error', handlePermissionError);
    };
  }, [toast]);

  return null; // This component does not render anything
}
