import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Product = Tables<"products">;
export type ProductImage = Tables<"product_images">;

export async function fetchProducts() {
  const { data, error } = await supabase
    .from("products")
    .select("*, product_images(*), product_sizes(*)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function fetchProduct(id: string) {
  const { data, error } = await supabase
    .from("products")
    .select("*, product_images(*), product_sizes(*)")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
}

export type ProductWithImages = Awaited<ReturnType<typeof fetchProduct>>;

export async function createProduct(product: Omit<Product, "id" | "created_at" | "updated_at">) {
  const { data, error } = await supabase.from("products").insert(product).select().single();
  if (error) throw error;
  return data;
}

export async function updateProduct(id: string, product: Partial<Omit<Product, "id" | "created_at" | "updated_at">>) {
  const { data, error } = await supabase.from("products").update(product).eq("id", id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteProduct(id: string) {
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw error;
}

export async function uploadProductImage(file: File) {
  const ext = file.name.split(".").pop();
  const name = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("product-images").upload(name, file);
  if (error) throw error;
  const { data } = supabase.storage.from("product-images").getPublicUrl(name);
  return data.publicUrl;
}

export async function addProductImage(productId: string, imageUrl: string, position: number) {
  const { error } = await supabase.from("product_images").insert({ product_id: productId, image_url: imageUrl, position });
  if (error) throw error;
}

export async function deleteProductImage(id: string) {
  const { error } = await supabase.from("product_images").delete().eq("id", id);
  if (error) throw error;
}

export async function saveProductSizes(productId: string, sizes: { label: string; in_stock: boolean }[]) {
  await supabase.from("product_sizes").delete().eq("product_id", productId);
  if (sizes.length > 0) {
    const rows = sizes.map((s, i) => ({ product_id: productId, label: s.label, position: i, in_stock: s.in_stock }));
    const { error } = await supabase.from("product_sizes").insert(rows);
    if (error) throw error;
  }
}
