
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LOGO_URL, LOGO_AI_HINT, APP_NAME } from "@/lib/constants";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Search } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";

const BRAZILIAN_STATES = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS",
  "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC",
  "SP", "SE", "TO"
];

const passwordSchema = z.string().min(6, { message: "A senha deve ter pelo menos 6 caracteres." });

const signupFormSchema = z.object({
  name: z.string().min(3, { message: "O nome completo é obrigatório." }),
  email: z.string().email({ message: "Por favor, insira um e-mail válido." }),
  cpf: z.string().refine((cpf) => /^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(cpf), { message: "CPF inválido." }),
  phone: z.string().refine((phone) => /^\(\d{2}\) \d{5}-\d{4}$/.test(phone), { message: "Telefone inválido." }),
  password: passwordSchema,
  confirmPassword: passwordSchema,
  address: z.object({
    zipCode: z.string().refine((zip) => /^\d{5}-\d{3}$/.test(zip), { message: "CEP inválido." }),
    street: z.string().min(1),
    number: z.string().min(1),
    complement: z.string().optional(),
    neighborhood: z.string().min(1),
    city: z.string().min(1),
    state: z.string().min(2),
  }),
  acceptTerms: z.boolean().refine((v) => v === true, { message: "Você deve aceitar os termos e condições." }),
  receiveOffers: z.boolean().default(false).optional(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "As senhas não coincidem.",
  path: ["confirmPassword"],
});

type SignupFormData = z.infer<typeof signupFormSchema>;

const cpfMask = (v: string) => v.replace(/\D/g, "").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
const phoneMask = (v: string) => v.replace(/\D/g, "").replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{5})(\d)/, "$1-$2");
const cepMask = (v: string) => v.replace(/\D/g, "").replace(/(\d{5})(\d)/, "$1-$2");

