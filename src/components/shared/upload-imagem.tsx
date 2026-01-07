
"use client";

import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Image from "next/image";
import { Loader2 } from "lucide-react";
import { storage } from "@/lib/firebase";
import { ref as storageRef, uploadBytesResumable, getDownloadURL } from "firebase/storage";

interface UploadImagemProps {
  setValue: (name: "imageUrl", value: any, options?: { shouldValidate?: boolean }) => void;
  fieldName: "imageUrl";
  currentImageUrl?: string | null;
  folderPath: string;
}

const DEFAULT_PLACEHOLDER_IMAGE = "https://placehold.co/150x150.png";

export function UploadImagem({ setValue, fieldName, currentImageUrl, folderPath }: UploadImagemProps) {
  const { toast } = useToast();
  const [uploadProgress, setUploadProgress] = useState(0);
  const [imagePreview, setImagePreview] = useState(currentImageUrl || DEFAULT_PLACEHOLDER_IMAGE);
  const [isUploading, setIsUploading] = useState(false);
  
  useEffect(() => {
    if (currentImageUrl) {
      setImagePreview(currentImageUrl);
    } else {
      setImagePreview(DEFAULT_PLACEHOLDER_IMAGE);
    }
  }, [currentImageUrl]);


  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) { // 2MB limit
      toast({ title: "Arquivo muito grande", description: "A imagem não pode exceder 2MB.", variant: "destructive"});
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setImagePreview(URL.createObjectURL(file));

    const uniqueFileName = `${Date.now()}_${file.name}`;
    const fileRef = storageRef(storage, `${folderPath}/${uniqueFileName}`);
    const uploadTask = uploadBytesResumable(fileRef, file);

    uploadTask.on(
      "state_changed",
      (snapshot) => {
        const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        setUploadProgress(progress);
      },
      (error) => {
        console.error("Erro ao enviar imagem:", error);
        toast({ title: "Erro ao enviar imagem", description: "Verifique sua conexão e as permissões do Firebase Storage.", variant: "destructive" });
        setIsUploading(false);
        setUploadProgress(0);
        setImagePreview(currentImageUrl || DEFAULT_PLACEHOLDER_IMAGE);
      },
      async () => {
        const url = await getDownloadURL(uploadTask.snapshot.ref);
        setValue(fieldName, url, { shouldValidate: true });
        setImagePreview(url);
        setIsUploading(false);
        toast({ title: "Imagem enviada com sucesso", className: "bg-emerald-600 text-white" });
      }
    );
  };

  return (
    <div className="space-y-2">
      <Label htmlFor="image-upload" className="font-semibold">Imagem Principal</Label>
       <div className="flex items-center gap-4">
        <Image 
            src={imagePreview || DEFAULT_PLACEHOLDER_IMAGE}
            alt="Preview da Imagem"
            width={100}
            height={100}
            className="rounded-md border object-cover aspect-square bg-muted"
            data-ai-hint="product image"
        />
        <div className="flex-grow space-y-2">
            <Input
                id="image-upload"
                type="file"
                accept="image/*"
                onChange={handleUploadImage}
                disabled={isUploading}
                className="block w-full text-sm file:bg-primary/10 file:text-primary file:px-4 file:py-2 file:rounded file:border-none file:font-semibold"
            />
            {isUploading && (
              <div className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <div className="w-full bg-muted rounded-full h-2">
                  <div className="bg-primary h-2 rounded-full" style={{ width: `${uploadProgress}%` }}></div>
                </div>
                <p className="text-xs text-muted-foreground">{Math.round(uploadProgress)}%</p>
              </div>
            )}
            {!isUploading && (
                <p className="text-xs text-muted-foreground">
                    Max 2MB. Recomendado: 1:1 (quadrado).
                </p>
            )}
        </div>
       </div>
    </div>
  );
}
