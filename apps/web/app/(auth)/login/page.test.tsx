import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const mockReplace = vi.fn();
const mockSearchParams = new URLSearchParams();
const mockGetMe = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: vi.fn() }),
  useSearchParams: () => mockSearchParams,
}));

let authState = {
  user: null as null | { id: string; email: string },
  isLoading: false,
};

vi.mock("@/platform/auth", () => ({
  useAuthStore: (selector: (s: typeof authState) => unknown) =>
    selector(authState),
}));

vi.mock("@/platform/api", () => ({
  api: {
    getMe: (...args: unknown[]) => mockGetMe(...args),
    setToken: vi.fn(),
  },
}));

import LoginPage from "./page";

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState = { user: null, isLoading: false };
    mockSearchParams.forEach((_, key) => mockSearchParams.delete(key));
    localStorage.clear();
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "google-client-id");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("renders Google-only login without email field", () => {
    render(<LoginPage />);

    expect(screen.getByText("Philosykos")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Google でログイン" }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
  });

  it("redirects authenticated users to /issues", async () => {
    authState = {
      user: { id: "user-1", email: "user@example.com" },
      isLoading: false,
    };

    render(<LoginPage />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/issues");
    });
  });

  it("shows an error when Google login is not configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");

    render(<LoginPage />);
    fireEvent.click(screen.getByRole("button", { name: "Google でログイン" }));

    expect(
      await screen.findByText("Google login is not configured"),
    ).toBeInTheDocument();
  });
});
