"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowBigUp, Eye, EyeOff, Loader2 } from "lucide-react";
import { Notice } from "@/components/ui";
import { describeError } from "@/lib/errors";
import { signInWithPassword } from "@/lib/pocketbase/client";

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  function checkCapsLock(event: React.KeyboardEvent) {
    setCapsLock(event.getModifierState("CapsLock"));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      await signInWithPassword(email, password);
      router.replace("/");
      router.refresh();
    } catch (error) {
      const status = (error as { status?: number }).status;
      // PocketBase answers a wrong email or password with 400 "Failed to authenticate."
      setMessage(
        status === 400
          ? "That email and password don't match an account. Check them and try again."
          : describeError(error, "Couldn't sign you in. Try again."),
      );
      setAttempt((value) => value + 1);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={loading} className="mt-8 space-y-5">
      <div>
        <label className="label" htmlFor="login-email">Email</label>
        <input
          id="login-email"
          className="field field-lg"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          autoFocus
          required
        />
      </div>

      <div>
        <label className="label" htmlFor="login-password">Password</label>
        <div className="relative">
          <input
            id="login-password"
            className="field field-lg pr-12"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={checkCapsLock}
            onKeyUp={checkCapsLock}
            onBlur={() => setCapsLock(false)}
            autoComplete="current-password"
            aria-describedby={capsLock ? "login-caps-lock" : undefined}
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            className="btn btn-ghost btn-icon btn-sm absolute right-1.5 top-1/2 -translate-y-1/2 text-fg-3"
            aria-label={showPassword ? "Hide password" : "Show password"}
            title={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {capsLock && (
          <p id="login-caps-lock" className="mt-2 flex items-center gap-1.5 text-sm text-amber-300">
            <ArrowBigUp className="h-4 w-4" />
            Caps Lock is on
          </p>
        )}
      </div>

      {message && (
        <Notice key={attempt} tone="error" title="Couldn't sign you in" className="animate-shake">
          {message}
        </Notice>
      )}

      <button type="submit" disabled={loading} className="btn btn-primary btn-lg w-full">
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        {loading ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
