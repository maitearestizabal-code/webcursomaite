import { SignUp } from '@clerk/nextjs'
import { SiteHeader } from '@/components/site-header'

export default function SignUpPage() {
  return (
    <>
      <SiteHeader />
      <main className="auth-page">
        <SignUp />
      </main>
    </>
  )
}
