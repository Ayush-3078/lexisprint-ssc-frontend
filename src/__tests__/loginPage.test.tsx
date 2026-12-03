import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LoginPage } from "../features/auth/LoginPage";
import { RegisterPage } from "../features/auth/RegisterPage";
import { createAppQueryClient } from "../lib/queryClient";

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = createAppQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Auth forms validation and server errors", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates LoginPage inputs client-side and supports password visibility toggle", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    renderWithQuery(<LoginPage />);

    await user.click(screen.getByRole("button", { name: /^sign in$/i }));
    expect(screen.getByText("Email is required.")).toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    const passwordInput = screen.getByLabelText("Password");
    expect(passwordInput).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: /show password/i }));
    expect(passwordInput).toHaveAttribute("type", "text");
  });

  it("displays server error from login and duplicate email error from register", async () => {
    const user = userEvent.setup();
    document.cookie = "csrftoken=testtoken; path=/";

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/auth/login/") {
          return new Response(
            JSON.stringify({
              error: {
                code: "authentication_failed",
                message: "Invalid email or password.",
                details: null,
              },
            }),
            { status: 401, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            error: {
              code: "validation_error",
              message: "Validation failed.",
              details: { email: ["An account with this email is already registered."] },
            },
          }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    const { unmount } = renderWithQuery(<LoginPage />);
    await user.type(screen.getByLabelText("Email"), "aarav@example.com");
    await user.type(screen.getByLabelText("Password"), "wrongpass");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    await waitFor(() => {
      expect(screen.getByText("Invalid email or password.")).toBeInTheDocument();
    });
    unmount();

    renderWithQuery(<RegisterPage />);
    await user.type(screen.getByLabelText("First name"), "Dup");
    await user.type(screen.getByLabelText("Surname"), "User");
    await user.type(screen.getByLabelText("Email"), "dup@example.com");
    await user.click(screen.getByRole("button", { name: /Send 6-digit code/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/an account with this email is already registered\./i),
      ).toBeInTheDocument();
    });
  });
});
