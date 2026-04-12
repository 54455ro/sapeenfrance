import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Trash2, Star, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Review {
  id: string;
  author: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

interface ReviewsTabProps {
  productId: string;
}

export function ReviewsTab({ productId }: ReviewsTabProps) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [author, setAuthor] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchReviews = async () => {
    const { data } = await supabase
      .from("product_reviews")
      .select("*")
      .eq("product_id", productId)
      .order("created_at", { ascending: false });
    setReviews(data ?? []);
    setLoading(false);
  };

  useEffect(() => {
    fetchReviews();
  }, [productId]);

  const handleAdd = async () => {
    if (!author.trim()) { toast.error("Le nom est requis"); return; }
    setSaving(true);
    const { error } = await supabase.from("product_reviews").insert({
      product_id: productId,
      author: author.trim(),
      rating,
      comment: comment.trim() || null,
    });
    if (error) {
      toast.error("Erreur lors de l'ajout");
    } else {
      toast.success("Avis ajouté");
      setAuthor("");
      setRating(5);
      setComment("");
      fetchReviews();
    }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    await supabase.from("product_reviews").delete().eq("id", id);
    toast.success("Avis supprimé");
    fetchReviews();
  };

  const renderStars = (count: number, interactive = false, onChange?: (v: number) => void) => (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star
          key={s}
          className={`h-4 w-4 ${s <= count ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"} ${interactive ? "cursor-pointer" : ""}`}
          onClick={() => interactive && onChange?.(s)}
        />
      ))}
    </div>
  );

  if (loading) return <div className="py-8 text-center text-muted-foreground">Chargement...</div>;

  return (
    <div className="space-y-5">
      {/* Add review form */}
      <div className="space-y-3 rounded-lg border p-4">
        <h3 className="text-sm font-semibold text-foreground">Ajouter un avis</h3>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>Nom *</Label>
            <Input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Jean D." />
          </div>
          <div className="space-y-1">
            <Label>Note</Label>
            {renderStars(rating, true, setRating)}
          </div>
        </div>
        <div className="space-y-1">
          <Label>Commentaire</Label>
          <Textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Super produit..." />
        </div>
        <Button type="button" size="sm" onClick={handleAdd} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Ajouter
        </Button>
      </div>

      {/* Reviews list */}
      {reviews.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground py-4">Aucun avis pour ce produit</p>
      ) : (
        <div className="space-y-2">
          {reviews.map((r) => (
            <div key={r.id} className="flex items-start gap-3 rounded-lg border p-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-foreground">{r.author}</span>
                  {renderStars(r.rating)}
                </div>
                {r.comment && <p className="mt-1 text-sm text-muted-foreground">{r.comment}</p>}
                <p className="mt-1 text-xs text-muted-foreground/60">
                  {new Date(r.created_at).toLocaleDateString("fr-FR")}
                </p>
              </div>
              <Button type="button" variant="ghost" size="icon" className="shrink-0" onClick={() => handleDelete(r.id)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
