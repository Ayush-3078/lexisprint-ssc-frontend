import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Input } from "../../components/Input";
import { PasswordInput } from "./PasswordInput";
import { useRegisterMutation } from "./useAuth";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  const registerMutation = useRegisterMutation();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const errors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = "Email is required.";
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = "Enter a valid email address.";
    }

    if (!password) {
      errors.password = "Password is required.";
    } else if (password.length < 8) {
      errors.password = "Password must be at least 8 characters.";
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    registerMutation.mutate({
      email: trimmedEmail,
      password,
      name: name.trim(),
    });
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            LexiSprint SSC
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Build exam-speed recall for Synonyms, Antonyms &amp; Idioms
          </p>
        </div>

        <Card>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Create your account
          </h2>

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            <ErrorMessage error={registerMutation.error} />

            <Input
              label="Name (optional)"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              placeholder="Aarav"
            />

            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={fieldErrors.email}
              autoComplete="email"
              placeholder="aspirant@example.com"
            />

            <PasswordInput
              label="Password"
              value={password}
              onChange={setPassword}
              error={fieldErrors.password}
              hint="Use at least 8 characters (letters + numbers/symbols)."
              autoComplete="new-password"
              placeholder="Choose a strong password"
            />

            <Button
              type="submit"
              className="w-full"
              isLoading={registerMutation.isPending}
            >
              Create account
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-600 dark:text-slate-400">
            Already registered?{" "}
            <Link
              to="/login"
              className="font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              Sign in
            </Link>
          </p>
        </Card>
      </div>
    </main>
  );
}
