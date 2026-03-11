import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import { createServerClient } from '@/lib/supabase/server';

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  callbacks: {
    async signIn({ user }) {
      if (!user.email) return false;
      const db = createServerClient();
      const { data } = await db
        .from('users')
        .upsert({
          email: user.email,
          name: user.name,
          image: user.image,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'email' })
        .select('id')
        .single();
      if (data) {
        (user as Record<string, unknown>).dbId = data.id;
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user && (user as Record<string, unknown>).dbId) {
        token.dbId = (user as Record<string, unknown>).dbId;
      }
      if (!token.dbId && token.email) {
        const db = createServerClient();
        const { data } = await db
          .from('users')
          .select('id')
          .eq('email', token.email)
          .single();
        if (data) token.dbId = data.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (token.dbId) {
        session.user.id = token.dbId as string;
      }
      return session;
    },
  },
  session: { strategy: 'jwt' },
  pages: { signIn: '/login' },
});
