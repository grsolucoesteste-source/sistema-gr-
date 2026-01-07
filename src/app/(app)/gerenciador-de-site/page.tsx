
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { db } from "@/lib/firebase";
import {
  collection,
  addDoc,
  deleteDoc,
  updateDoc,
  doc,
  query,
  orderBy,
  serverTimestamp,
  onSnapshot,
  writeBatch,
  getDocs,
  where,
} from "firebase/firestore";
import { useStore } from "@/contexts/store-context";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Trash2,
  PlusCircle,
  Edit,
  Loader2,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Save,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/shared/page-header";
import { UploadImagem } from "@/components/shared/upload-imagem";
import type { Banner, Category } from "@/lib/types";

const DEFAULT_PLACEHOLDER_IMAGE = "https://placehold.co/600x200.png";

export default function GerenciadorDeSitePage() {
  const router = useRouter();
  const { selectedStore } = useStore();
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();

  // -------- Estados principais --------
  const [banners, setBanners] = React.useState<Banner[]>([]);
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSavingOrder, setIsSavingOrder] = React.useState(false);

  // modal
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editingBanner, setEditingBanner] = React.useState<Banner | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // exclusão
  const [bannerToDelete, setBannerToDelete] = React.useState<Banner | null>(null);

  // busca
  const [search, setSearch] = React.useState("");

  // form
  const defaultFormData: Omit<Banner, "id" | "storeId" | "createdAt" | "updatedAt"> = {
    title: "",
    imageUrl: DEFAULT_PLACEHOLDER_IMAGE,
    linkTo: "",
    order: 0,
    isActive: true,
  };
  const [formData, setFormData] = React.useState(defaultFormData);

  // coleções
  const bannersCollectionRef = React.useMemo(() => {
    if (!selectedStore?.id) return null;
    return collection(db, "stores", selectedStore.id, "siteBanners");
  }, [selectedStore?.id]);

  const categoriesCollectionRef = React.useMemo(() => {
    if (!selectedStore?.id) return null;
    return collection(db, "categories");
  }, [selectedStore?.id]);


  React.useEffect(() => {
    if (!user || !bannersCollectionRef) {
      setBanners([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    const q = query(bannersCollectionRef, orderBy("order", "asc"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Banner));
        setBanners(data);
        setIsLoading(false);
      },
      (err) => {
        console.error("onSnapshot banners error:", err);
        toast({
          title: "Erro ao buscar banners",
          description:
            "Verifique as regras do Firestore para a subcoleção 'siteBanners'.",
          variant: "destructive",
        });
        setIsLoading(false);
      }
    );

    // Fetch categories
    if (categoriesCollectionRef) {
      const fetchCategories = async () => {
        try {
          const catQuery = query(categoriesCollectionRef, where("showOnWebsite", "==", true), orderBy("name"));
          const catSnap = await getDocs(catQuery);
          setCategories(catSnap.docs.map(d => ({ id: d.id, ...d.data() } as Category)));
        } catch (catErr) {
          console.error("Error fetching categories:", catErr);
          toast({ title: "Erro ao buscar categorias", variant: "destructive" });
        }
      };
      fetchCategories();
    }


    return () => unsub();
  }, [user, bannersCollectionRef, categoriesCollectionRef, toast]);


  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    if (type === "checkbox") {
      setFormData((prev) => ({ ...prev, [name]: checked as boolean }));
    } else if (type === "number") {
      const parsed = Number(value);
      setFormData((prev) => ({ ...prev, [name]: Number.isNaN(parsed) ? 0 : parsed }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const openModal = (banner?: Banner) => {
    if (banner) {
      setEditingBanner(banner);
      setFormData({
        title: banner.title || "",
        imageUrl: banner.imageUrl,
        linkTo: banner.linkTo || "",
        order: banner.order,
        isActive: banner.isActive,
      });
    } else {
      setEditingBanner(null);
      setFormData(defaultFormData);
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingBanner(null);
    setFormData(defaultFormData);
  };

  const handleCreateOrUpdate = async () => {
    if (!formData.title?.trim() || !formData.imageUrl) {
      toast({
        title: "Dados incompletos",
        description: "Título e Imagem são obrigatórios.",
        variant: "destructive",
      });
      return;
    }
    if (!bannersCollectionRef || !selectedStore?.id) {
      toast({
        title: "Erro",
        description: "Loja não selecionada ou sem conexão.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const cleanOrder = Number.isFinite(formData.order) ? formData.order : 0;
      const dataToSave = {
        title: formData.title.trim(),
        imageUrl: formData.imageUrl,
        linkTo: (formData.linkTo || "").trim(),
        order: cleanOrder,
        isActive: !!formData.isActive,
        storeId: selectedStore.id,
        updatedAt: serverTimestamp(),
      };

      if (editingBanner) {
        const bannerDocRef = doc(bannersCollectionRef, editingBanner.id);
        await updateDoc(bannerDocRef, dataToSave);
        toast({ title: "Banner atualizado!", className: "bg-emerald-600 text-white" });
      } else {
        await addDoc(bannersCollectionRef, {
          ...dataToSave,
          createdAt: serverTimestamp(),
        });
        toast({ title: "Banner criado!", className: "bg-emerald-600 text-white" });
      }
      closeModal();
    } catch (e) {
      console.error("Error saving banner:", e);
      toast({ title: "Erro ao salvar banner", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!bannerToDelete || !bannersCollectionRef) return;
    setIsSubmitting(true);
    try {
      await deleteDoc(doc(bannersCollectionRef, bannerToDelete.id));
      toast({
        title: "Banner excluído",
        description: `O banner "${bannerToDelete.title}" foi removido.`,
      });
    } catch (e) {
      console.error("Error deleting banner:", e);
      toast({ title: "Erro ao excluir", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
      setBannerToDelete(null);
    }
  };

  const filtered = React.useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return banners;
    return banners.filter((b) => (b.title || "").toLowerCase().includes(s));
  }, [banners, search]);

  const [draggingId, setDraggingId] = React.useState<string | null>(null);

  const onDragStart = (id: string) => () => setDraggingId(id);

  const onDragOver = (overId: string) => (e: React.DragEvent) => {
    e.preventDefault();
    if (!draggingId || draggingId === overId) return;
    setBanners((prev) => {
      const a = prev.findIndex((b) => b.id === draggingId);
      const b = prev.findIndex((b) => b.id === overId);
      if (a === -1 || b === -1) return prev;
      const clone = [...prev];
      const [moved] = clone.splice(a, 1);
      clone.splice(b, 0, moved);
      return clone.map((it, idx) => ({ ...it, order: idx }));
    });
  };

  const onDragEnd = () => setDraggingId(null);

  const moveItem = (id: string, dir: "up" | "down") => () => {
    setBanners((prev) => {
      const idx = prev.findIndex((b) => b.id === id);
      if (idx === -1) return prev;
      const nextIdx = dir === "up" ? idx - 1 : idx + 1;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const clone = [...prev];
      const [it] = clone.splice(idx, 1);
      clone.splice(nextIdx, 0, it);
      return clone.map((x, i) => ({ ...x, order: i }));
    });
  };

  const persistOrder = async () => {
    if (!bannersCollectionRef) return;
    setIsSavingOrder(true);
    try {
      const batch = writeBatch(db);
      banners.forEach((b, idx) => {
        const ref = doc(bannersCollectionRef, b.id);
        batch.update(ref, { order: idx, updatedAt: serverTimestamp() });
      });
      await batch.commit();
      toast({ title: "Ordem salva!", description: "A nova ordenação foi aplicada." });
    } catch (e) {
      console.error("Erro ao salvar ordem:", e);
      toast({ title: "Erro ao salvar ordem", variant: "destructive" });
    } finally {
      setIsSavingOrder(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="container py-10 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container py-8">
      <PageHeader
        title="Gerenciar Banners do Site"
        description="Adicione, edite, remova e reordene os banners da página inicial."
        actionButton={
          <div className="flex gap-2">
            <Input
              placeholder="Buscar por título..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-56"
            />
            <Button onClick={() => openModal()} disabled={!selectedStore || isLoading}>
              <PlusCircle className="mr-2 h-4 w-4" /> Adicionar Banner
            </Button>
            <Button
              variant="outline"
              onClick={persistOrder}
              disabled={isSavingOrder || isLoading || banners.length === 0}
              title="Salvar nova ordenação"
            >
              {isSavingOrder ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              Salvar ordem
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <div className="flex justify-center items-center py-10">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center text-muted-foreground py-16">
          <p>Nenhum banner encontrado.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-4">
          {filtered.map((banner, idx) => (
            <Card
              key={banner.id}
              className="p-4 relative group flex flex-col"
              draggable
              onDragStart={onDragStart(banner.id)}
              onDragOver={onDragOver(banner.id)}
              onDragEnd={onDragEnd}
            >
              <div className="absolute -left-2 top-2 rounded px-1.5 py-1 text-xs bg-muted border flex items-center gap-1">
                <GripVertical className="h-3.5 w-3.5" />
                {idx + 1}
              </div>

              <Image
                src={banner.imageUrl}
                alt={banner.title || "Banner"}
                width={600}
                height={200}
                className="rounded-md object-cover h-40 w-full mb-3 border bg-muted"
              />
              <CardTitle className="text-lg">{banner.title}</CardTitle>
              <CardDescription className="text-xs">
                Ordem: {banner.order} | {banner.isActive ? "Ativo" : "Inativo"}
              </CardDescription>
              <p className="text-sm truncate mt-1">
                <strong>Link:</strong> {banner.linkTo || "—"}
              </p>

              <div className="mt-3 flex gap-2">
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={moveItem(banner.id, "up")}
                  disabled={idx === 0 || isSavingOrder}
                  title="Mover para cima"
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={moveItem(banner.id, "down")}
                  disabled={idx === filtered.length - 1 || isSavingOrder}
                  title="Mover para baixo"
                >
                  <ArrowDown className="h-4 w-4" />
                </Button>

                <div className="ml-auto flex gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => openModal(banner)}
                    disabled={isSubmitting}
                    title="Editar"
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="destructive"
                    size="icon"
                    onClick={() => setBannerToDelete(banner)}
                    disabled={isSubmitting}
                    title="Excluir"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Modal Adicionar/Editar */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-lg bg-card">
          <DialogHeader>
            <DialogTitle className="font-headline">
              {editingBanner ? "Editar Banner" : "Novo Banner"}
            </DialogTitle>
            <DialogDescription>
              {editingBanner
                ? "Atualize os detalhes do banner."
                : "Preencha os dados do novo banner."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto pr-2">
            <UploadImagem
              setValue={(name, value) =>
                setFormData((p) => ({ ...p, [name]: value as string }))
              }
              fieldName="imageUrl"
              currentImageUrl={formData.imageUrl}
              folderPath={`stores/${selectedStore?.id}/siteBanners`}
            />

            <div className="space-y-1.5">
              <Label htmlFor="title">Título do Banner*</Label>
              <Input
                id="title"
                name="title"
                value={formData.title}
                onChange={handleInputChange}
                className="bg-input"
                disabled={isSubmitting}
                placeholder="Ex: Promoção de Verão"
              />
            </div>
            
            <div className="space-y-1.5">
              <Label htmlFor="linkTo">Link de Destino (opcional)</Label>
               <Select
                  value={formData.linkTo}
                  onValueChange={(value) => setFormData((p) => ({ ...p, linkTo: value === 'none' ? '' : value }))}
                  disabled={isSubmitting || categories.length === 0}
               >
                  <SelectTrigger className="bg-input">
                    <SelectValue placeholder="Selecione uma categoria ou cole um link" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Nenhum</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={`/produtos?categoria=${encodeURIComponent(cat.name)}`}>
                        Categoria: {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                 <Input
                  name="linkTo"
                  value={formData.linkTo}
                  onChange={handleInputChange}
                  className="bg-input mt-1"
                  disabled={isSubmitting}
                  placeholder="Ou cole um link manual aqui (ex: /produtos)"
                />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="order">Ordem de Exibição</Label>
              <Input
                id="order"
                name="order"
                type="number"
                inputMode="numeric"
                value={formData.order}
                onChange={handleInputChange}
                className="bg-input"
                disabled={isSubmitting}
              />
            </div>

            <div className="flex items-center space-x-2 pt-2">
              <Checkbox
                id="isActive"
                name="isActive"
                checked={!!formData.isActive}
                onCheckedChange={(checked) =>
                  setFormData((p) => ({ ...p, isActive: !!checked }))
                }
                disabled={isSubmitting}
              />
              <Label htmlFor="isActive" className="cursor-pointer">
                Banner Ativo (visível no site)
              </Label>
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" onClick={closeModal} disabled={isSubmitting}>
                Cancelar
              </Button>
            </DialogClose>
            <Button onClick={handleCreateOrUpdate} disabled={isSubmitting}>
              {isSubmitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              {editingBanner ? "Salvar Alterações" : "Adicionar Banner"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmação Exclusão */}
      <AlertDialog
        open={!!bannerToDelete}
        onOpenChange={(open) => !open && setBannerToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir o banner "{bannerToDelete?.title}"?
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSubmitting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={isSubmitting}
              className="bg-destructive hover:bg-destructive/90"
            >
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
