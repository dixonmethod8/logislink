-- reviews: readable by reviewer, reviewed driver, shipment parties, admins
DROP POLICY reviews_select_all ON public.reviews;
CREATE POLICY reviews_select_all ON public.reviews FOR SELECT TO authenticated
USING (reviewer_id = auth.uid() OR driver_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin')
  OR public.is_shipment_party(shipment_id, auth.uid()));

-- driver_profiles: readable by owner, admins, owning company, or when verified
DROP POLICY driver_profiles_select ON public.driver_profiles;
CREATE POLICY driver_profiles_select ON public.driver_profiles FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin')
  OR status = 'verified'::verification_status
  OR EXISTS (SELECT 1 FROM public.companies c WHERE c.id = driver_profiles.company_id AND c.owner_id = auth.uid()));

DROP POLICY driver_profiles_update ON public.driver_profiles;
CREATE POLICY driver_profiles_update ON public.driver_profiles FOR UPDATE TO authenticated
USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin')
  OR EXISTS (SELECT 1 FROM public.companies c WHERE c.id = driver_profiles.company_id AND c.owner_id = auth.uid()))
WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin')
  OR EXISTS (SELECT 1 FROM public.companies c WHERE c.id = driver_profiles.company_id AND c.owner_id = auth.uid()));

-- quotes: update check mirrors its USING scope
DROP POLICY quotes_update ON public.quotes;
CREATE POLICY quotes_update ON public.quotes FOR UPDATE TO authenticated
USING (driver_id = auth.uid() OR public.has_role(auth.uid(), 'admin')
  OR EXISTS (SELECT 1 FROM public.shipments s WHERE s.id = quotes.shipment_id AND s.customer_id = auth.uid()))
WITH CHECK (driver_id = auth.uid() OR public.has_role(auth.uid(), 'admin')
  OR EXISTS (SELECT 1 FROM public.shipments s WHERE s.id = quotes.shipment_id AND s.customer_id = auth.uid()));

-- shipments: update check mirrors its USING scope
DROP POLICY shipments_update ON public.shipments;
CREATE POLICY shipments_update ON public.shipments FOR UPDATE TO authenticated
USING (customer_id = auth.uid() OR driver_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
WITH CHECK (customer_id = auth.uid() OR driver_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- shipment_contracts: update check mirrors its USING scope
DROP POLICY contracts_update ON public.shipment_contracts;
CREATE POLICY contracts_update ON public.shipment_contracts FOR UPDATE TO authenticated
USING (customer_id = auth.uid() OR transporter_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
WITH CHECK (customer_id = auth.uid() OR transporter_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- vehicles: update check mirrors its USING scope
DROP POLICY vehicles_update_own ON public.vehicles;
CREATE POLICY vehicles_update_own ON public.vehicles FOR UPDATE TO authenticated
USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin')
  OR EXISTS (SELECT 1 FROM public.companies c WHERE c.id = vehicles.company_id AND c.owner_id = auth.uid()))
WITH CHECK (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin')
  OR EXISTS (SELECT 1 FROM public.companies c WHERE c.id = vehicles.company_id AND c.owner_id = auth.uid()));

-- shipment_legs: update check mirrors its USING scope
DROP POLICY legs_update ON public.shipment_legs;
CREATE POLICY legs_update ON public.shipment_legs FOR UPDATE TO authenticated
USING (public.is_shipment_party(shipment_id, auth.uid()) OR transporter_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin')
  OR (transporter_id IS NULL AND (public.has_role(auth.uid(), 'driver') OR public.has_role(auth.uid(), 'company'))))
WITH CHECK (public.is_shipment_party(shipment_id, auth.uid()) OR transporter_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin')
  OR (transporter_id IS NULL AND (public.has_role(auth.uid(), 'driver') OR public.has_role(auth.uid(), 'company'))));

-- cargo-photos storage: bind reads to uploader folder, shipment party, or admin
DROP POLICY cargo_photos_select_auth ON storage.objects;
CREATE POLICY cargo_photos_select_auth ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'cargo-photos'
  AND ((storage.foldername(name))[1] = (auth.uid())::text
    OR public.has_role(auth.uid(), 'admin')
    OR ((storage.foldername(name))[2] IS NOT NULL
        AND public.is_shipment_party(((storage.foldername(name))[2])::uuid, auth.uid()))));