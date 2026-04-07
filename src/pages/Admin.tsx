import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchProducts, createProduct, updateProduct, deleteProduct, addProductImage, deleteProductImage, type Product, type ProductWithImages } from "@/lib/supabase-helpers";
import { ProductForm } from "@/components/ProductForm";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useState } from "react";
import { Plus, Pencil, Trash2, ArrowLeft, Package } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";

export default function Admin() {
  const queryClient = useQueryClient();
  const { data: products, isLoading } = useQuery({ queryKey: ["products"], queryFn: fetchProducts });
  const [editing, setEditing] = useState<ProductWithImages | null>(null);
  const [showForm, setShowForm] = useState(false);

  const saveImages = async (productId: string, extraImages: string[]) => {
    // Delete existing product_images
    await supabase.from("product_images").delete().eq("product_id", productId);
    // Insert new ones
    for (let i = 0; i < extraImages.length; i++) {
      await addProductImage(productId, extraImages[i], i + 1);
    }
  };

  const addMutation = useMutation({
    mutationFn: async ({ data, extraImages }: { data: Parameters<typeof createProduct>[0]; extraImages: string[] }) => {
      const product = await createProduct(data);
      // Save main image as product_image position 0
      if (data.image_url) {
        await addProductImage(product.id, data.image_url, 0);
      }
      if (extraImages.length > 0) {
        await saveImages(product.id, extraImages.map((url, i) => url));
        // Re-insert with correct positions including main
        await supabase.from("product_images").delete().eq("product_id", product.id);
        const allUrls = [data.image_url, ...extraImages].filter(Boolean) as string[];
        for (let i = 0; i < allUrls.length; i++) {
          await addProductImage(product.id, allUrls[i], i);
        }
      }
      return product;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["products"] }); setShowForm(false); toast.success("Produit ajouté"); },
  });

  const editMutation = useMutation({
    mutationFn: async ({ id, data, extraImages }: { id: string; data: Parameters<typeof updateProduct>[1]; extraImages: string[] }) => {
      await updateProduct(id, data);
      // Rebuild product_images
      await supabase.from("product_images").delete().eq("product_id", id);
      const allUrls = [data.image_url, ...extraImages].filter(Boolean) as string[];
      for (let i = 0; i < allUrls.length; i++) {
        await addProductImage(id, allUrls[i], i);
      }
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["products"] }); setEditing(null); toast.success("Produit mis à jour"); },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteProduct,
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["products"] }); toast.success("Produit supprimé"); },
  });

  const handleDelete = (id: string) => {
    if (confirm("Supprimer ce produit ?")) deleteMutation.mutate(id);
  };

  const getExistingImages = (p: ProductWithImages) => {
    const sorted = p.product_images?.sort((a, b) => a.position - b.position) ?? [];
    // Skip the first one (main image), return the rest
    return sorted.slice(1).map((img) => img.image_url);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card sticky top-0 z-10">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/">
              <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
            </Link>
            <h1 className="text-xl font-bold text-foreground">Administration</h1>
          </div>
          <Button onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4" /> Ajouter un produit
          </Button>
        </div>
      </header>

      <main className="container py-8">
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : products && products.length > 0 ? (
          <div className="space-y-3">
            {products.map((p) => (
              <Card key={p.id} className="transition-all hover:shadow-md">
                <CardContent className="flex items-center gap-4 p-4">
                  <div className="h-16 w-16 shrink-0 rounded-lg bg-muted overflow-hidden">
                    {p.image_url ? (
                      <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Package className="h-6 w-6 text-muted-foreground/40" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-foreground truncate">{p.name}</h3>
                      {p.category && <Badge variant="secondary" className="text-xs">{p.category}</Badge>}
                      {p.product_images && p.product_images.length > 0 && (
                        <span className="text-xs text-muted-foreground">{p.product_images.length} photo(s)</span>
                      )}
                      {!p.in_stock && <Badge variant="outline" className="text-xs text-destructive border-destructive">Rupture</Badge>}
                    </div>
                    <p className="text-sm text-muted-foreground truncate">{p.description || "Aucune description"}</p>
                  </div>
                  <p className="font-bold text-primary shrink-0">
                    {p.price.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
                  </p>
                  <div className="flex gap-1 shrink-0">
                    <Button variant="ghost" size="icon" onClick={() => setEditing(p)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(p.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="text-center py-20 text-muted-foreground">
            <Package className="h-16 w-16 mx-auto mb-4 opacity-30" />
            <p className="text-lg mb-4">Aucun produit pour le moment</p>
            <Button onClick={() => setShowForm(true)}>
              <Plus className="h-4 w-4" /> Ajouter votre premier produit
            </Button>
          </div>
        )}
      </main>

      {/* Add dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Ajouter un produit</DialogTitle>
            <DialogDescription>Remplissez les informations du produit ci-dessous.</DialogDescription>
          </DialogHeader>
          <ProductForm
            onSubmit={async (data, extraImages) => { await addMutation.mutateAsync({ data, extraImages }); }}
            onCancel={() => setShowForm(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Modifier le produit</DialogTitle>
            <DialogDescription>Modifiez les informations du produit ci-dessous.</DialogDescription>
          </DialogHeader>
          {editing && (
            <ProductForm
              product={editing}
              existingImages={getExistingImages(editing)}
              onSubmit={async (data, extraImages) => { await editMutation.mutateAsync({ id: editing.id, data, extraImages }); }}
              onCancel={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
