
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Frown } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background text-center p-4">
      <Frown className="w-24 h-24 text-primary mb-4" />
      <h1 className="text-6xl font-bold text-foreground">404</h1>
      <h2 className="text-2xl font-semibold mt-2 text-muted-foreground">Página Não Encontrada</h2>
      <p className="mt-4 max-w-md text-muted-foreground">
        A página que você está procurando não existe, foi removida ou o endereço foi digitado incorretamente.
      </p>
      <Button asChild className="mt-8">
        <Link href="/dashboard">Voltar para o Início</Link>
      </Button>
    </div>
  );
}
