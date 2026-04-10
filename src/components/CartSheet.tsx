import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useCart, cartKey } from "@/contexts/CartContext";
import { ArrowLeft, Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const SHIPPING_FEE = 6;

export function CartSheet() {
  const { items, totalItems, totalPrice, updateQuantity, removeItem, clearCart } = useCart();
  const [showCheckout, setShowCheckout] = useState(false);
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "", address: "" });

  const handleChange = (field: string, value: string) => setForm((p) => ({ ...p, [field]: value }));

  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!form.firstName || !form.lastName || !form.email || !form.phone || !form.address) {
      toast.error("Veuillez remplir tous les champs");
      return;
    }
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("submit-order", {
        body: {
          ...form,
          items: items.map((i) => ({ name: i.name, size: i.size, quantity: i.quantity, price: i.price })),
          totalPrice,
          shippingFee: SHIPPING_FEE,
        },
      });
      if (error) throw error;
      if (!data?.success) {
        console.error("submit-order rejected:", data);
        toast.error(typeof data?.message === "string" ? data.message : "Erreur lors de l'envoi de la commande");
        return;
      }
      toast.success("Commande envoyée avec succès !");
      clearCart();
      setShowCheckout(false);
      setForm({ firstName: "", lastName: "", email: "", phone: "", address: "" });
    } catch (e) {
      console.error(e);
      toast.error("Erreur lors de l'envoi de la commande");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet onOpenChange={(open) => { if (!open) setShowCheckout(false); }}>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" className="relative">
          <ShoppingCart className="h-5 w-5" />
          {totalItems > 0 && (
            <Badge className="absolute -top-2 -right-2 h-5 w-5 p-0 flex items-center justify-center text-[10px]">
              {totalItems}
            </Badge>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="flex flex-col">
        <SheetHeader>
          <SheetTitle>
            {showCheckout ? (
              <button onClick={() => setShowCheckout(false)} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                <ArrowLeft className="h-4 w-4" /> Retour au panier
              </button>
            ) : (
              `Panier (${totalItems})`
            )}
          </SheetTitle>
        </SheetHeader>

        {items.length === 0 && !showCheckout ? (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-muted-foreground">Votre panier est vide</p>
          </div>
        ) : showCheckout ? (
          /* Checkout form */
          <div className="flex-1 flex flex-col">
            <div className="flex-1 overflow-y-auto space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="lastName">Nom</Label>
                <Input id="lastName" placeholder="Dupont" value={form.lastName} onChange={(e) => handleChange("lastName", e.target.value)} maxLength={100} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="firstName">Prénom</Label>
                <Input id="firstName" placeholder="Jean" value={form.firstName} onChange={(e) => handleChange("firstName", e.target.value)} maxLength={100} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Adresse mail</Label>
                <Input id="email" type="email" placeholder="jean@exemple.fr" value={form.email} onChange={(e) => handleChange("email", e.target.value)} maxLength={255} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Numéro de téléphone</Label>
                <Input id="phone" type="tel" placeholder="06 12 34 56 78" value={form.phone} onChange={(e) => handleChange("phone", e.target.value)} maxLength={20} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="address">Adresse de domicile</Label>
                <Input id="address" placeholder="12 rue de Paris, 75001 Paris" value={form.address} onChange={(e) => handleChange("address", e.target.value)} maxLength={300} />
              </div>
            </div>

            <div className="border-t pt-4 space-y-2">
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Sous-total</span>
                <span>{totalPrice.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}</span>
              </div>
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Livraison</span>
                <span>{SHIPPING_FEE.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}</span>
              </div>
              <div className="flex justify-between text-lg font-bold">
                <span className="text-foreground">Total</span>
                <span className="text-primary">{(totalPrice + SHIPPING_FEE).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}</span>
              </div>
              <Button className="w-full" size="lg" onClick={handleSubmit} disabled={submitting}>
                {submitting ? "Envoi en cours…" : "Confirmer la commande"}
              </Button>
            </div>
          </div>
        ) : (
          /* Cart items */
          <>
            <div className="flex-1 overflow-y-auto space-y-4 py-4">
              {items.map((item) => (
                <div key={cartKey(item.id, item.size)} className="flex gap-3 items-start">
                  <div className="h-16 w-16 shrink-0 rounded-lg overflow-hidden bg-muted">
                    {item.image_url ? (
                      <img src={item.image_url} alt={item.name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center text-muted-foreground/30">
                        <ShoppingCart className="h-6 w-6" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="text-sm font-medium text-foreground truncate">
                      {item.name}{item.size ? ` — ${item.size}` : ""}
                    </p>
                    <p className="text-sm font-bold text-primary">
                      {item.price.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
                    </p>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => updateQuantity(cartKey(item.id, item.size), item.quantity - 1)}>
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="text-sm w-6 text-center text-foreground">{item.quantity}</span>
                      <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => updateQuantity(cartKey(item.id, item.size), item.quantity + 1)}>
                        <Plus className="h-3 w-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive ml-auto" onClick={() => removeItem(cartKey(item.id, item.size))}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t pt-4 space-y-3">
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Sous-total</span>
                <span>{totalPrice.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}</span>
              </div>
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Livraison</span>
                <span>{SHIPPING_FEE.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}</span>
              </div>
              <div className="flex justify-between text-lg font-bold">
                <span className="text-foreground">Total</span>
                <span className="text-primary">{(totalPrice + SHIPPING_FEE).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}</span>
              </div>
              <Button className="w-full" size="lg" onClick={() => setShowCheckout(true)}>
                Paiement
              </Button>
              <Button variant="outline" size="sm" onClick={clearCart} className="w-full">
                Vider le panier
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
