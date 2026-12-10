"use client";

// Renders one question and its options (4 or 5, whichever are present),
// handles answer selection.

import type { QuestionPublic, OptionKey } from "@/types/index";

export interface QuestionCardProps {
  question: QuestionPublic;
  selected: OptionKey | null;
  onSelect: (option: OptionKey) => void;
}

// D and E are optional on Question (a bank can mix 4- and 5-option
// questions) — only render the keys that actually have non-empty text,
// same rule QuestionForm/QuestionsManager use on the admin side.
const ALL_OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D", "E"];

export default function QuestionCard({
  question,
  selected,
  onSelect,
}: QuestionCardProps) {
  const options: Partial<Record<OptionKey, string>> = {
    A: question.option_a,
    B: question.option_b,
    C: question.option_c,
    D: question.option_d,
    E: question.option_e,
  };

  const OPTION_KEYS = ALL_OPTION_KEYS.filter(
    (key) => (options[key] ?? "").trim() !== "",
  );

  return (
    <div className="question-card">
      <p className="question-text">{question.question_text}</p>
      <ul className="option-list">
        {OPTION_KEYS.map((key) => (
          <li key={key}>
            <button
              className="option-button"
              aria-pressed={selected === key}
              onClick={() => onSelect(key)}
            >
              <span className="option-key">{key}</span>
              {options[key] ?? ""}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
