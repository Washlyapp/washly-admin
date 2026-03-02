import { redirect } from 'next/navigation';

// Root URL → always forward to Users table
export default function HomePage() {
  redirect('/users');
}
