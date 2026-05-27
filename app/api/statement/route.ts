import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { CATEGORIES } from "../../lib/categories";
import { parseStatementResponse } from "../../lib/statement";

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const CATEGORY_IDS = CATEGORIES.map((c) => c.id);

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY no está configurada" },
      { status: 500 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Solicitud inválida" },
      { status: 400 },
    );
  }

  const file = formData.get("statement");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Debes subir un PDF del estado de cuenta" },
      { status: 400 },
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: "El PDF no puede superar 20 MB" },
      { status: 400 },
    );
  }

  const mimeType = file.type || "application/pdf";
  if (mimeType !== "application/pdf") {
    return NextResponse.json(
      { error: "Formato no soportado. Usa un archivo PDF" },
      { status: 400 },
    );
  }

  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
  const categoryGuide = CATEGORIES.map((c) => `${c.id}: ${c.label}`).join(
    ", ",
  );

  const ai = new GoogleGenAI({ apiKey });

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType: "application/pdf",
                data: base64,
              },
            },
            {
              text: `Analiza este estado de cuenta bancario en PDF y extrae los gastos personales.

Categorías disponibles: ${categoryGuide}

Reglas:
- bankName: nombre del banco o institución financiera
- periodStart / periodEnd: rango del periodo en YYYY-MM-DD (vacío si no aparece)
- transactions: solo cargos, débitos y compras (gastos). NO incluyas:
  - depósitos o abonos
  - transferencias recibidas
  - pagos de tarjeta de crédito (solo el cargo en sí)
  - saldos iniciales o finales

Por cada transacción de gasto:
- date: fecha en YYYY-MM-DD
- description: concepto o comercio (breve y claro)
- amount: monto positivo del gasto (sin signo negativo)
- category: id de categoría que mejor corresponda

Incluye todas las transacciones de gasto visibles en el documento.`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            bankName: { type: "string" },
            periodStart: { type: "string" },
            periodEnd: { type: "string" },
            transactions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  date: { type: "string" },
                  description: { type: "string" },
                  amount: { type: "number" },
                  category: { type: "string", enum: CATEGORY_IDS },
                },
                required: ["date", "description", "amount", "category"],
              },
            },
          },
          required: ["bankName", "periodStart", "periodEnd", "transactions"],
        },
      },
    });

    const text = response.text;
    if (!text) {
      return NextResponse.json(
        { error: "No se pudo leer el estado de cuenta" },
        { status: 422 },
      );
    }

    const parsed = parseStatementResponse(JSON.parse(text));
    if (!parsed) {
      return NextResponse.json(
        { error: "No se encontraron transacciones de gasto en el PDF" },
        { status: 422 },
      );
    }

    return NextResponse.json(parsed);
  } catch (error) {
    console.error("Gemini statement scan error:", error);
    return NextResponse.json(
      { error: "Error al procesar el estado de cuenta con IA" },
      { status: 502 },
    );
  }
}
