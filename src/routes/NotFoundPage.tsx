import { Link } from "react-router";
import { Button } from "../components/Button";
import { Card } from "../components/Card";

export function NotFoundPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md space-y-4 text-center">
        <p className="font-mono text-3xl font-bold text-indigo-600 dark:text-indigo-400">
          404
        </p>
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Page not found
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          The page you are looking for does not exist.
        </p>
        <div>
          <Link to="/">
            <Button>Go home</Button>
          </Link>
        </div>
      </Card>
    </main>
  );
}
