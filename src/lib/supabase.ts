import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://pzfwpfwotjwufrknbmjq.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB6ZndwZndvdGp3dWZya25ibWpxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk4NjIwNjksImV4cCI6MjA5NTQzODA2OX0.pKeSf4Z4xcc-W_gVbv7kX7e2ihIQ7tUoKq9_wzn6_EM';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
