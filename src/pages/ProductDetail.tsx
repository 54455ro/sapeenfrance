import { useQuery } from "@tanstack/react-query";
import { useParams, Link } from "react-router-dom";
import { fetchProduct } from "@/lib/supabase-helpers";
import { useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Package, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useCart } from "@/contexts/CartContext";
import { CartSheet } from "@/components/CartSheet";
import { toast } from "sonner";
import { ProductReviews } from "@/components/ProductReviews";

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: product, isLoading } = useQuery({
    queryKey: ["product", id],
    queryFn: () => fetchProduct(id!),
    enabled: !!id,
  });

  const [currentImage, setCurrentImage] = useState(0);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container py-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            <div className="aspect-square rounded-xl bg-muted animate-pulse" />
            <div className="space-y-4">
              <div className="h-8 w-2/3 bg-muted animate-pulse rounded" />
              <div className="h-10 w-1/3 bg-muted animate-pulse rounded" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <Package className="h-16 w-16 mx-auto text-muted-foreground/40" />
          <p className="text-lg text-muted-foreground">Produit introuvable</p>
          <Link to="/"><Button variant="outline"><ArrowLeft className="h-4 w-4" /> Retour</Button></Link>
        </div>
      </div>
    );
  }

  // Build images array: product_images sorted by position, fallback to image_url
  const images = product.product_images
    ?.sort((a, b) => a.position - b.position)
    .map((img) => img.image_url) ?? [];
  if (images.length === 0 && product.image_url) {
    images.push(product.image_url);
  }

  const prev = () => setCurrentImage((c) => (c === 0 ? images.length - 1 : c - 1));
  const next = () => setCurrentImage((c) => (c === images.length - 1 ? 0 : c + 1));

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card sticky top-0 z-10">
        <div className="container flex h-14 items-center justify-between">
          <Link to="/">
            <Button variant="ghost" size="sm" className="gap-1">
              <ArrowLeft className="h-4 w-4" /> Retour
            </Button>
          </Link>
          <CartSheet />
        </div>
      </header>

      <main className="container py-8 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
          {/* Left: Images */}
          <div className="space-y-4">
            {images.length > 0 ? (
              <>
                {/* Main image */}
                <div className="relative aspect-square rounded-xl overflow-hidden bg-muted">
                  <img
                    src={images[currentImage]}
                    alt={product.name}
                    className="h-full w-full object-cover"
                  />
                  {images.length > 1 && (
                    <>
                      <button
                        onClick={prev}
                        className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-card/80 backdrop-blur flex items-center justify-center shadow-md hover:bg-card transition-colors"
                      >
                        <ChevronLeft className="h-5 w-5 text-foreground" />
                      </button>
                      <button
                        onClick={next}
                        className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-card/80 backdrop-blur flex items-center justify-center shadow-md hover:bg-card transition-colors"
                      >
                        <ChevronRight className="h-5 w-5 text-foreground" />
                      </button>
                      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                        {images.map((_, i) => (
                          <button
                            key={i}
                            onClick={() => setCurrentImage(i)}
                            className={`h-2 w-2 rounded-full transition-colors ${
                              i === currentImage ? "bg-primary" : "bg-card/60"
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Thumbnails */}
                {images.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {images.map((url, i) => (
                      <button
                        key={i}
                        onClick={() => setCurrentImage(i)}
                        className={`h-16 w-16 shrink-0 rounded-lg overflow-hidden border-2 transition-colors ${
                          i === currentImage ? "border-primary" : "border-transparent"
                        }`}
                      >
                        <img src={url} alt="" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="aspect-square rounded-xl bg-muted flex items-center justify-center">
                <Package className="h-20 w-20 text-muted-foreground/30" />
              </div>
            )}

            {/* Description below images */}
            {product.description && (
              <div className="pt-4 space-y-2">
                <h2 className="text-lg font-semibold text-foreground">Description</h2>
                <p className="text-muted-foreground leading-relaxed whitespace-pre-line">{product.description}</p>
              </div>
            )}

            {/* Avis clients */}
            <ProductReviews productId={product.id} />
          </div>

          {/* Right: Product info */}
          <ProductInfo product={product} images={images} />
        </div>
      </main>
    </div>
  );
}

function ProductInfo({ product, images }: { product: any; images: string[] }) {
  const { addItem } = useCart();
  const sizes = product.product_sizes?.sort((a: any, b: any) => a.position - b.position) ?? [];
  const hasSizes = sizes.length > 0;
  const [selectedSize, setSelectedSize] = useState<string | null>(null);

  const handleAdd = () => {
    if (hasSizes && !selectedSize) {
      toast.error("Veuillez sélectionner une taille");
      return;
    }
    addItem({
      id: product.id,
      name: product.name,
      price: product.price,
      image_url: images[0] ?? null,
      size: selectedSize,
    });
    toast.success("Ajouté au panier");
  };

  return (
    <div className="space-y-6 lg:sticky lg:top-24 lg:self-start">
      <div className="space-y-3">
        {product.category && (
          <Badge className="bg-primary/90 text-primary-foreground">{product.category}</Badge>
        )}
        <h1 className="text-2xl lg:text-3xl font-bold text-foreground">{product.name}</h1>
      </div>

      <p className="text-3xl lg:text-4xl font-bold text-primary">
        {product.price.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
      </p>

      {!product.in_stock ? (
        <Badge variant="outline" className="text-destructive border-destructive text-sm">
          Rupture de stock
        </Badge>
      ) : (
        <>
          <Button size="lg" className="w-full gap-2 text-base" onClick={handleAdd}>
            <ShoppingCart className="h-5 w-5" />
            Ajouter au panier
          </Button>

          {hasSizes && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Tailles disponibles</h3>
              <div className="flex flex-wrap gap-2">
                {sizes.map((size: any) => {
                  const isSelected = selectedSize === size.label;
                  return (
                    <button
                      key={size.id}
                      disabled={!size.in_stock}
                      onClick={() => setSelectedSize(isSelected ? null : size.label)}
                      className={`text-sm px-4 py-1.5 rounded-md border-2 transition-colors font-medium ${
                        !size.in_stock
                          ? "line-through text-muted-foreground opacity-50 border-transparent cursor-not-allowed"
                          : isSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-secondary text-secondary-foreground hover:border-primary/50"
                      }`}
                    >
                      {size.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
