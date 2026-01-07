"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// This component is now redundant as vendas-por-produto covers this functionality.
// Redirecting to the more complete report page.
export default function RedirectToVendasPorProduto() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/relatorios/vendas-por-produto');
  }, [router]);

  return null; // Render nothing as the redirect happens
}
