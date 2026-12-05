-- RBAC matrix: "Service Users (SU Users) full control" permission.
-- On for every role by default; a Super Admin can switch it off per role in the Roles & RBAC Matrix.
ALTER TABLE public.role_permissions
  ADD COLUMN IF NOT EXISTS can_manage_su_users BOOLEAN DEFAULT TRUE;

UPDATE public.role_permissions
   SET can_manage_su_users = TRUE
 WHERE can_manage_su_users IS NULL;
