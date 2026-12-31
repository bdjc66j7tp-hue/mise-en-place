'use server'
// Admin support actions. Each one re-checks that the caller is an admin
// (Server Actions can be called directly), and the database checks again.
// Every change is written to the admin log by the database.
import { revalidatePath } from 'next/cache'
import { getAdmin } from '@/lib/admin'

const VISIBILITY = ['public', 'private', 'draft'] as const

export async function setRecipeVisibility(memberId: string, recipeId: string, formData: FormData) {
  const admin = await getAdmin()
  if (!admin.ok) throw new Error('Admins only')
  const visibility = String(formData.get('visibility'))
  if (!VISIBILITY.includes(visibility as (typeof VISIBILITY)[number])) throw new Error('Unknown status')
  const { error } = await admin.supabase.from('recipes').update({ visibility }).eq('id', recipeId).eq('user_id', memberId)
  if (error) throw new Error(error.message)
  revalidatePath(`/admin/members/${memberId}`)
}

export async function setProfileVisibility(memberId: string, formData: FormData) {
  const admin = await getAdmin()
  if (!admin.ok) throw new Error('Admins only')
  const isPublic = formData.get('is_public') === 'true'
  const { error } = await admin.supabase.from('profiles').update({ is_public: isPublic }).eq('id', memberId)
  if (error) throw new Error(error.message)
  revalidatePath(`/admin/members/${memberId}`)
}

export async function deleteComment(memberId: string, commentId: string) {
  const admin = await getAdmin()
  if (!admin.ok) throw new Error('Admins only')
  const { error } = await admin.supabase.from('comments').delete().eq('id', commentId).eq('user_id', memberId)
  if (error) throw new Error(error.message)
  revalidatePath(`/admin/members/${memberId}`)
}
