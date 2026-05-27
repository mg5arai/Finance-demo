import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { CATEGORIES } from "../../lib/categories";
import { parseReceiptResponse } from "../../lib/receipt";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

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

  const file = formData.get("receipt");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Debes subir una imagen del recibo" },
      { status: 400 },
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: "La imagen no puede superar 10 MB" },
      { status: 400 },
    );
  }

  const mimeType = file.type || "image/jpeg";
  if (!ALLOWED_TYPES.has(mimeType)) {
    return NextResponse.json(
      { error: "Formato no soportado. Usa JPG, PNG o WebP" },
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
                mimeType,
                data: base64,
              },
            },
            {
              text: `Analiza esta imagen de recibo o ticket de compra y extrae toda la información.

Categorías disponibles: ${categoryGuide}

Reglas generales:
- amount: el total final pagado (número decimal, sin símbolo de moneda)
- description: nombre del comercio o restaurante
- category: el id de categoría que mejor corresponda
- date: fecha del recibo en formato YYYY-MM-DD; si no es visible, usa la fecha de hoy
- items: lista de cada producto o platillo del recibo con:
  - name: nombre del artículo
  - quantity: cantidad (default 1)
  - unitPrice: precio unitario si aparece, null si no
  - total: subtotal de esa línea

Incluye todos los artículos visibles. No incluyas el total general como un ítem.`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            amount: { type: "number" },
            description: { type: "string" },
            category: { type: "string", enum: CATEGORY_IDS },
            date: { type: "string" },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  quantity: { type: "number" },
                  unitPrice: { type: "number", nullable: true },
                  total: { type: "number" },
                },
                required: ["name", "quantity", "total"],
              },
            },
          },
          required: ["amount", "description", "category", "date", "items"],
        },
      },
    });

    const text = response.text;
    if (!text) {
      return NextResponse.json(
        { error: "No se pudo leer el recibo" },
        { status: 422 },
      );
    }

    const parsed = parseReceiptResponse(JSON.parse(text));
    if (!parsed) {
      return NextResponse.json(
        { error: "La respuesta del recibo no es válida" },
        { status: 422 },
      );
    }

    return NextResponse.json(parsed);
  } catch (error) {
    console.error("Gemini receipt scan error:", error);
    return NextResponse.json(
      { error: "Error al procesar el recibo con IA" },
      { status: 502 },
    );
  }
}
