import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { createVocabItem, type CreateVocabItemPayload } from "../../api/endpoints";
import type { VocabLibraryItem } from "../../api/types";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Input } from "../../components/Input";

interface AddWordModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (item: VocabLibraryItem) => void;
  initialHeadword?: string;
}

export function AddWordModal({
  open,
  onClose,
  onCreated,
  initialHeadword,
}: AddWordModalProps) {
  const queryClient = useQueryClient();

  const [itemType, setItemType] = useState<CreateVocabItemPayload["item_type"]>("synonym");
  const [headword, setHeadword] = useState("");
  const [meaning, setMeaning] = useState("");
  const [simpleExplanation, setSimpleExplanation] = useState("");
  const [hindiGloss, setHindiGloss] = useState("");
  const [synonymsText, setSynonymsText] = useState("");
  const [antonymsText, setAntonymsText] = useState("");
  const [sentencesText, setSentencesText] = useState("");
  const [mnemonic, setMnemonic] = useState("");
  const [usageNote, setUsageNote] = useState("");
  const [emoji, setEmoji] = useState("");
  const [difficulty, setDifficulty] = useState("2");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open && initialHeadword !== undefined) {
      setHeadword(initialHeadword);
    }
  }, [open, initialHeadword]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const mutation = useMutation({
    mutationFn: (payload: CreateVocabItemPayload) => createVocabItem(payload),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ["vocab"] });
      void queryClient.invalidateQueries({ queryKey: ["practice", "home"] });
      void queryClient.invalidateQueries({ queryKey: ["practice", "tracks"] });
      setHeadword("");
      setMeaning("");
      setSimpleExplanation("");
      setHindiGloss("");
      setSynonymsText("");
      setAntonymsText("");
      setSentencesText("");
      setMnemonic("");
      setUsageNote("");
      setEmoji("");
      setDifficulty("2");
      setLocalError(null);
      onCreated?.(created);
      onClose();
    },
  });

  if (!open) return null;

  function splitTerms(raw: string): string[] {
    return raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);

    if (!headword.trim()) {
      setLocalError("Word or phrase is required.");
      return;
    }
    if (meaning.trim().length < 5) {
      setLocalError("Meaning must be at least 5 characters.");
      return;
    }

    const sentences = sentencesText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4);

    mutation.mutate({
      item_type: itemType,
      headword: headword.trim(),
      meaning: meaning.trim(),
      simple_explanation: simpleExplanation.trim(),
      hindi_gloss: hindiGloss.trim(),
      synonyms: splitTerms(synonymsText),
      antonyms: splitTerms(antonymsText),
      example_sentences: sentences,
      mnemonic: mnemonic.trim(),
      usage_note: usageNote.trim(),
      emoji: emoji.trim(),
      difficulty: Number(difficulty) || 2,
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-word-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
    >
      <Card className="max-h-[90vh] w-full max-w-xl overflow-y-auto">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2
              id="add-word-title"
              className="font-display text-xl font-bold text-[var(--text-primary)]"
            >
              Add Word to Library
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Immediately available in Library search, Practice Arena, and quizzes.
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          <ErrorMessage error={localError ?? mutation.error} />

          <div className="grid gap-3 sm:grid-cols-[1fr_170px]">
            <Input
              label="Word or phrase"
              value={headword}
              onChange={(e) => setHeadword(e.target.value)}
              placeholder="e.g. Serene"
              required
            />
            <div className="space-y-1.5">
              <label
                htmlFor="add-word-type"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Category
              </label>
              <select
                id="add-word-type"
                value={itemType}
                onChange={(e) =>
                  setItemType(e.target.value as CreateVocabItemPayload["item_type"])
                }
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="synonym">Synonym</option>
                <option value="antonym">Antonym</option>
                <option value="ows">One-Word</option>
                <option value="idiom">Idiom &amp; Phrase</option>
              </select>
            </div>
          </div>

          <Input
            label="Meaning"
            value={meaning}
            onChange={(e) => setMeaning(e.target.value)}
            placeholder="Clear definition (at least 5 characters)"
            required
          />

          <Input
            label="Say it simply (optional)"
            value={simpleExplanation}
            onChange={(e) => setSimpleExplanation(e.target.value)}
            placeholder="Plain everyday explanation a beginner gets right away"
          />

          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              label="Hindi gloss (optional)"
              value={hindiGloss}
              onChange={(e) => setHindiGloss(e.target.value)}
              placeholder="e.g. शांत"
            />
            <Input
              label="Emoji (optional)"
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              maxLength={16}
              placeholder="e.g. 🌊"
            />
            <div className="space-y-1.5">
              <label
                htmlFor="add-word-difficulty"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Difficulty (1–5)
              </label>
              <select
                id="add-word-difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="1">1 · Everyday</option>
                <option value="2">2 · Common</option>
                <option value="3">3 · Moderate</option>
                <option value="4">4 · Challenging</option>
                <option value="5">5 · Rare</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Synonyms (comma-separated)"
              value={synonymsText}
              onChange={(e) => setSynonymsText(e.target.value)}
              placeholder="calm, peaceful, tranquil"
            />
            <Input
              label="Antonyms (comma-separated)"
              value={antonymsText}
              onChange={(e) => setAntonymsText(e.target.value)}
              placeholder="agitated, chaotic"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="add-word-sentences"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Example sentences (one per line, max 4)
            </label>
            <textarea
              id="add-word-sentences"
              rows={2}
              value={sentencesText}
              onChange={(e) => setSentencesText(e.target.value)}
              placeholder="The lake looked serene at sunrise."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-saffron)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-saffron)]/30"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Memory trick (optional)"
              value={mnemonic}
              onChange={(e) => setMnemonic(e.target.value)}
              placeholder="Quick hook to remember it"
            />
            <Input
              label="Usage note (optional)"
              value={usageNote}
              onChange={(e) => setUsageNote(e.target.value)}
              placeholder="Any tip or nuance"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={mutation.isPending}>
              Save Word
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
