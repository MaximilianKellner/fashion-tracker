"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { saveProfile } from "@/app/actions";
import { APPEARANCE, GENDERS, MEASUREMENTS, PALETTE, SHOP_DEPARTMENTS, SIZES } from "@lib/schema.mjs";
import type { ProfileData } from "@/lib/types";
import { COLOR_TYPE_QUESTIONS } from "@lib/color-type.mjs";
import { BodyChart } from "./body-chart";
import { ColorPicker } from "./color-picker";
import { ColorTypeFinder } from "./color-type-finder";
import { Errors, Field, Section } from "./form-bits";

const toNumber = (v: string) => {
  const n = Number(v.replace(",", "."));
  return v.trim() && Number.isFinite(n) && n > 0 ? n : undefined;
};

function Choice({ name, options, value }: { name: string; options: Record<string, string>; value?: string }) {
  return (
    <select name={name} className="field" defaultValue={value ?? ""}>
      <option value="">keine Angabe</option>
      {Object.entries(options).map(([id, text]) => (
        <option key={id} value={id}>
          {text}
        </option>
      ))}
    </select>
  );
}

export function ProfileForm({ data, body }: { data: ProfileData; body: string }) {
  const [state, action, pending] = useActionState(saveProfile, null);
  // Eingaben live in der Grafik zeigen
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.keys(MEASUREMENTS).map((k) => [k, data.measurements?.[k]?.toString().replace(".", ",") ?? ""])),
  );
  const [height, setHeight] = useState(data.height_cm?.toString() ?? "");
  const [weight, setWeight] = useState(data.weight_kg?.toString() ?? "");
  // Typ und Palette gesteuert, damit der Farbtyp-Test sie füllen kann
  const [appearance, setAppearance] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.keys(APPEARANCE).map((k) => [k, data.appearance?.[k] ?? ""])),
  );
  const [palette, setPalette] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(Object.keys(PALETTE).map((k) => [k, data.palette?.[k] ?? []])),
  );

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  }

  const measurements = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, toNumber(v)]));
  const entries = Object.entries(MEASUREMENTS) as [string, { label: string; hint: string }][];

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Errors errors={state?.errors} />

      <Section title="Über dich">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Geschlecht" hint="Freiwillig.">
            <Choice name="gender" options={GENDERS} value={data.gender} />
          </Field>
          <Field label="Kleidung in Online-Shops" hint="Danach richten sich die Kaufempfehlungen, unabhängig vom Geschlecht.">
            <Choice name="shop_department" options={SHOP_DEPARTMENTS} value={data.shop_department} />
          </Field>
        </div>
      </Section>

      <Section title="Körper">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Field label="Größe (cm)">
            <input name="height_cm" inputMode="decimal" className="field" value={height} onChange={(e) => setHeight(e.target.value)} />
          </Field>
          <Field label="Gewicht (kg)">
            <input name="weight_kg" inputMode="decimal" className="field" value={weight} onChange={(e) => setWeight(e.target.value)} />
          </Field>
          {/* Am Handy eigene Zeile, sonst wird das Datum abgeschnitten */}
          <div className="max-sm:col-span-2">
            <Field label="Geburtsdatum">
              <input name="birthdate" type="date" className="field" defaultValue={data.birthdate ?? ""} />
            </Field>
          </div>
        </div>
      </Section>

      <Section title="Typ">
        <ColorTypeFinder
          onApply={(result, answers) => {
            setPalette((p) => ({ ...p, ...result.palette }));
            setAppearance((a) => ({
              ...a,
              season: result.label,
              undertone: (COLOR_TYPE_QUESTIONS.undertone.options as Record<string, string>)[answers.undertone] ?? a.undertone,
              contrast: answers.contrast ?? a.contrast,
            }));
          }}
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {(Object.entries(APPEARANCE) as [string, { label: string; hint: string }][]).map(([k, { label, hint }]) => (
            <Field key={k} label={label}>
              <input
                name={`a_${k}`}
                className="field"
                placeholder={hint}
                value={appearance[k]}
                onChange={(e) => setAppearance((a) => ({ ...a, [k]: e.target.value }))}
              />
            </Field>
          ))}
        </div>
      </Section>

      <Section title="Farbpalette">
        {(Object.entries(PALETTE) as [string, { label: string; hint: string }][]).map(([k, { label, hint }]) => (
          <div key={k}>
            <span className="mb-1 block text-sm font-medium">{label}</span>
            <ColorPicker
              name={`p_${k}`}
              value={palette[k]}
              onChange={(colors) => setPalette((p) => ({ ...p, [k]: colors }))}
              ranked={false}
            />
            <span className="mt-1 block text-xs text-muted">{hint}</span>
          </div>
        ))}
      </Section>

      <Section title="Körpermaße in cm">
        <p className="text-sm text-muted">Tippe auf ein Maß in der Grafik, um es einzutragen.</p>
        <BodyChart
          measurements={measurements}
          heightCm={toNumber(height)}
          weightKg={toNumber(weight)}
          onPick={(k) => document.getElementById(`m_${k}`)?.focus()}
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {entries.map(([k, { label, hint }]) => (
            <Field key={k} label={label} hint={hint}>
              <input
                id={`m_${k}`}
                name={`m_${k}`}
                inputMode="decimal"
                className="field"
                value={values[k]}
                onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))}
              />
            </Field>
          ))}
        </div>
      </Section>

      <Section title="Größen">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {(Object.entries(SIZES) as [string, { label: string; hint: string }][]).map(([k, { label, hint }]) => (
            <Field key={k} label={label}>
              <input name={`s_${k}`} className="field" placeholder={hint} defaultValue={data.sizes?.[k] ?? ""} />
            </Field>
          ))}
        </div>
      </Section>

      <Section title="Stil, Anlässe, Einkaufen">
        <Field label="Text (Markdown)" hint="Claude liest diesen Text vor jeder Empfehlung. Überschriften mit ##, Listen mit -.">
          <textarea name="body" rows={18} className="field font-mono text-sm" defaultValue={body} />
        </Field>
      </Section>

      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Speichert …" : "Speichern"}
        </button>
        <Link href="/profile" className="btn-ghost">
          Abbrechen
        </Link>
      </div>
    </form>
  );
}
