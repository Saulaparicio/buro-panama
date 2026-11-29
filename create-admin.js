import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://ykzdknkvpbnpxxychzmj.supabase.co';
const supabaseAnonKey = 'sb_publishable_r3JiEgvQRBxo0qNExXbkPw_cpKBKFZp';

const adminEmail = process.env.ADMIN_EMAIL || 'workspace_admin@buropanama.com';
const adminPassword = process.env.ADMIN_PASSWORD;

if (!adminPassword) {
  console.error('Error: Por favor define la variable de entorno ADMIN_PASSWORD.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function createAdmin() {
  console.log('Creating admin user...');
  
  // 1. Sign up the user
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email: adminEmail,
    password: adminPassword,
  });

  if (authError) {
    console.error('Error creating auth user:', authError.message);
    return;
  }

  console.log('User created in Auth:', authData.user?.email);

  // 2. Insert into profiles with admin role
  if (authData.user) {
    const { error: profileError } = await supabase.from('profiles').upsert({
      id: authData.user.id,
      name: 'Workspace Admin',
      role: 'admin',
      credits: 100
    });

    if (profileError) {
      console.error('Error creating profile:', profileError.message);
    } else {
      console.log('Profile created successfully with Admin role!');
    }
  }
}

createAdmin();
