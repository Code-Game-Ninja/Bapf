import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

console.log('URL:', supabaseUrl)
console.log('SERVICE_KEY:', supabaseServiceKey?.substring(0, 15) + '...')

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function run() {
  const { data, error } = await supabase.from('system_config').select('*').limit(5)
  if (error) {
    console.error('Error fetching system_config:', error)
  } else {
    console.log('system_config fetched successfully:', data.length, 'rows')
  }

  const { data: users, error: errUsers } = await supabase.from('users').select('*').limit(5)
  if (errUsers) {
    console.error('Error fetching users:', errUsers)
  } else {
    console.log('users fetched successfully:', users?.length, 'rows')
  }
}
run()
