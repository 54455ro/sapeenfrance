
CREATE TABLE public.product_reviews (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  rating INTEGER NOT NULL DEFAULT 5,
  comment TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Reviews viewable by everyone" ON public.product_reviews FOR SELECT USING (true);
CREATE POLICY "Anyone can insert reviews" ON public.product_reviews FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update reviews" ON public.product_reviews FOR UPDATE USING (true);
CREATE POLICY "Anyone can delete reviews" ON public.product_reviews FOR DELETE USING (true);
