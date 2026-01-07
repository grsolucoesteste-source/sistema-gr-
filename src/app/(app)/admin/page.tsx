"use client";

import * as React from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
    DialogClose,
} from "@/components/ui/dialog";
import { Loader2, Search, Users, Store, Shield, Edit, Save } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useUserProfile } from "@/contexts/user-profile-context";
import { useRouter } from "next/navigation";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, updateDoc, query, where, serverTimestamp } from "firebase/firestore";
import type { UserProfile } from "@/lib/types";
import { PLAN_OPTIONS, getPlanConfig, type UserPlan } from "@/lib/plans";

export default function AdminPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { userProfile, isLoading: profileLoading } = useUserProfile();

    const [users, setUsers] = React.useState<UserProfile[]>([]);
    const [userStoreCounts, setUserStoreCounts] = React.useState<Record<string, number>>({});
    const [isLoading, setIsLoading] = React.useState(true);
    const [searchTerm, setSearchTerm] = React.useState("");

    const [editingUser, setEditingUser] = React.useState<UserProfile | null>(null);
    const [editForm, setEditForm] = React.useState<{ plan: UserPlan; maxStores: number }>({ plan: "free", maxStores: 1 });
    const [isSaving, setIsSaving] = React.useState(false);

    const fetchUsers = React.useCallback(async () => {
        setIsLoading(true);
        try {
            const usersSnap = await getDocs(collection(db, "userProfiles"));
            const fetchedUsers = usersSnap.docs.map(d => ({ id: d.id, ...d.data() } as UserProfile));
            setUsers(fetchedUsers);

            // Buscar contagem de lojas para cada usuário
            const storesSnap = await getDocs(collection(db, "stores"));
            const counts: Record<string, number> = {};
            storesSnap.docs.forEach(storeDoc => {
                const ownerId = storeDoc.data().ownerUserId;
                if (ownerId) {
                    counts[ownerId] = (counts[ownerId] || 0) + 1;
                }
            });
            setUserStoreCounts(counts);
        } catch (error) {
            console.error("Error fetching users:", error);
            toast({ title: "Erro ao carregar usuários", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    }, [toast]);

    React.useEffect(() => {
        if (!profileLoading && userProfile) {
            if (!userProfile.isSuperAdmin) {
                toast({ title: "Acesso Negado", description: "Você não tem permissão para acessar esta página.", variant: "destructive" });
                router.replace("/dashboard");
                return;
            }
            fetchUsers();
        }
    }, [userProfile, profileLoading, router, toast, fetchUsers]);

    const handleEditUser = (user: UserProfile) => {
        setEditingUser(user);
        setEditForm({
            plan: user.plan,
            maxStores: user.maxStores || getPlanConfig(user.plan).maxStores,
        });
    };

    const handleSaveUser = async () => {
        if (!editingUser) return;
        setIsSaving(true);
        try {
            const userRef = doc(db, "userProfiles", editingUser.id);
            await updateDoc(userRef, {
                plan: editForm.plan,
                maxStores: editForm.maxStores,
                updatedAt: serverTimestamp(),
            });
            toast({ title: "Usuário atualizado!", className: "bg-emerald-600 text-white" });
            setEditingUser(null);
            fetchUsers();
        } catch (error) {
            console.error("Error updating user:", error);
            toast({ title: "Erro ao atualizar usuário", variant: "destructive" });
        } finally {
            setIsSaving(false);
        }
    };

    const handlePlanChange = (plan: UserPlan) => {
        setEditForm({
            plan,
            maxStores: getPlanConfig(plan).maxStores,
        });
    };

    const filteredUsers = React.useMemo(() => {
        if (!searchTerm) return users;
        const term = searchTerm.toLowerCase();
        return users.filter(u =>
            u.email.toLowerCase().includes(term) ||
            u.displayName?.toLowerCase().includes(term)
        );
    }, [users, searchTerm]);

    if (profileLoading || isLoading) {
        return (
            <div className="container mx-auto py-8 flex justify-center items-center h-[calc(100vh-200px)]">
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
                <p className="ml-4">Carregando...</p>
            </div>
        );
    }

    if (!userProfile?.isSuperAdmin) {
        return null;
    }

    return (
        <div className="container mx-auto py-8">
            <PageHeader
                title="Painel Administrativo"
                description="Gerencie usuários, planos e limites de lojas."
                actionButton={
                    <Badge variant="outline" className="text-lg px-4 py-2">
                        <Shield className="mr-2 h-5 w-5" /> Super Admin
                    </Badge>
                }
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Total de Usuários</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center gap-2">
                            <Users className="h-8 w-8 text-primary" />
                            <span className="text-3xl font-bold">{users.length}</span>
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Total de Lojas</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center gap-2">
                            <Store className="h-8 w-8 text-primary" />
                            <span className="text-3xl font-bold">
                                {Object.values(userStoreCounts).reduce((a, b) => a + b, 0)}
                            </span>
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Usuários Premium</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center gap-2">
                            <Shield className="h-8 w-8 text-amber-500" />
                            <span className="text-3xl font-bold">
                                {users.filter(u => u.plan !== "free").length}
                            </span>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <Card className="shadow-lg">
                <CardHeader>
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                        <div>
                            <CardTitle>Gerenciar Usuários</CardTitle>
                            <CardDescription>Edite planos e limites de lojas para cada usuário.</CardDescription>
                        </div>
                        <div className="relative w-full sm:w-64">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Buscar por email ou nome..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-9 bg-input"
                            />
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Usuário</TableHead>
                                <TableHead>Plano</TableHead>
                                <TableHead className="text-center">Lojas</TableHead>
                                <TableHead className="text-center">Limite</TableHead>
                                <TableHead className="text-center">Admin</TableHead>
                                <TableHead className="text-right">Ações</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredUsers.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                                        Nenhum usuário encontrado.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredUsers.map((user) => (
                                    <TableRow key={user.id}>
                                        <TableCell>
                                            <div>
                                                <p className="font-medium">{user.displayName || "Sem nome"}</p>
                                                <p className="text-sm text-muted-foreground">{user.email}</p>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant={user.plan === "free" ? "outline" : "default"}>
                                                {getPlanConfig(user.plan).name}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-center font-medium">
                                            {userStoreCounts[user.id] || 0}
                                        </TableCell>
                                        <TableCell className="text-center">
                                            {user.maxStores || getPlanConfig(user.plan).maxStores}
                                        </TableCell>
                                        <TableCell className="text-center">
                                            {user.isSuperAdmin && <Shield className="h-4 w-4 text-amber-500 mx-auto" />}
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <Button variant="ghost" size="sm" onClick={() => handleEditUser(user)}>
                                                <Edit className="h-4 w-4" />
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            <Dialog open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Editar Usuário</DialogTitle>
                        <DialogDescription>
                            {editingUser?.displayName} ({editingUser?.email})
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label>Plano</Label>
                            <Select value={editForm.plan} onValueChange={(v: UserPlan) => handlePlanChange(v)}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {PLAN_OPTIONS.map((plan) => (
                                        <SelectItem key={plan} value={plan}>
                                            {getPlanConfig(plan).name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label>Limite de Lojas (Override)</Label>
                            <Input
                                type="number"
                                min={1}
                                max={999}
                                value={editForm.maxStores}
                                onChange={(e) => setEditForm(prev => ({ ...prev, maxStores: parseInt(e.target.value) || 1 }))}
                                className="bg-input"
                            />
                            <p className="text-xs text-muted-foreground">
                                Padrão do plano: {getPlanConfig(editForm.plan).maxStores} lojas
                            </p>
                        </div>
                    </div>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline" disabled={isSaving}>Cancelar</Button>
                        </DialogClose>
                        <Button onClick={handleSaveUser} disabled={isSaving}>
                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                            Salvar
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
