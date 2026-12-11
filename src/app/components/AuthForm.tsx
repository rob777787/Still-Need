"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/actions/auth";

type Field = { name: string; label: string; type: string; autoComplete?: string; hint?: string };

export function AuthForm({
  action,
  fields,
  submit,
  hidden,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  fields: Field[];
  submit: string;
  hidden?: Record<string, string>;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction}>
      {state?.error && <div className="error" role="alert">{state.error}</div>}
      {state?.notice && <div className="notice" role="status">{state.notice}</div>}
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {fields.map((f) => (
        <div className="field" key={f.name}>
          <label htmlFor={f.name}>{f.label}</label>
          <input id={f.name} name={f.name} type={f.type} autoComplete={f.autoComplete} required />
          {f.hint && <div className="hint">{f.hint}</div>}
        </div>
      ))}
      <button className="btn block" disabled={pending}>{pending ? "One moment…" : submit}</button>
    </form>
  );
}
