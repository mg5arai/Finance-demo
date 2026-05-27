"use client";

import { useMemo, useRef, useState } from "react";
import { CATEGORIES, getCategoryById } from "../lib/categories";
import {
  calculatePersonalAmount,
  formatCurrency,
  type ParsedReceipt,
  type SplitMode,
} from "../lib/receipt";
import type { CategoryId, Expense } from "../types/expense";

type ReceiptScannerProps = {
  onAdd: (expense: Omit<Expense, "id">) => void;
};

type ScanState = "idle" | "scanning" | "preview" | "error";

export function ReceiptScanner({ onAdd }: ReceiptScannerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<ScanState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ParsedReceipt | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [splitMode, setSplitMode] = useState<SplitMode>("full");
  const [peopleCount, setPeopleCount] = useState(2);
  const [selectedItems, setSelectedItems] = useState<Set<number>>(new Set());

  const personalAmount = useMemo(() => {
    if (!preview) return 0;
    return calculatePersonalAmount(
      preview.amount,
      preview.items,
      splitMode,
      peopleCount,
      [...selectedItems],
    );
  }, [preview, splitMode, peopleCount, selectedItems]);

  function reset() {
    setState("idle");
    setError(null);
    setPreview(null);
    setSplitMode("full");
    setPeopleCount(2);
    setSelectedItems(new Set());
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setImageUrl(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setState("scanning");
    setSplitMode("full");
    setPeopleCount(2);
    setSelectedItems(new Set());

    const url = URL.createObjectURL(file);
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setImageUrl(url);

    const formData = new FormData();
    formData.append("receipt", file);

    try {
      const res = await fetch("/api/receipt", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as ParsedReceipt | { error: string };

      if (!res.ok) {
        const message =
          "error" in data ? data.error : "No se pudo analizar el recibo";
        setError(message);
        setState("error");
        return;
      }

      setPreview(data as ParsedReceipt);
      setState("preview");
    } catch {
      setError("Error de conexión al analizar el recibo");
      setState("error");
    }
  }

  function handleConfirm() {
    if (!preview || personalAmount <= 0) return;

    let description = preview.description;
    if (splitMode === "equal") {
      description = `${preview.description} (tu parte, ${peopleCount} personas)`;
    } else if (splitMode === "items") {
      description = `${preview.description} (${selectedItems.size} artículo${selectedItems.size === 1 ? "" : "s"})`;
    }

    onAdd({
      amount: personalAmount,
      description,
      category: preview.category,
      date: preview.date,
    });
    reset();
  }

  function updatePreview(field: keyof ParsedReceipt, value: string) {
    setPreview((prev) => {
      if (!prev) return prev;
      if (field === "amount") {
        const parsed = parseFloat(value);
        return { ...prev, amount: isNaN(parsed) ? prev.amount : parsed };
      }
      if (field === "category") {
        return { ...prev, category: value as CategoryId };
      }
      return { ...prev, [field]: value };
    });
  }

  function toggleItem(index: number) {
    setSelectedItems((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function handleSplitModeChange(mode: SplitMode) {
    setSplitMode(mode);
    if (mode === "items" && preview) {
      setSelectedItems(new Set(preview.items.map((_, i) => i)));
    }
    if (mode !== "items") {
      setSelectedItems(new Set());
    }
  }

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Escanear recibo con IA</h2>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            Sube una foto y Gemini extraerá cada artículo del recibo
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1 text-xs font-medium text-violet-700 dark:bg-violet-950/50 dark:text-violet-300">
          <SparkleIcon />
          Powered by Gemini
        </span>
      </div>

      {state === "idle" || state === "error" ? (
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-zinc-200 px-6 py-10 transition-colors hover:border-violet-400 hover:bg-violet-50/50 dark:border-zinc-700 dark:hover:border-violet-600 dark:hover:bg-violet-950/20">
          <UploadIcon />
          <span className="mt-3 text-sm font-medium">
            Haz clic o arrastra una imagen del recibo
          </span>
          <span className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            JPG, PNG o WebP · máx. 10 MB
          </span>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>
      ) : null}

      {state === "scanning" ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-zinc-200 py-12 dark:border-zinc-700">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl}
              alt="Recibo"
              className="mb-2 max-h-40 rounded-lg object-contain opacity-60"
            />
          ) : null}
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-violet-500 border-t-transparent" />
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Analizando recibo con Gemini...
          </p>
        </div>
      ) : null}

      {state === "preview" && preview ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl}
                alt="Recibo"
                className="h-28 w-28 shrink-0 rounded-lg border border-zinc-200 object-cover dark:border-zinc-700"
              />
            ) : null}
            <div className="flex-1">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                    {getCategoryById(preview.category).label}
                  </p>
                  <h3 className="text-2xl font-bold tracking-tight">
                    {preview.description}
                  </h3>
                  <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                    {preview.date}
                  </p>
                </div>
                <p className="text-3xl font-bold tabular-nums">
                  {formatCurrency(preview.amount)}
                </p>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-sm">
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Categoría
                  </span>
                  <select
                    value={preview.category}
                    onChange={(e) => updatePreview("category", e.target.value)}
                    className="rounded-lg border border-zinc-200 bg-transparent px-3 py-2 dark:border-zinc-700"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Total del recibo
                  </span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={preview.amount}
                    onChange={(e) => updatePreview("amount", e.target.value)}
                    className="rounded-lg border border-zinc-200 bg-transparent px-3 py-2 dark:border-zinc-700"
                  />
                </label>
              </div>
            </div>
          </div>

          {preview.items.length > 0 ? (
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800">
              <div className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
                <h4 className="text-sm font-semibold">Detalle del recibo</h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {preview.items.length} artículo
                  {preview.items.length === 1 ? "" : "s"} detectado
                  {preview.items.length === 1 ? "" : "s"}
                </p>
              </div>
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {preview.items.map((item, index) => (
                  <li
                    key={`${item.name}-${index}`}
                    className="flex items-center gap-3 px-4 py-3"
                  >
                    {splitMode === "items" ? (
                      <input
                        type="checkbox"
                        checked={selectedItems.has(index)}
                        onChange={() => toggleItem(index)}
                        className="h-4 w-4 rounded border-zinc-300 accent-violet-600"
                      />
                    ) : (
                      <span className="flex h-4 w-4 items-center justify-center text-xs text-zinc-400">
                        ·
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{item.name}</p>
                      {item.quantity > 1 || item.unitPrice ? (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {item.quantity > 1 ? `${item.quantity} × ` : ""}
                          {item.unitPrice
                            ? formatCurrency(item.unitPrice)
                            : null}
                        </p>
                      ) : null}
                    </div>
                    <p className="shrink-0 text-sm font-medium tabular-nums">
                      {formatCurrency(item.total)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-zinc-200 px-4 py-3 text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
              No se detectaron artículos individuales. Puedes dividir el total
              por igual.
            </p>
          )}

          <div className="rounded-lg border border-violet-200 bg-violet-50/50 p-4 dark:border-violet-900/50 dark:bg-violet-950/20">
            <h4 className="text-sm font-semibold">Dividir cuenta</h4>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Registra solo tu parte personal del gasto
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  ["full", "Cuenta completa"],
                  ["equal", "Partes iguales"],
                  ["items", "Por artículos"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleSplitModeChange(mode)}
                  disabled={mode === "items" && preview.items.length === 0}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    splitMode === mode
                      ? "bg-violet-600 text-white"
                      : "bg-white text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700 dark:hover:bg-zinc-800"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {splitMode === "equal" ? (
              <div className="mt-4 flex items-center gap-3">
                <span className="text-sm text-zinc-600 dark:text-zinc-400">
                  Personas
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPeopleCount((n) => Math.max(2, n - 1))
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-lg leading-none dark:border-zinc-700 dark:bg-zinc-900"
                  >
                    −
                  </button>
                  <span className="w-8 text-center text-sm font-semibold tabular-nums">
                    {peopleCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPeopleCount((n) => n + 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-lg leading-none dark:border-zinc-700 dark:bg-zinc-900"
                  >
                    +
                  </button>
                </div>
              </div>
            ) : null}

            {splitMode === "items" ? (
              <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
                Marca los artículos que consumiste. Propinas e impuestos se
                reparten proporcionalmente.
              </p>
            ) : null}

            <div className="mt-4 space-y-2 border-t border-violet-200/80 pt-4 dark:border-violet-900/50">
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-600 dark:text-zinc-400">
                  Total de la cuenta
                </span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(preview.amount)}
                </span>
              </div>
              {splitMode !== "full" ? (
                <>
                  <div className="flex items-center gap-2 pl-2">
                    <span className="text-violet-400">└</span>
                    <span className="flex-1 text-sm text-zinc-600 dark:text-zinc-400">
                      {splitMode === "equal"
                        ? `Tu parte (${peopleCount} personas)`
                        : "Tu parte (artículos seleccionados)"}
                    </span>
                    <span className="text-sm font-semibold text-violet-700 tabular-nums dark:text-violet-300">
                      {formatCurrency(personalAmount)}
                    </span>
                  </div>
                  {splitMode === "equal" ? (
                    <div className="flex items-center gap-2 pl-2">
                      <span className="text-zinc-300 dark:text-zinc-600">
                        └
                      </span>
                      <span className="flex-1 text-sm text-zinc-500 dark:text-zinc-400">
                        {peopleCount - 1} persona
                        {peopleCount - 1 === 1 ? "" : "s"} más
                      </span>
                      <span className="text-sm text-zinc-500 tabular-nums dark:text-zinc-400">
                        {formatCurrency(personalAmount)}
                      </span>
                    </div>
                  ) : null}
                </>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Se registrará
              </p>
              <p className="text-xl font-bold tabular-nums text-violet-700 dark:text-violet-300">
                {formatCurrency(personalAmount)}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleConfirm}
                disabled={personalAmount <= 0}
                className="rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {splitMode === "full"
                  ? "Agregar gasto"
                  : "Registrar mi parte"}
              </button>
              <button
                type="button"
                onClick={reset}
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {error ? (
        <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>
      ) : null}
    </section>
  );
}

function UploadIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className="h-10 w-10 text-zinc-400"
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5"
      />
    </svg>
  );
}

function SparkleIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 16 16"
      fill="currentColor"
      className="h-3.5 w-3.5"
      aria-hidden
    >
      <path d="M8 1.5a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5A.75.75 0 0 1 8 1.5ZM8 11.25a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5a.75.75 0 0 1 .75-.75ZM3.5 8a.75.75 0 0 1 .75-.75h1.5a.75.75 0 0 1 0 1.5h-1.5A.75.75 0 0 1 3.5 8Zm8.25 0a.75.75 0 0 1 .75-.75h1.5a.75.75 0 0 1 0 1.5h-1.5a.75.75 0 0 1-.75-.75ZM5.636 4.136a.75.75 0 0 1 1.06 0l1.06 1.06a.75.75 0 0 1-1.06 1.06l-1.06-1.06a.75.75 0 0 1 0-1.06Zm6.364 6.364a.75.75 0 0 1 1.06 0l1.06 1.06a.75.75 0 0 1-1.06 1.06l-1.06-1.06a.75.75 0 0 1 0-1.06ZM4.136 10.364a.75.75 0 0 1 0-1.06l1.06-1.06a.75.75 0 0 1 1.06 1.06l-1.06 1.06a.75.75 0 0 1-1.06 0Zm6.364-6.364a.75.75 0 0 1 0-1.06l1.06-1.06a.75.75 0 0 1 1.06 1.06l-1.06 1.06a.75.75 0 0 1-1.06 0Z" />
    </svg>
  );
}
