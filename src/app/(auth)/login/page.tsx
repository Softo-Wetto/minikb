import type { Metadata } from "next";
import LoginForm from "@/components/login-form";
import LoginShelf from "@/components/login-shelf";
import MiniKbLogo from "@/components/minikb-logo";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="login-page">
      <div className="flex flex-col px-5 pb-10 pt-6 sm:px-10 lg:pb-8 lg:pt-8">
        <MiniKbLogo />
        <div className="mx-auto flex w-full max-w-[23rem] flex-1 flex-col justify-center py-8 lg:py-12">
          <h1 className="text-[2rem] font-semibold leading-tight tracking-[-0.02em] text-fg">Sign in</h1>
          <p className="mt-2 text-fg-2">Use the account your administrator set up for you.</p>
          <LoginForm />
        </div>
      </div>
      <LoginShelf />
    </div>
  );
}
