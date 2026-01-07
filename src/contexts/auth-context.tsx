
"use client";

import type { User as FirebaseUser, AuthError } from "firebase/auth";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { auth, db } from "@/lib/firebase";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  GoogleAuthProvider,
  signInWithPopup,
} from "firebase/auth";
import type { z } from "zod";
import type { loginFormSchema } from "@/components/auth/login-form";
import type { Employee, Customer } from "@/lib/types";
import { collection, query, where, getDocs, limit, setDoc, doc, serverTimestamp } from "firebase/firestore";

// logAnalyticsEvent é opcional — se não existir no projeto, não quebra
let logAnalyticsEvent: any;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  logAnalyticsEvent = require("@/lib/analytics-logger").logAnalyticsEvent;
} catch {
  logAnalyticsEvent = () => { };
}

interface AuthContextType {
  user: FirebaseUser | null;
  loading: boolean;
  employee: Employee | null;
  isRoleLoading: boolean;
  login: (values: z.infer<typeof loginFormSchema>) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [isRoleLoading, setIsRoleLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!isMounted) return;

      setUser(firebaseUser);
      setLoading(false); // Auth state is resolved

      if (firebaseUser?.email) {
        setIsRoleLoading(true);
        try {
          // A lógica de verificação de 'owner' foi removida daqui,
          // pois depende do `selectedStore` que não deve ser acessado neste contexto.
          const qEmp = query(collection(db, "employees"), where("email", "==", firebaseUser.email), limit(1));
          const snap = await getDocs(qEmp);

          if (!snap.empty) {
            setEmployee({ id: snap.docs[0].id, ...snap.docs[0].data() } as Employee);
          } else {
            setEmployee(null);
          }
        } catch (e) {
          // Silencia erros de permissão em páginas públicas
          if ((e as any)?.code !== 'permission-denied') {
            console.error("Error fetching employee data:", e);
          }
          setEmployee(null);
        } finally {
          if (isMounted) setIsRoleLoading(false);
        }
      } else {
        setEmployee(null);
        setIsRoleLoading(false);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []); // Removida a dependência de `selectedStore` e `user` para simplificar e evitar re-execuções desnecessárias.

  const login = async (values: z.infer<typeof loginFormSchema>) => {
    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, values.email, values.password);
      if (userCredential.user) {
        logAnalyticsEvent({
          eventType: "LOGIN",
          eventName: "user_login_success",
          pageOrModule: "AuthContext/LoginForm",
          user: userCredential.user,
          details: { email: values.email },
        });
      }
    } catch (error) {
      const authError = error as AuthError;
      logAnalyticsEvent({
        eventType: "ERROR_APP",
        eventName: "user_login_failure",
        pageOrModule: "AuthContext/LoginForm",
        details: { email: values.email, errorCode: authError.code, errorMessage: authError.message },
      });
      throw authError;
    } finally {
      // O estado de loading será gerenciado pelo onAuthStateChanged
    }
  };

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, provider);
      const gUser = result.user;

      // cria Customer se não existir (por email)
      const qCust = query(collection(db, "customers"), where("email", "==", gUser.email), limit(1));
      const snap = await getDocs(qCust);
      if (snap.empty) {
        const newCustomer: Omit<Customer, "id" | "storeId"> = {
          name: gUser.displayName || "Usuário Google",
          email: gUser.email || "",
          phone: gUser.phoneNumber || "",
          customerType: "Pessoa Física",
          status: "Ativo",
        };
        await setDoc(doc(db, "customers", gUser.uid), {
          ...newCustomer,
          createdAt: serverTimestamp(),
        });
      }
    } finally {
      // O estado de loading será gerenciado pelo onAuthStateChanged
    }
  };

  const logout = async () => {
    setLoading(true);
    const loggedOutUser = user;
    try {
      await firebaseSignOut(auth);
      setUser(null);
      setEmployee(null);
      if (loggedOutUser) {
        logAnalyticsEvent({
          eventType: "LOGOUT",
          eventName: "user_logout_success",
          pageOrModule: "AuthContext",
          user: loggedOutUser,
        });
      }
    } catch (error) {
      console.error("Logout failed:", error);
      if (loggedOutUser) {
        logAnalyticsEvent({
          eventType: "ERROR_APP",
          eventName: "user_logout_failure",
          pageOrModule: "AuthContext",
          user: loggedOutUser,
          details: { error: (error as Error).message },
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, employee, isRoleLoading, login, signInWithGoogle, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
