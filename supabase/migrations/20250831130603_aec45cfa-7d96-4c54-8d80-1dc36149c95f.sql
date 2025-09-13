-- Add explicit policy to deny anonymous users from viewing inquiries
-- This ensures anonymous users cannot access sensitive customer data
CREATE POLICY "Deny anonymous access to inquiries"
ON public.inquiries
FOR SELECT
TO anon
USING (false);

-- Update the existing admin policy to be more explicit about roles
DROP POLICY IF EXISTS "Admin users can view inquiries" ON public.inquiries;

CREATE POLICY "Only admin users can view inquiries"
ON public.inquiries
FOR SELECT  
TO authenticated
USING (is_admin_user());