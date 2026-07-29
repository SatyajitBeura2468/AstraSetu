import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-living-data", () => ({
  useLivingData: () => ({
    data: null,
    envelope: null,
    error: null,
    isLoading: false,
    isRefreshing: false,
    refresh: vi.fn(),
  }),
}));

import { LaunchExperience } from "@/features/launch/launch-experience";

describe("route rendering", () => {
  it("renders the launch route with primary actions", async () => {
    render(<LaunchExperience />);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "AstraSetu" })).toBeInTheDocument(),
    );
    expect(screen.getByRole("link", { name: /Enter Command Deck/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Explore the Cosmos/i })).toBeInTheDocument();
  });
});
