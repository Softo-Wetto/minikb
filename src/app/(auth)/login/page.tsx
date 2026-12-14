import LoginForm from "@/components/login-form";
import MiniKbLogo from "@/components/minikb-logo";

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-[22rem]">
        <MiniKbLogo markClassName="h-10 w-10 rounded-xl" wordmarkClassName="text-lg" />
        <h1 className="mt-8 text-2xl font-semibold tracking-[-0.015em] text-fg">Sign in</h1>
        <p className="mt-1.5 text-[0.9375rem] text-fg-2">Use the account your administrator set up for you.</p>
        <LoginForm />
      </div>
    </div>
  );
}
