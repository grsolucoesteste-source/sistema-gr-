"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function RedirectToNovaNotaFiscal() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/notas-fiscais/nova');
  }, [router]);

  return null; // Render nothing as the redirect happens
}
