import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LearningBlock } from "../features/practice/LearningBlock";
import { MeaningMap } from "../features/practice/MeaningMap";

function renderInRouter(ui: React.ReactElement) {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
}

describe("MeaningMap and LearningBlock graceful rendering", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders MeaningMap cleanly across synonyms+antonyms, partial lists, OWS, idioms, and interactive Word Peek", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            count: 1,
            page: 1,
            page_size: 5,
            results: [
              {
                id: 99,
                item_type: "synonym",
                headword: "Frank",
                slug: "frank-synonym",
                phonetic: "",
                part_of_speech: "adjective",
                meaning: "Open, honest, and direct in speech.",
                simple_explanation: "Saying what you mean openly without hiding.",
                hindi_gloss: "स्पष्टवादी",
                synonyms: ["candid"],
                antonyms: ["evasive"],
                example_sentence: "She was frank about the timeline.",
                example_sentences: [],
                mnemonic: "",
                usage_note: "",
                emoji: "",
                difficulty: 1,
                pyq_tags: [],
                user_progress: null,
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    const view = renderInRouter(
      <MeaningMap
        headword="Candid"
        meaning="Honest and direct"
        track="synonyms"
        synonyms={["Frank", "Blunt"]}
        antonyms={["Devious", "Evasive"]}
      />,
    );
    expect(screen.getAllByText("Synonyms (similar)").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Antonyms (opposite)").length).toBeGreaterThan(0);
    expect(screen.getByText("SYNONYMS (SIMILAR)")).toBeInTheDocument();
    expect(screen.getByText("ANTONYMS (OPPOSITE)")).toBeInTheDocument();

    // Clicking synonym pill triggers inline Word Peek
    fireEvent.click(screen.getByRole("button", { name: "Frank" }));
    await screen.findByText(/Saying what you mean openly without hiding\./i);
    expect(screen.getByRole("link", { name: /Open full word card/i })).toHaveAttribute(
      "href",
      "/library/99",
    );

    // Synonyms only -> no Antonyms header/legend
    view.rerender(
      <MemoryRouter>
        <MeaningMap
          headword="Massive"
          meaning="Very large"
          track="synonyms"
          synonyms={["Huge", "Gigantic"]}
          antonyms={[]}
        />
      </MemoryRouter>,
    );
    expect(screen.getAllByText("Synonyms (similar)").length).toBeGreaterThan(0);
    expect(screen.queryByText(/Antonyms \(opposite\)/i)).not.toBeInTheDocument();

    // Antonyms only -> no Synonyms header/legend
    view.rerender(
      <MemoryRouter>
        <MeaningMap
          headword="Hostile"
          meaning="Unfriendly"
          track="antonyms"
          synonyms={[]}
          antonyms={["Amiable", "Friendly"]}
        />
      </MemoryRouter>,
    );
    expect(screen.queryByText(/Synonyms \(similar\)/i)).not.toBeInTheDocument();
    expect(screen.getAllByText("Antonyms (opposite)").length).toBeGreaterThan(0);

    // OWS
    view.rerender(
      <MemoryRouter>
        <MeaningMap
          headword="Philanthropist"
          meaning="A lover of mankind"
          track="ows"
        />
      </MemoryRouter>,
    );
    expect(screen.getByText("FULL PHRASE")).toBeInTheDocument();
    expect(screen.getByText("ONE WORD")).toBeInTheDocument();

    // Idioms
    view.rerender(
      <MemoryRouter>
        <MeaningMap
          headword="Spill the beans"
          meaning="Reveal a secret"
          track="idioms"
          emoji="🫘"
        />
      </MemoryRouter>,
    );
    expect(screen.getByText("LITERAL PICTURE")).toBeInTheDocument();
    expect(screen.getByText("REAL MEANING")).toBeInTheDocument();
  });

  it("falls back to meaning when simpleExplanation is empty, caps sentences at 3, hides missing optional sections, and feature-detects SpeechSynthesis", () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    const originalSpeech = window.speechSynthesis;
    Object.defineProperty(window, "speechSynthesis", {
      value: undefined,
      configurable: true,
    });

    const view = renderInRouter(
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

    view.rerender(
      <MemoryRouter>
        <LearningBlock
          headword="Erroneous"
          meaning="Wrong; incorrect"
          simpleExplanation="Built on a mistake, like adding 2 + 2 to get 5."
          mnemonic="Error -> Erroneous"
          usageNote="Used in formal reports"
          exampleSentences={[]}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Built on a mistake/i)).toBeInTheDocument();
    expect(screen.getByText("Error -> Erroneous")).toBeInTheDocument();
    expect(screen.getByText("Used in formal reports")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pronounce/i })).toBeInTheDocument();
    expect(screen.queryByText(/In real sentences/i)).not.toBeInTheDocument();
  });
});
