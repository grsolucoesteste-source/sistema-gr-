
"use client";

import { LoginForm } from "@/components/auth/login-form";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function LoginPage() {
  return (
    <main className="flex items-center justify-center min-h-screen bg-background p-4">
      <div className="w-full max-w-md">
        <LoginForm />
        <div className="mt-6 text-center text-sm">
          Ainda não tem uma conta?{" "}
          <Link href="/cadastro" className="underline font-semibold hover:text-primary">
            Cadastre-se
          </Link>
        </div>
      </div>
    </main>
  );
}
