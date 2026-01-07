"use client";

import * as React from "react";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "./auth-context";
import type { UserProfile } from "@/lib/types";
import type { UserPlan } from "@/lib/plans";
import { getPlanConfig } from "@/lib/plans";

interface UserProfileContextType {
    userProfile: UserProfile | null;
    isLoading: boolean;
    canCreateStore: (currentStoreCount: number) => boolean;
    getMaxStores: () => number;
    refreshProfile: () => Promise<void>;
}

const UserProfileContext = React.createContext<UserProfileContextType | undefined>(undefined);

const DEFAULT_PLAN: UserPlan = "free";

export function UserProfileProvider({ children }: { children: React.ReactNode }) {
    const { user } = useAuth();
    const [userProfile, setUserProfile] = React.useState<UserProfile | null>(null);
    const [isLoading, setIsLoading] = React.useState(true);

    const fetchOrCreateProfile = React.useCallback(async () => {
        // Se não há usuário logado, não tenta buscar perfil (evita erro em páginas públicas)
        if (!user) {
            setUserProfile(null);
            setIsLoading(false);
            return;
        }

        setIsLoading(true);
        try {
            const profileRef = doc(db, "userProfiles", user.uid);
            const profileSnap = await getDoc(profileRef);

            if (profileSnap.exists()) {
                setUserProfile({ id: profileSnap.id, ...profileSnap.data() } as UserProfile);
            } else {
                // Criar perfil padrão para novo usuário
                const newProfile: Omit<UserProfile, "id"> = {
                    email: user.email || "",
                    displayName: user.displayName || user.email?.split("@")[0] || "Usuário",
                    plan: DEFAULT_PLAN,
                    maxStores: getPlanConfig(DEFAULT_PLAN).maxStores,
                    isSuperAdmin: false,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                };
                await setDoc(profileRef, newProfile);
                setUserProfile({ id: user.uid, ...newProfile });
            }
        } catch (error) {
            // Silencia erros de permissão em páginas públicas (onde não há autenticação)
            if ((error as any)?.code !== 'permission-denied') {
                console.error("Error fetching/creating user profile:", error);
            }
            setUserProfile(null);
        } finally {
            setIsLoading(false);
        }
    }, [user]);

    React.useEffect(() => {
        fetchOrCreateProfile();
    }, [fetchOrCreateProfile]);

    const getMaxStores = React.useCallback((): number => {
        if (!userProfile) return 1;
        // Usa o maxStores definido no perfil (pode ser override manual)
        return userProfile.maxStores || getPlanConfig(userProfile.plan).maxStores;
    }, [userProfile]);

    const canCreateStore = React.useCallback((currentStoreCount: number): boolean => {
        if (!userProfile) return false;
        // Super admin pode sempre criar
        if (userProfile.isSuperAdmin) return true;
        return currentStoreCount < getMaxStores();
    }, [userProfile, getMaxStores]);

    const refreshProfile = React.useCallback(async () => {
        await fetchOrCreateProfile();
    }, [fetchOrCreateProfile]);

    const value: UserProfileContextType = {
        userProfile,
        isLoading,
        canCreateStore,
        getMaxStores,
        refreshProfile,
    };

    return (
        <UserProfileContext.Provider value={value}>
            {children}
        </UserProfileContext.Provider>
    );
}

export function useUserProfile() {
    const ctx = React.useContext(UserProfileContext);
    if (!ctx) throw new Error("useUserProfile must be used within a UserProfileProvider");
    return ctx;
}
