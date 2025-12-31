
import { GoogleGenAI, Type } from "@google/genai";
import { Transaction } from "../types";

export const processStatement = async (
  file: File,
  base64Data: string
): Promise<Transaction[]> => {
  // Always use process.env.API_KEY directly in the constructor as per guidelines
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const mimeType = file.type;
  const prompt = `Extract all transaction data from this bank statement. 
  For each transaction, find the date, title or description, the amount, and any relevant notes.
  Format the output as a JSON array of objects. 
  If the currency symbol is present, include it in the amount string, otherwise just provide the number.
  If a field is missing, provide an empty string.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Data,
            },
          },
          { text: prompt },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              date: { type: Type.STRING, description: "Transaction date as it appears on the statement" },
              description: { type: Type.STRING, description: "The transaction title or vendor name" },
              amount: { type: Type.STRING, description: "The transaction amount (positive or negative)" },
              notes: { type: Type.STRING, description: "Any additional notes or category if applicable" },
            },
            required: ["date", "description", "amount"],
          },
        },
      },
    });

    // Use .text property directly as it is a getter, not a method.
    const jsonStr = response.text?.trim() || "[]";
    const transactions = JSON.parse(jsonStr);

    return transactions.map((t: any, index: number) => ({
      id: `${Date.now()}-${index}`,
      date: t.date || '',
      description: t.description || '',
      amount: t.amount || '',
      notes: t.notes || '',
    }));
  } catch (error) {
    console.error("OCR Processing Error:", error);
    throw new Error("Failed to extract data from statement. Please ensure the file is clear and supported.");
  }
};
