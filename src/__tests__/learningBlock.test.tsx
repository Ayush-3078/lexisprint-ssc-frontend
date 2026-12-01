import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LearningBlock } from "../features/practice/LearningBlock";
import { MeaningMap } from "../features/practice/MeaningMap";

describe("MeaningMap and LearningBlock graceful rendering", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders MeaningMap cleanly across synonyms+antonyms, partial lists, OWS, and idioms", () => {
    const { rerender } = render(
      <MeaningMap
        headword="Candid"
        meaning="Honest and direct"
        track="synonyms"
        synonyms={["Frank", "Blunt"]}
        antonyms={["Devious", "Evasive"]}
      />,
    );
    expect(screen.getByText("Same sense")).toBeInTheDocument();
    expect(screen.getByText("Opposite")).toBeInTheDocument();
    expect(screen.getByText("Frank")).toBeInTheDocument();
    expect(screen.getByText("Devious")).toBeInTheDocument();

    // Synonyms only -> no Opposite legend
    rerender(
      <MeaningMap
        headword="Massive"
        meaning="Very large"
        track="synonyms"
        synonyms={["Huge", "Gigantic"]}
        antonyms={[]}
      />,
    );
    expect(screen.getByText("Same sense")).toBeInTheDocument();
    expect(screen.queryByText("Opposite")).not.toBeInTheDocument();

    // Antonyms only -> no Same sense legend
    rerender(
      <MeaningMap
        headword="Hostile"
        meaning="Unfriendly"
        track="antonyms"
        synonyms={[]}
        antonyms={["Amiable", "Friendly"]}
      />,
    );
    expect(screen.queryByText("Same sense")).not.toBeInTheDocument();
    expect(screen.getByText("Opposite")).toBeInTheDocument();

    // OWS
    rerender(
      <MeaningMap
        headword="Philanthropist"
        meaning="A lover of mankind"
        track="ows"
      />,
    );
    expect(screen.getByText("FULL PHRASE")).toBeInTheDocument();
    expect(screen.getByText("ONE WORD")).toBeInTheDocument();

    // Idioms
    rerender(
      <MeaningMap
        headword="Spill the beans"
        meaning="Reveal a secret"
        track="idioms"
        emoji="🫘"
      />,
    );
    expect(screen.getByText("LITERAL PICTURE")).toBeInTheDocument();
    expect(screen.getByText("REAL MEANING")).toBeInTheDocument();
  });

  it("falls back to meaning when simpleExplanation is empty, caps sentences at 3, hides missing optional sections, and feature-detects SpeechSynthesis", () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    const originalSpeech = window.speechSynthesis;
    // Remove speechSynthesis to verify Listen/Pronounce stays hidden
    Object.defineProperty(window, "speechSynthesis", {
      value: undefined,
      configurable: true,
    });

    const { rerender } = render(
      <LearningBlock
        headword="Erroneous"
        meaning="Wrong; incorrect"
        simpleExplanation=""
        exampleSentences={[
          "An erroneous belief spread quickly.",
          "The erroneous bill was corrected.",
          "Erroneous data delayed the report.",
          "A fourth sentence should not be rendered.",
        ]}
        mnemonic=""
        usageNote=""
        synonyms={["False"]}
      />,
    );

    expect(screen.getByText("Say it simply")).toBeInTheDocument();
    expect(screen.getByText("Wrong; incorrect")).toBeInTheDocument();
    expect(screen.queryByText(/A fourth sentence/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Memory trick/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Usage & exam trap note/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Pronounce/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Copy example 1/i }));
    expect(writeText).toHaveBeenCalledWith("An erroneous belief spread quickly.");

    // Restore speechSynthesis + add SpeechSynthesisUtterance if needed
    Object.defineProperty(window, "speechSynthesis", {
      value: originalSpeech ?? { cancel: vi.fn(), speak: vi.fn() },
      configurable: true,
    });
    if (typeof window.SpeechSynthesisUtterance === "undefined") {
      Object.defineProperty(window, "SpeechSynthesisUtterance", {
        value: class {
          rate = 1;
          text: string;
          constructor(text: string) {
            this.text = text;
          }
        },
        configurable: true,
      });
    }

    rerender(
      <LearningBlock
        headword="Erroneous"
        meaning="Wrong; incorrect"
        simpleExplanation="Built on a mistake, like adding 2 + 2 to get 5."
        mnemonic="Error -> Erroneous"
        usageNote="Used in formal reports"
        exampleSentences={[]}
      />,
    );

    expect(screen.getByText(/Built on a mistake/i)).toBeInTheDocument();
    expect(screen.getByText("Error -> Erroneous")).toBeInTheDocument();
    expect(screen.getByText("Used in formal reports")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pronounce/i })).toBeInTheDocument();
    expect(screen.queryByText(/In real sentences/i)).not.toBeInTheDocument();
  });
});
