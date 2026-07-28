import { SignIn } from '@clerk/nextjs'
import { SiteHeader } from '@/components/site-header'

export default function SignInPage() {
  return (
    <>
      <SiteHeader />
      <main className="auth-page">
        <SignIn />
      </main>
    </>
  )
}
