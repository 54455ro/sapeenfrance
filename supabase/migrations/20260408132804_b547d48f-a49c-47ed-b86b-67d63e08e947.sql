CREATE TABLE public.product_sizes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  in_stock BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.product_sizes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Product sizes viewable by everyone" ON public.product_sizes FOR SELECT TO public USING (true);
CREATE POLICY "Anyone can insert product sizes" ON public.product_sizes FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Anyone can update product sizes" ON public.product_sizes FOR UPDATE TO public USING (true);
CREATE POLICY "Anyone can delete product sizes" ON public.product_sizes FOR DELETE TO public USING (true);