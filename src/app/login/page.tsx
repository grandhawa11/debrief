import { signIn } from '@/auth';

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="w-full max-w-sm rounded-lg border bg-white p-8 text-center">
        <h1 className="text-2xl font-semibold text-gray-900 mb-2">Debrief</h1>
        <p className="text-sm text-gray-500 mb-6">Sign in to get started</p>
        <form
          action={async () => {
            'use server';
            await signIn('google', { redirectTo: '/' });
          }}
        >
          <button
            type="submit"
            className="w-full rounded-md bg-gray-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-gray-800"
          >
            Sign in with Google
          </button>
        </form>
      </div>
    </div>
  );
}
