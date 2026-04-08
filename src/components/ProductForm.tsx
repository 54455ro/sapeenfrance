import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { uploadProductImage, type Product } from "@/lib/supabase-helpers";
import { Loader2, Upload, X, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

export type SizeEntry = { label: string; in_stock: boolean };

type FormData = {
  name: string;
  description: string;
  price: string;
  category: string;
  image_url: string;
  in_stock: boolean;
  extra_images: string[];
  sizes: SizeEntry[];
};

interface ProductFormProps {
  product?: Product | null;
  existingImages?: string[];
  existingSizes?: SizeEntry[];
  onSubmit: (data: Omit<Product, "id" | "created_at" | "updated_at">, extraImages: string[], sizes: SizeEntry[]) => Promise<void>;
  onCancel: () => void;
}

export function ProductForm({ product, existingImages = [], existingSizes = [], onSubmit, onCancel }: ProductFormProps) {
  const [form, setForm] = useState<FormData>({
    name: product?.name ?? "",
    description: product?.description ?? "",
    price: product?.price?.toString() ?? "",
    category: product?.category ?? "",
    image_url: product?.image_url ?? "",
    in_stock: product?.in_stock ?? true,
    extra_images: existingImages,
    sizes: existingSizes,
  });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const file of Array.from(files)) {
        const url = await uploadProductImage(file);
        urls.push(url);
      }
      if (!form.image_url && urls.length > 0) {
        setForm((f) => ({ ...f, image_url: urls[0], extra_images: [...f.extra_images, ...urls.slice(1)] }));
      } else {
        setForm((f) => ({ ...f, extra_images: [...f.extra_images, ...urls] }));
      }
      toast.success(`${urls.length} image(s) uploadée(s)`);
    } catch {
      toast.error("Erreur lors de l'upload");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const removeImage = (index: number) => {
    setForm((f) => ({ ...f, extra_images: f.extra_images.filter((_, i) => i !== index) }));
  };

  const removeMainImage = () => {
    if (form.extra_images.length > 0) {
      const [newMain, ...rest] = form.extra_images;
      setForm((f) => ({ ...f, image_url: newMain, extra_images: rest }));
    } else {
      setForm((f) => ({ ...f, image_url: "" }));
    }
  };

  const addSize = () => {
    setForm((f) => ({ ...f, sizes: [...f.sizes, { label: "", in_stock: true }] }));
  };

  const updateSize = (index: number, updates: Partial<SizeEntry>) => {
    setForm((f) => ({
      ...f,
      sizes: f.sizes.map((s, i) => (i === index ? { ...s, ...updates } : s)),
    }));
  };

  const removeSize = (index: number) => {
    setForm((f) => ({ ...f, sizes: f.sizes.filter((_, i) => i !== index) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error("Le nom est requis"); return; }
    const price = parseFloat(form.price);
    if (isNaN(price) || price < 0) { toast.error("Prix invalide"); return; }

    const validSizes = form.sizes.filter((s) => s.label.trim());

    setSaving(true);
    try {
      await onSubmit({
        name: form.name.trim(),
        description: form.description.trim() || null,
        price,
        category: form.category.trim() || null,
        image_url: form.image_url || null,
        in_stock: form.in_stock,
      }, form.extra_images, validSizes);
    } finally {
      setSaving(false);
    }
  };

  const allImages = [form.image_url, ...form.extra_images].filter(Boolean);

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="name">Nom du produit *</Label>
        <Input id="name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" rows={3} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="price">Prix (€) *</Label>
          <Input id="price" type="number" step="0.01" min="0" value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="category">Catégorie</Label>
          <Input id="category" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Images ({allImages.length})</Label>
        {allImages.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {form.image_url && (
              <div className="relative h-20 w-20">
                <img src={form.image_url} alt="Principal" className="h-full w-full rounded-lg object-cover border" />
                <button type="button" onClick={removeMainImage} className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center">
                  <X className="h-3 w-3" />
                </button>
                <span className="absolute bottom-0 left-0 right-0 text-[10px] text-center bg-primary/80 text-primary-foreground rounded-b-lg">Principal</span>
              </div>
            )}
            {form.extra_images.map((url, i) => (
              <div key={i} className="relative h-20 w-20">
                <img src={url} alt={`Image ${i + 2}`} className="h-full w-full rounded-lg object-cover border" />
                <button type="button" onClick={() => removeImage(i)} className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center">
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
        <div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {uploading ? "Upload..." : "Ajouter des images"}
            <input type="file" accept="image/*" multiple className="hidden" onChange={handleImageUpload} />
          </label>
        </div>
      </div>

      {/* Sizes */}
      <div className="space-y-3">
        <Label>Tailles</Label>
        {form.sizes.map((size, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input
              placeholder="Ex: S, M, L, 42..."
              value={size.label}
              onChange={(e) => updateSize(i, { label: e.target.value })}
              className="flex-1"
            />
            <div className="flex items-center gap-1.5">
              <Switch
                checked={size.in_stock}
                onCheckedChange={(v) => updateSize(i, { in_stock: v })}
              />
              <span className="text-xs text-muted-foreground whitespace-nowrap">En stock</span>
            </div>
            <Button type="button" variant="ghost" size="icon" className="shrink-0" onClick={() => removeSize(i)}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={addSize} className="gap-1">
          <Plus className="h-3 w-3" /> Ajouter une taille
        </Button>
      </div>

      <div className="flex items-center gap-3">
        <Switch checked={form.in_stock} onCheckedChange={(v) => setForm((f) => ({ ...f, in_stock: v }))} />
        <Label>En stock</Label>
      </div>

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {product ? "Mettre à jour" : "Ajouter"}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>Annuler</Button>
      </div>
    </form>
  );
}
