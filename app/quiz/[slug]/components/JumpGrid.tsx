"use client";

// Numbered grid letting a student jump to any question and see which
// ones are answered. Ported from the artifact version's UX.

export interface JumpGridProps {
  totalQuestions: number;
  currentIndex: number;
  answeredIndexes: number[];
  onJump: (index: number) => void;
}

export default function JumpGrid({
  totalQuestions,
  currentIndex,
  answeredIndexes,
  onJump,
}: JumpGridProps) {
  const answered = new Set(answeredIndexes);

  return (
    <div className="jump-grid">
      {Array.from({ length: totalQuestions }, (_, i) => (
        <button
          key={i}
          aria-current={i === currentIndex}
          data-answered={answered.has(i)}
          onClick={() => onJump(i)}
        >
          {i + 1}
        </button>
      ))}
    </div>
  );
}
