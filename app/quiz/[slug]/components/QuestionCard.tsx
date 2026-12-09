"use client";

// Renders one question and its four options, handles answer selection.

import type { QuestionPublic, OptionKey } from "@/types/index";

export interface QuestionCardProps {
  question: QuestionPublic;
  selected: OptionKey | null;
  onSelect: (option: OptionKey) => void;
}

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];

export default function QuestionCard({
  question,
  selected,
  onSelect,
}: QuestionCardProps) {
  const options: Record<OptionKey, string> = {
    A: question.option_a,
    B: question.option_b,
    C: question.option_c,
    D: question.option_d,
  };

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
              {options[key]}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
