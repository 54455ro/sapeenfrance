import { useQuery } from "@tanstack/react-query";
import { fetchProducts } from "@/lib/supabase-helpers";
import { ProductCard } from "@/components/ProductCard";
import { Input } from "@/components/ui/input";
import { useMemo, useState } from "react";
import { Search, ShoppingBag } from "lucide-react";
import { Search, ShoppingBag, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CartSheet } from "@/components/CartSheet";
import { useNavigate } from "react-router-dom";

export default function Catalog() {
  const navigate = useNavigate();
  const { data: products, isLoading } = useQuery({
    queryKey: ["products"],
    queryFn: fetchProducts,
@@ -37,49 +39,58 @@
            <ShoppingBag className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold text-foreground">Catalogue</span>
          </div>
          <CartSheet />
          <div className="flex items-center gap-2">
            <CartSheet />
            <button
              onClick={() => navigate("/auth")}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background text-foreground hover:bg-muted transition-colors"
              aria-label="Créer un compte"
            >
              <UserRound className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="container py-8 space-y-6">
        <div className="relative max-w-md mx-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher un produit..."
            className="pl-10"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {categories.length > 0 && (
          <div className="flex flex-wrap gap-2 justify-center">
            <Badge
              variant={selectedCategory === null ? "default" : "outline"}
              className="cursor-pointer text-sm px-4 py-1.5"
              onClick={() => setSelectedCategory(null)}
            >
              Tout
            </Badge>
            {categories.map((cat) => (
              <Badge
                key={cat}
                variant={selectedCategory === cat ? "default" : "outline"}
                className="cursor-pointer text-sm px-4 py-1.5"
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </Badge>
            ))}
          </div>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-[4/3] rounded-xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : filtered && filtered.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filtered.map((product) => (
