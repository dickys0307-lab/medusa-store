import { Metadata } from "next"
import VerifyOtp from "@modules/account/components/verify-otp"
import { getServerTranslations } from "@lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations()
  return {
    title: t.account.metaVerifyOtpTitle,
    description: t.account.metaVerifyOtpDescription,
  }
}

export default function Page() {
  return <VerifyOtp />
}
