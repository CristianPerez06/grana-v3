'use server'

import { signOut } from '@grana/backend'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { serverClients } from '@/lib/backend/server'

export const logoutAction = async () => {
  const { auth } = await serverClients()
  await signOut(auth)
  revalidatePath('/', 'layout')
  redirect('/login')
}
