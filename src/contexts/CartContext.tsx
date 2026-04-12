import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface CartItem {
  id: string;
  name: string;
  price: number;
  image_url: string | null;
  size?: string | null;
  quantity: number;
}

interface CartContextType {
  items: CartItem[];
  addItem: (item: Omit<CartItem, "quantity">) => void;
  removeItem: (cartKey: string) => void;
  updateQuantity: (cartKey: string, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  totalPrice: number;
}

/** Unique key per product+size combo */
export function cartKey(id: string, size?: string | null) {
  return size ? `${id}__${size}` : id;
}

const CartContext = createContext<CartContextType | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [userId, setUserId] = useState<string | null>(null);

  // Listen for auth changes
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user?.id ?? null);
    });
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUserId(session?.user?.id ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Load cart from DB when user logs in
  useEffect(() => {
    if (!userId) return;
    const loadCart = async () => {
      const { data } = await supabase
        .from("cart_items")
        .select("product_id, size, quantity, products(name, price, image_url)")
        .eq("user_id", userId);
      if (!data) return;

      const dbItems: CartItem[] = data.map((row: any) => ({
        id: row.product_id,
        name: row.products?.name ?? "",
        price: row.products?.price ?? 0,
        image_url: row.products?.image_url ?? null,
        size: row.size,
        quantity: row.quantity,
      }));

      // Merge: keep local items not in DB, add DB items
      setItems((prev) => {
        const merged = [...dbItems];
        for (const local of prev) {
          const key = cartKey(local.id, local.size);
          if (!merged.find((m) => cartKey(m.id, m.size) === key)) {
            merged.push(local);
          }
        }
        return merged;
      });

      // Sync local-only items to DB
      setItems((current) => {
        const dbKeys = new Set(data.map((r: any) => cartKey(r.product_id, r.size)));
        const toSync = current.filter((i) => !dbKeys.has(cartKey(i.id, i.size)));
        if (toSync.length > 0) {
          supabase.from("cart_items").upsert(
            toSync.map((i) => ({
              user_id: userId,
              product_id: i.id,
              size: i.size ?? null,
              quantity: i.quantity,
            })),
            { onConflict: "user_id,product_id,size" }
          );
        }
        return current;
      });
    };
    loadCart();
  }, [userId]);

  const syncToDB = useCallback(
    async (product_id: string, size: string | null | undefined, quantity: number) => {
      if (!userId) return;
      if (quantity <= 0) {
        await supabase.from("cart_items").delete().match({
          user_id: userId,
          product_id,
          size: size ?? null,
        });
      } else {
        await supabase.from("cart_items").upsert(
          { user_id: userId, product_id, size: size ?? null, quantity },
          { onConflict: "user_id,product_id,size" }
        );
      }
    },
    [userId]
  );

  const addItem = useCallback(
    (item: Omit<CartItem, "quantity">) => {
      const key = cartKey(item.id, item.size);
      setItems((prev) => {
        const existing = prev.find((i) => cartKey(i.id, i.size) === key);
        const newQty = (existing?.quantity ?? 0) + 1;
        syncToDB(item.id, item.size, newQty);
        if (existing) {
          return prev.map((i) => (cartKey(i.id, i.size) === key ? { ...i, quantity: newQty } : i));
        }
        return [...prev, { ...item, quantity: 1 }];
      });
    },
    [syncToDB]
  );

  const removeItem = useCallback(
    (key: string) => {
      setItems((prev) => {
        const item = prev.find((i) => cartKey(i.id, i.size) === key);
        if (item) syncToDB(item.id, item.size, 0);
        return prev.filter((i) => cartKey(i.id, i.size) !== key);
      });
    },
    [syncToDB]
  );

  const updateQuantity = useCallback(
    (key: string, quantity: number) => {
      setItems((prev) => {
        const item = prev.find((i) => cartKey(i.id, i.size) === key);
        if (item) syncToDB(item.id, item.size, quantity);
        if (quantity <= 0) {
          return prev.filter((i) => cartKey(i.id, i.size) !== key);
        }
        return prev.map((i) => (cartKey(i.id, i.size) === key ? { ...i, quantity } : i));
      });
    },
    [syncToDB]
  );

  const clearCart = useCallback(() => {
    if (userId) {
      supabase.from("cart_items").delete().eq("user_id", userId);
    }
    setItems([]);
  }, [userId]);

  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalPrice = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return (
    <CartContext.Provider value={{ items, addItem, removeItem, updateQuantity, clearCart, totalItems, totalPrice }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