export default function CadastroCompletoPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isCepLoading, setIsCepLoading] = React.useState(false);

  const form = useForm<SignupFormData>({
    resolver: zodResolver(signupFormSchema),
    defaultValues: {
      name: "", email: "", cpf: "", phone: "", password: "", confirmPassword: "",
      address: { zipCode: "", street: "", number: "", complement: "", neighborhood: "", city: "", state: "" },
      acceptTerms: false, receiveOffers: false,
    },
  });

  const handleCepLookup = async (cep: string) => {
    const cleanedCep = cep.replace(/\D/g, "");
    if (cleanedCep.length !== 8) return;
    setIsCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cleanedCep}/json/`);
      const data = await res.json();
      if (data.erro) throw new Error();
      form.setValue("address.street", data.logradouro);
      form.setValue("address.neighborhood", data.bairro);
      form.setValue("address.city", data.localidade);
      form.setValue("address.state", data.uf);
    } catch {
      toast({ title: "Erro ao buscar o CEP.", variant: "destructive" });
    } finally {
      setIsCepLoading(false);
    }
  };

  const onSubmit = async (data: SignupFormData) => {
    setIsSubmitting(true);
    try {
      const userCred = await createUserWithEmailAndPassword(auth, data.email, data.password);
      await updateProfile(userCred.user, { displayName: data.name });
      await setDoc(doc(db, "customers", userCred.user.uid), {
        name: data.name,
        email: data.email,
        cpf: data.cpf,
        phone: data.phone,
        address: data.address,
        acceptTerms: data.acceptTerms,
        receiveOffers: data.receiveOffers,
        createdAt: serverTimestamp(),
      });
      toast({ title: "Cadastro realizado com sucesso!", className: "bg-green-600 text-white" });
      router.push("/dashboard");
    } catch (e: any) {
      const errorMsg = e.code === 'auth/email-already-in-use' ? "Este e-mail já está em uso." : "Erro ao cadastrar.";
      toast({ title: errorMsg, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex items-center justify-center min-h-screen bg-gray-900 p-4">
      <Card className="w-full max-w-2xl shadow-2xl bg-gray-800 text-white border-gray-700">
        <CardHeader className="text-center">
          <Image src={LOGO_URL} alt="Logo" width={150} height={50} data-ai-hint={LOGO_AI_HINT} className="mx-auto mb-4" />
          <CardTitle className="text-3xl font-bold">Crie sua Conta</CardTitle>
          <CardDescription className="text-gray-400">Preencha seus dados para uma experiência completa.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* Dados Pessoais */}
              <section>
                <h3 className="text-lg font-semibold border-b border-gray-600 pb-2 mb-4">Dados Pessoais</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel>Nome</FormLabel><FormControl><Input {...field} disabled={isSubmitting} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="email" render={({ field }) => (<FormItem><FormLabel>Email</FormLabel><FormControl><Input {...field} type="email" disabled={isSubmitting} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="cpf" render={({ field }) => (<FormItem><FormLabel>CPF</FormLabel><FormControl><Input {...field} onChange={e => field.onChange(cpfMask(e.target.value))} maxLength={14} disabled={isSubmitting} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="phone" render={({ field }) => (<FormItem><FormLabel>Telefone</FormLabel><FormControl><Input {...field} onChange={e => field.onChange(phoneMask(e.target.value))} maxLength={15} disabled={isSubmitting} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="password" render={({ field }) => (<FormItem><FormLabel>Senha</FormLabel><FormControl><Input {...field} type="password" disabled={isSubmitting} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="confirmPassword" render={({ field }) => (<FormItem><FormLabel>Confirmar Senha</FormLabel><FormControl><Input {...field} type="password" disabled={isSubmitting} /></FormControl><FormMessage /></FormItem>)} />
                </div>
              </section>
              <Separator className="bg-gray-600" />
              {/* Endereço */}
              <section>
                <h3 className="text-lg font-semibold border-b border-gray-600 pb-2 mb-4">Endereço</h3>
                <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
                  <FormField control={form.control} name="address.zipCode" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>CEP</FormLabel><div className="flex gap-2 items-center"><FormControl><Input {...field} onChange={e => field.onChange(cepMask(e.target.value))} onBlur={e => handleCepLookup(e.target.value)} maxLength={9} disabled={isSubmitting || isCepLoading} /></FormControl><Button type="button" size="icon" variant="outline" onClick={() => handleCepLookup(field.value)} disabled={isSubmitting || isCepLoading}>{isCepLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}</Button></div><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="address.street" render={({ field }) => (<FormItem className="md:col-span-4"><FormLabel>Rua</FormLabel><FormControl><Input {...field} disabled={isSubmitting} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="address.number" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Número</FormLabel><FormControl><Input {...field} disabled={isSubmitting} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="address.complement" render={({ field }) => (<FormItem className="md:col-span-4"><FormLabel>Complemento</FormLabel><FormControl><Input {...field} disabled={isSubmitting} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="address.neighborhood" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Bairro</FormLabel><FormControl><Input {...field} disabled={isSubmitting} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="address.city" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Cidade</FormLabel><FormControl><Input {...field} disabled={isSubmitting} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="address.state" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Estado (UF)</FormLabel><FormControl><Select onValueChange={field.onChange} value={field.value} disabled={isSubmitting}><SelectTrigger><SelectValue placeholder="UF" /></SelectTrigger><SelectContent>{BRAZILIAN_STATES.map(uf => <SelectItem key={uf} value={uf}>{uf}</SelectItem>)}</SelectContent></Select></FormControl><FormMessage /></FormItem>)} />
                </div>
              </section>
              <Separator className="bg-gray-600" />
              {/* Termos */}
              <section className="space-y-4">
                <FormField control={form.control} name="acceptTerms" render={({ field }) => (
                  <FormItem className="rounded-md border border-gray-700 p-4 space-y-2">
                    <div className="flex items-start space-x-3">
                      <FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                      <div className="space-y-1 text-sm leading-snug">
                        <FormLabel>
                          Eu li e aceito os <Link href="/termos" className="underline hover:text-primary">Termos de Uso</Link> e a <Link href="/privacidade" className="underline hover:text-primary">Política de Privacidade</Link>.
                        </FormLabel>
                      </div>
                    </div>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="receiveOffers" render={({ field }) => (
                  <FormItem className="space-y-2">
                    <div className="flex items-center space-x-3">
                      <FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                      <div className="text-sm leading-none">
                        <FormLabel className="font-normal">Desejo receber ofertas e novidades por e-mail e WhatsApp.</FormLabel>
                      </div>
                    </div>
                    <FormMessage />
                  </FormItem>
                )} />
              </section>
              <Button type="submit" className="w-full text-lg py-6 bg-green-600 hover:bg-green-700" disabled={isSubmitting}>
                {isSubmitting ? (<><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Criando Conta...</>) : "Criar Conta"}
              </Button>
            </form>
          </Form>
        </CardContent>
        <CardFooter className="flex justify-center text-sm text-gray-400">
          <p>Já tem uma conta? <Link href="/login" className="underline hover:text-primary font-semibold">Faça login</Link></p>
        </CardFooter>
      </Card>
    </main>
  );
}
