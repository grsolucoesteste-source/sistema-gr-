
"use client";

import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStore } from "@/contexts/store-context";
import { useToast } from "@/hooks/use-toast";
import { Copy, Check, ExternalLink } from "lucide-react";
import Link from "next/link";
import { Separator } from "../ui/separator";

interface GerenciadorDeSiteProps {
  storeId: string;
}

export function GerenciadorDeSite({ storeId }: GerenciadorDeSiteProps) {
  const { selectedStore } = useStore();
  const { toast } = useToast();
  const [publicUrl, setPublicUrl] = React.useState("");
  const [isCopied, setIsCopied] = React.useState(false);

  React.useEffect(() => {
    if (typeof window !== "undefined" && selectedStore?.slug) {
      setPublicUrl(`${window.location.origin}/agendar/${selectedStore.slug}`);
    }
  }, [selectedStore]);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(publicUrl).then(() => {
      toast({ title: "Link copiado para a área de transferência!" });
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    }, () => {
      toast({ title: "Falha ao copiar o link.", variant: "destructive" });
    });
  };

  return (
    <Card className="h-full flex flex-col shadow-xl">
      <CardHeader>
        <CardTitle>Gerenciador do Site Público</CardTitle>
        <CardDescription>
          Controle as informações e links do seu site público de agendamento.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <section>
          <h3 className="text-lg font-semibold mb-3 text-primary border-b pb-1">Link de Agendamento</h3>
          <p className="text-sm text-muted-foreground mb-4">
            Compartilhe este link com seus clientes para que eles possam agendar serviços online.
          </p>
          <div className="flex items-center gap-2">
            <Input
              id="public-url"
              value={publicUrl}
              readOnly
              className="bg-muted text-muted-foreground"
            />
            <Button type="button" size="icon" variant="outline" onClick={copyToClipboard} aria-label="Copiar link">
              {isCopied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
            </Button>
            <Button asChild size="icon" variant="secondary">
              <Link href={publicUrl} target="_blank" aria-label="Abrir link em nova aba">
                <ExternalLink className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </section>

        <Separator />

        <section>
             <h3 className="text-lg font-semibold mb-3 text-primary border-b pb-1">Gerenciar Banners</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Adicione, remova e organize os banners que aparecem na página inicial da sua loja.
              </p>
               <Button asChild>
                    <Link href="/gerenciador-de-site">
                        Gerenciar Banners
                    </Link>
                </Button>
        </section>
      </CardContent>
    </Card>
  );
}
