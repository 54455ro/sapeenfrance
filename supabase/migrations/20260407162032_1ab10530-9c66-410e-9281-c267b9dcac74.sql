
CREATE TABLE public.product_images (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Product images viewable by everyone" ON public.product_images FOR SELECT USING (true);
CREATE POLICY "Anyone can insert product images" ON public.product_images FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update product images" ON public.product_images FOR UPDATE USING (true);
CREATE POLICY "Anyone can delete product images" ON public.product_images FOR DELETE USING (true);

CREATE INDEX idx_product_images_product_id ON public.product_images(product_id);
