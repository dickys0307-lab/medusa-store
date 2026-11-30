"use client"

import { useState } from "react"

import Register from "@modules/account/components/register"
import Login from "@modules/account/components/login"

export enum LOGIN_VIEW {
  SIGN_IN = "sign-in",
  REGISTER = "register",
}

const LoginTemplate = () => {
  const [currentView, setCurrentView] = useState("sign-in")

  return (
    <div className="flex w-full justify-center py-4 small:py-8">
      <div className="brand-card w-full max-w-lg">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <span className="brand-eyebrow">My account</span>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F3B59]">
            {currentView === LOGIN_VIEW.SIGN_IN
              ? "Welcome back"
              : "Create your account"}
          </h1>
          <p className="text-sm leading-6 text-[#5B7080]">
            {currentView === LOGIN_VIEW.SIGN_IN
              ? "Sign in to track orders, save addresses, and check out faster."
              : "Join Norda for a faster, more personal shopping experience."}
          </p>
        </div>

        {currentView === LOGIN_VIEW.SIGN_IN ? (
          <Login setCurrentView={setCurrentView} />
        ) : (
          <Register setCurrentView={setCurrentView} />
        )}
      </div>
    </div>
  )
}

export default LoginTemplate
