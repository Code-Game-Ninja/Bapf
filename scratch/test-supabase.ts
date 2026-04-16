import { createClient } from '@/utils/supabase/server';
import { cookies } from 'next/headers';

async function testSupabase() {
  console.log('Testing Supabase connectivity...');
  try {
    const cookieStore = await cookies();
    const supabase = createClient(cookieStore);
    
    const { data, error } = await supabase
      .from('policies')
      .select('count')
      .limit(1);

    if (error) {
      console.error('Supabase query error:', error);
      process.exit(1);
    }

    console.log('Supabase check successful. Found data:', data);
    process.exit(0);
  } catch (err) {
    console.error('Unexpected error during Supabase check:', err);
    process.exit(1);
  }
}

testSupabase();
