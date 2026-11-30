import { Metadata } from "next"
import VerifyOtp from "@modules/account/components/verify-otp"

export const metadata: Metadata = {
  title: "Verifikasi OTP",
  description: "Verifikasi kode OTP untuk menyelesaikan pendaftaran.",
}

export default function Page() {
  return <VerifyOtp />
}
