
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PlusCircle, Edit, Trash2, Loader2, Check, X } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, where, orderBy } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useStore } from "@/contexts/store-context";
import type { Category } from "@/lib/types";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

type CategoryFormData = Omit<Category, 'id' | 'storeId'>;

export default function CategoriasPage() {
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editingCategory, setEditingCategory] = React.useState<Category | null>(null);
  
  const defaultFormData: Partial<CategoryFormData> = { name: "", parentId: null, showOnWebsite: false };
  const [formData, setFormData] = React.useState<Partial<CategoryFormData>>(defaultFormData);

  const [isLoading, setIsLoading] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedStore } = useStore();

  const categoriesCollectionRef = React.useMemo(() => {
    if (!user || !selectedStore) return null;
    return collection(db, "categories");
  }, [user, selectedStore]);

  const fetchCategories = React.useCallback(async () => {
    if (!categoriesCollectionRef || !selectedStore) {
      setIsLoading(false);
      setCategories([]);
      return;
    }
    setIsLoading(true);
    try {
      const q = query(categoriesCollectionRef, where("storeId", "==", selectedStore.id), orderBy("name"));
      const data = await getDocs(q);
      const fetchedCategories: Category[] = data.docs.map((doc) => ({
        ...(doc.data() as Omit<Category, 'id'>),
        id: doc.id,
      }));
      setCategories(fetchedCategories);
    } catch (error) {
      console.error("Error fetching categories:", error);
      toast({ title: "Erro ao buscar categorias", description: "Tente recarregar a página.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [categoriesCollectionRef, selectedStore, toast]);

  React.useEffect(() => {
    if (user && selectedStore) {
      fetchCategories();
    } else {
      setIsLoading(false);
      setCategories([]);
    }
  }, [user, selectedStore, fetchCategories]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (name: keyof CategoryFormData, value: string | null) => {
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSwitchChange = (checked: boolean) => {
    setFormData(prev => ({ ...prev, showOnWebsite: checked }));
  };

  const handleSubmit = async () => {
    if (!formData.name) {
      toast({ title: "Erro de Validação", description: "O nome da categoria é obrigatório.", variant: "destructive" });
      return;
    }
    if (!categoriesCollectionRef || !selectedStore) {
        toast({ title: "Erro", description: "Não foi possível conectar ao banco de dados ou loja não selecionada.", variant: "destructive" });
        return;
    }
    setIsSubmitting(true);
    try {
      const categoryDataSubmit: Omit<Category, 'id'> = {
        name: formData.name || "Nova Categoria",
        parentId: formData.parentId || null,
        showOnWebsite: formData.showOnWebsite || false,
        storeId: selectedStore.id,
      };

      if (editingCategory) {
        const categoryDoc = doc(db, "categories", editingCategory.id);
        await updateDoc(categoryDoc, categoryDataSubmit as Partial<Category>);
        toast({ title: "Categoria atualizada!", description: "Os dados da categoria foram salvos." });
      } else {
        await addDoc(categoriesCollectionRef, categoryDataSubmit);
        toast({ title: "Categoria adicionada!", description: "Nova categoria registrada com sucesso." });
      }
      fetchCategories();
      closeModal();
    } catch (error) {
      console.error("Error submitting category:", error);
      toast({ title: "Erro ao salvar", description: "Não foi possível salvar os dados da categoria.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openModal = (category?: Category) => {
    if (category) {
      setEditingCategory(category);
      setFormData({ 
          name: category.name,
          parentId: category.parentId || null,
          showOnWebsite: category.showOnWebsite || false,
      });
    } else {
      setEditingCategory(null);
      setFormData(defaultFormData);
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingCategory(null);
    setFormData({});
  };

  const handleDelete = async (categoryId: string) => {
    if (!selectedStore) {
        toast({ title: "Erro", description: "Nenhuma loja selecionada.", variant: "destructive" });
        return;
    }
    // Check if category is a parent
    const isParent = categories.some(c => c.parentId === categoryId);
    if(isParent) {
        toast({ title: "Ação Bloqueada", description: "Não é possível excluir uma categoria que possui subcategorias. Remova as subcategorias primeiro.", variant: "destructive" });
        return;
    }

    setIsSubmitting(true);
    try {
      const categoryDoc = doc(db, "categories", categoryId);
      await deleteDoc(categoryDoc);
      toast({ title: "Categoria excluída!", description: "A categoria foi removida com sucesso." });
      fetchCategories();
    } catch (error) {
      console.error("Error deleting category:", error);
      toast({ title: "Erro ao excluir", description: "Não foi possível remover a categoria.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading && !selectedStore) {
    return (
      <div className="container mx-auto py-8 flex justify-center items-center h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ml-2">Aguardando seleção da loja...</p>
      </div>
    );
  }

  const parentCategories = categories.filter(c => !c.parentId);

  return (
    <div className="container mx-auto py-8">
      <PageHeader
        title="Categorias de Produtos"
        description="Gerencie as categorias e subcategorias dos seus produtos."
        actionButton={
          <Button onClick={() => openModal()} className="bg-primary hover:bg-primary/90 text-primary-foreground" disabled={!selectedStore || isLoading}>
            <PlusCircle className="mr-2 h-4 w-4" /> Nova Categoria
          </Button>
        }
      />

      {isLoading && selectedStore ? (
         <div className="flex justify-center items-center py-10">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
         </div>
      ): (
        <Card className="shadow-xl">
            <CardContent className="p-0">
            <Table>
                <TableHeader>
                <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Categoria Pai</TableHead>
                    <TableHead className="text-center">Visível no Site</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                </TableRow>
                </TableHeader>
                <TableBody>
                {categories.length === 0 ? (
                    <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                        Nenhuma categoria cadastrada para esta loja.
                    </TableCell>
                    </TableRow>
                ) : (
                    categories.map((category) => (
                    <TableRow key={category.id}>
                        <TableCell className="font-medium">{category.name}</TableCell>
                        <TableCell className="text-muted-foreground">{categories.find(c => c.id === category.parentId)?.name || '-'}</TableCell>
                        <TableCell className="text-center">
                            {category.showOnWebsite ? 
                                <Badge variant="default"><Check className="h-4 w-4 mr-1"/> Sim</Badge> : 
                                <Badge variant="secondary"><X className="h-4 w-4 mr-1"/> Não</Badge>}
                        </TableCell>
                        <TableCell className="text-right space-x-2">
                        <Button variant="outline" size="icon" onClick={() => openModal(category)} disabled={isSubmitting}>
                            <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="destructive" size="icon" onClick={() => handleDelete(category.id)} disabled={isSubmitting}>
                            {isSubmitting && editingCategory?.id === category.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <Trash2 className="h-4 w-4" />}
                        </Button>
                        </TableCell>
                    </TableRow>
                    ))
                )}
                </TableBody>
            </Table>
            </CardContent>
        </Card>
      )}

      <Dialog open={isModalOpen} onOpenChange={(isOpen) => { if (!isOpen) closeModal(); else setIsModalOpen(isOpen);}}>
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle className="font-headline">{editingCategory ? "Editar Categoria" : "Nova Categoria"}</DialogTitle>
            <DialogDescription>
              {editingCategory ? "Atualize os detalhes da categoria." : "Adicione uma nova categoria."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">Nome da Categoria*</Label>
              <Input id="name" name="name" value={formData.name || ""} onChange={handleInputChange} className="bg-input" disabled={isSubmitting} />
            </div>
            <div className="space-y-1.5">
                <Label htmlFor="parentId">Categoria Pai (opcional)</Label>
                <Select
                    value={formData.parentId || "none"}
                    onValueChange={(value) => handleSelectChange('parentId', value === "none" ? null : value)}
                    disabled={isSubmitting}
                >
                    <SelectTrigger className="bg-input">
                        <SelectValue placeholder="Nenhuma (Categoria Principal)"/>
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="none">Nenhuma (Categoria Principal)</SelectItem>
                        {parentCategories.filter(c => c.id !== editingCategory?.id).map(cat => (
                            <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
            <div className="flex items-center space-x-3 pt-2">
                <Switch 
                    id="showOnWebsite" 
                    checked={formData.showOnWebsite || false} 
                    onCheckedChange={handleSwitchChange}
                    disabled={isSubmitting}
                />
                <Label htmlFor="showOnWebsite" className="cursor-pointer">
                    Exibir esta categoria no site público
                </Label>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" onClick={closeModal} disabled={isSubmitting}>Cancelar</Button>
            </DialogClose>
            <Button onClick={handleSubmit} className="bg-primary hover:bg-primary/90 text-primary-foreground" disabled={isSubmitting}>
               {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {editingCategory ? "Salvar Alterações" : "Adicionar Categoria"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
