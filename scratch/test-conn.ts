import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://galpqzmaikbdwxrolzpk.supabase.co';
const supabaseKey = 'sb_publishable_icvDpGHaB5TEYcCTSFnDUA_WYDNKVwp';

async function testSupabase() {
  console.log('Testing raw Supabase connectivity...');
  const supabase = createClient(supabaseUrl, supabaseKey);
  
  try {
    const { data, error } = await supabase
      .from('policies')
      .select('count', { count: 'exact', head: true });

    if (error) {
      console.error('Supabase status check error:', error);
      process.exit(1);
    }

    console.log('Supabase connectivity VERIFIED.');
    console.log('Successfully reached internal policy registry.');
    process.exit(0);
  } catch (err) {
    console.error('Connection failed:', err);
    process.exit(1);
  }
}

testSupabase();
