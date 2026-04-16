import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)

async function run() {
  console.log('Logging in...');
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: 'admin@bpaf.com',
    password: 'Admin@123456',
  });
  
  if (authError) {
    console.error('Login failed:', authError.message);
    return;
  }
  
  console.log('Login successful! Role:', authData.user.app_metadata.role);

  const start = Date.now();
  console.log('Fetching dashboard stats...');
  
  try {
    const queries = [
      supabase.from("policies").select("*", { count: "exact", head: true }),
      supabase.from("customers").select("*", { count: "exact", head: true }),
      supabase.from("renewals").select("*", { count: "exact", head: true }),
      supabase.from("sales_leads").select("*", { count: "exact", head: true }),
      supabase.from("claims").select("*", { count: "exact", head: true }),
      supabase.from("service_tickets").select("*", { count: "exact", head: true }),
      supabase.from("documents").select("*", { count: "exact", head: true }),
    ];

    const results = await Promise.all(queries);
    console.log('Fetch completed in', Date.now() - start, 'ms');
    
    results.forEach((res, i) => {
      console.log(`Query ${i} status:`, res.status, 'Count:', res.count, 'Error:', res.error?.message);
    });

  } catch (err) {
    console.error('Fetch failed with exception:', err);
  }
}

run()
