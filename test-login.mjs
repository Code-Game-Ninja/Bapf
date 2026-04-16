import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

const supabase = createClient(supabaseUrl, supabaseAnonKey)

async function run() {
  console.log('Attempting to log in as admin@bpaf.com...');
  const { data, error } = await supabase.auth.signInWithPassword({
    email: 'admin@bpaf.com',
    password: 'Admin@123456',
  });
  
  if (error) {
    console.error('Login failed:', error.message);
    return;
  }
  
  console.log('Login successful! User ID:', data.user.id);

  // Now try to fetch the public user profile
  const { data: publicUser, error: errProfile } = await supabase
    .from('users')
    .select('*')
    .eq('id', data.user.id)
    .single();

  if (errProfile) {
    console.error('Error fetching public profile:', errProfile.message);
  } else {
    console.log('Public profile found:', publicUser.name, 'Role:', publicUser.role);
  }

  // Check system config
  const { data: configs, error: errConfigs } = await supabase
    .from('system_config')
    .select('*');

  if (errConfigs) {
    console.error('Error fetching system_config:', errConfigs.message);
  } else {
    console.log('system_config rows:', configs?.length);
  }
}
run()
