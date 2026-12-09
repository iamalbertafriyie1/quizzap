"use client";

// Captures student_name and student_email with client-side validation
// before unlocking "Start Work".

import { useState } from "react";
import { isNonEmptyName, isValidEmail } from "@/lib/validation";

export interface NameEmailFormProps {
  onSubmit: (name: string, email: string) => void;
}

export default function NameEmailForm({ onSubmit }: NameEmailFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  const canSubmit = isNonEmptyName(name) && isValidEmail(email);

  return (
    <div className="container">
      <div className="card">
        <label className="field">
          Full name
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          Email
          <input value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <button
          className="btn btn-primary btn-block"
          disabled={!canSubmit}
          onClick={() => onSubmit(name, email)}
        >
          Start Work
        </button>
      </div>
    </div>
  );
}
