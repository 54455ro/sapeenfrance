import type { Product } from "@/lib/supabase-helpers";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Package } from "lucide-react";

export function ProductCard({ product }: { product: Product }) {
  return (
    <Card className="group overflow-hidden transition-all duration-300 hover:shadow-lg hover:-translate-y-1">
      <div className="aspect-[4/3] overflow-hidden bg-muted relative">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Package className="h-12 w-12 text-muted-foreground/40" />
          </div>
        )}
        {product.category && (
          <Badge className="absolute top-3 left-3 bg-primary/90 text-primary-foreground">
            {product.category}
          </Badge>
        )}
      </div>
      <CardContent className="p-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-foreground line-clamp-1">{product.name}</h3>
          {!product.in_stock && (
            <Badge variant="secondary" className="text-xs shrink-0">Rupture</Badge>
          )}
        </div>
        {product.description && (
          <p className="text-sm text-muted-foreground line-clamp-2">{product.description}</p>
        )}
        <p className="text-lg font-bold text-primary">
          {product.price.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
        </p>
      </CardContent>
    </Card>
  );
}
