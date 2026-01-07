
"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { LOGO_URL, LOGO_AI_HINT, APP_NAME } from "@/lib/constants";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/auth-context";
import type { AuthError } from "firebase/auth";
import { useStore } from "@/contexts/store-context";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertTriangle, Loader2 } from "lucide-react";


export const loginFormSchema = z.object({
  email: z.string().email({ message: "Por favor, insira um e-mail válido." }),
  password: z.string().min(6, { message: "A senha deve ter pelo menos 6 caracteres." }),
});

export function LoginForm() {
  const router = useRouter();
  const { toast } = useToast();
  const { login, loading: authLoading } = useAuth();
  const { clearSelectedStore, refreshAvailableStores } = useStore();
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // This check determines if the Firebase environment variables are set.
  const isFirebaseConfigured =
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
    !process.env.NEXT_PUBLIC_FIREBASE_API_KEY.includes('REPLACE_WITH_YOUR');


  const form = useForm<z.infer<typeof loginFormSchema>>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: z.infer<typeof loginFormSchema>) {
    // This check is a safeguard, but the form will be disabled if not configured.
    if (!isFirebaseConfigured) {
        toast({
            title: "Configuração Incompleta",
            description: "Por favor, configure suas chaves do Firebase no arquivo .env antes de tentar fazer login.",
            variant: "destructive"
        });
        return;
    }
    setIsSubmitting(true);
    clearSelectedStore(); // Clear selected store on new login attempt
    try {
      await login(values);
      await refreshAvailableStores();
      toast({
        title: "Login Bem-Sucedido!",
        description: "Redirecionando para seleção de loja...",
        className: "bg-emerald-600 text-white"
      });
      router.push("/selecionar-loja"); // Redirect to store selection page
    } catch (error) {
      const authError = error as AuthError;
      let errorMessage = "Falha no login. Verifique suas credenciais.";
      if (authError.code === 'auth/user-not-found' || authError.code === 'auth/wrong-password' || authError.code === 'auth/invalid-credential' || authError.code.includes('api-key-not-valid')) {
        errorMessage = "E-mail ou senha inválidos, ou a configuração do Firebase está incorreta.";
      }
      toast({
        title: "Erro de Login",
        description: errorMessage,
        variant: "destructive",
      });
      console.error("Login error:", authError);
      form.setValue('password', '');
    } finally {
      setIsSubmitting(false);
    }
  }

  const isLoading = authLoading || isSubmitting;
  const isFormDisabled = isLoading || !isFirebaseConfigured;

  return (
    <Card className="w-full max-w-md shadow-2xl bg-card">
      <CardHeader className="space-y-1 text-center">
        <div className="flex justify-center mb-6">
          <Image 
            src={LOGO_URL} 
            alt={`${APP_NAME} Logo`} 
            width={150} 
            height={50}
            data-ai-hint={LOGO_AI_HINT}
            className="rounded-md"
          />
        </div>
        <CardTitle className="text-3xl font-bold tracking-tight font-headline">Bem-vindo!</CardTitle>
        <CardDescription>Faça login para acessar o {APP_NAME}</CardDescription>
      </CardHeader>
      <CardContent>
         {!isFirebaseConfigured && (
            <Alert variant="destructive" className="mb-6">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Ação Necessária: Configurar Firebase</AlertTitle>
                <AlertDescription>
                    Para conectar a aplicação, suas chaves de API do Firebase são necessárias. Por segurança, este é um passo que você deve realizar manualmente.
                    <ol className="list-decimal list-inside mt-2 space-y-1 text-xs">
                        <li>Abra o arquivo chamado <strong>.env</strong> na lista de arquivos.</li>
                        <li>Acesse seu projeto no <a href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer" className="underline font-semibold">Firebase Console</a>.</li>
                        <li>Vá para <strong>Configurações do Projeto</strong> (ícone de engrenagem) &gt; <strong>Geral</strong>.</li>
                        <li>Na seção "Suas aplicações", copie os valores e cole-os no arquivo <strong>.env</strong> para as seguintes variáveis:
                            <ul className="list-disc list-inside pl-4 mt-1 font-mono">
                                <li>NEXT_PUBLIC_FIREBASE_API_KEY</li>
                                <li>NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN</li>
                                <li>NEXT_PUBLIC_FIREBASE_PROJECT_ID</li>
                                <li>NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET</li>
                                <li>NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID</li>
                                <li>NEXT_PUBLIC_FIREBASE_APP_ID</li>
                            </ul>
                        </li>
                    </ol>
                </AlertDescription>
            </Alert>
        )}
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>E-mail</FormLabel>
                  <FormControl>
                    <Input 
                      type="email" 
                      placeholder="seuemail@exemplo.com" 
                      {...field} 
                      className="bg-input placeholder:text-muted-foreground text-foreground"
                      disabled={isFormDisabled}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Senha</FormLabel>
                  <FormControl>
                    <Input 
                      type="password" 
                      placeholder="********" 
                      {...field} 
                      className="bg-input placeholder:text-muted-foreground text-foreground"
                      disabled={isFormDisabled}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="w-full text-lg py-6" disabled={isFormDisabled}>
              {isLoading ? (<Loader2 className="mr-2 h-5 w-5 animate-spin"/>) : null}
              {isLoading ? "Entrando..." : "Entrar"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
