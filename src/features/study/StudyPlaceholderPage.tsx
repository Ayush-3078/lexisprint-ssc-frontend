import { Link } from "react-router";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";

export function StudyPlaceholderPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md space-y-4 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Daily Study Session
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Flashcard player coming in the next step.
        </p>
        <div>
          <Link to="/dashboard">
            <Button variant="secondary">Back to Dashboard</Button>
          </Link>
        </div>
      </Card>
    </main>
  );
}
