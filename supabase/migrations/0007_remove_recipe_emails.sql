-- Recipes used to store the email of the member who added them, and recipe
-- rows are readable by anyone, so those emails were exposed. The site never
-- used this column. Clear it (members' emails stay in their accounts).
update public.recipes set user_email = null where user_email is not null;
