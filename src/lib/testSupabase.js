import { supabase } from './supabase'

export async function testSupabaseConnection() {
  const { data, error } = await supabase
    .from('employees')
    .select('*')

  if (error) {
    console.error('Supabase connection failed:', error)
    return
  }

  console.log('Supabase employees:', data)
}