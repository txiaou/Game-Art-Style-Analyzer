import { GoogleGenAI, Type } from "@google/genai";

// Ensure the API key is available in the environment variables
const apiKey = process.env.API_KEY;
if (!apiKey) {
    throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey });

export interface AssetUpgrade {
    level: string;
    description: string;
}

export interface ImageAnalysisResult {
    keywords: string[];
    stylePrompt: string;
    compositionPrompt: string;
    negativePrompt: string;
    similarArtists: string[];
    objectDescription: string;
}

export interface TranslationResult {
    term: string;
    synonyms: string[];
}

/**
 * Analyzes an image using Gemini to extract art style keywords and generate Stable Diffusion prompts.
 */
export const analyzeImageStyle = async (base64ImageData: string, mimeType: string): Promise<ImageAnalysisResult> => {
    try {
        const imagePart = {
            inlineData: {
                data: base64ImageData,
                mimeType,
            },
        };

        const prompt = `You are an expert art director specializing in game art. Analyze the provided image and identify its visual style and subject.
        
Provide your analysis in a valid JSON format with six keys: "keywords", "stylePrompt", "compositionPrompt", "negativePrompt", "similarArtists", and "objectDescription".

1.  "keywords": A list of precise and accurate English keywords describing the visual style.
2.  "stylePrompt": A detailed prompt focusing only on the artistic style, medium, and aesthetic.
3.  "compositionPrompt": A detailed prompt describing the subject matter, composition, color palette, and lighting.
4.  "negativePrompt": A comprehensive negative prompt to avoid unwanted artifacts.
5.  "similarArtists": A list of 3-5 similar artists.
6.  "objectDescription": A very brief (1-2 sentences) English description identifying exactly what the primary object or subject in the image is.

Do not include any introductory text or markdown formatting. The output must be raw JSON.`;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: [{ text: prompt }, imagePart] },
            config: {
                responseMimeType: "application/json",
            },
        });

        const text = response.text;
        if (!text) {
            throw new Error("Received an empty response from the AI model.");
        }

        const result: ImageAnalysisResult = JSON.parse(text);
        return result;

    } catch (error) {
        console.error("Error analyzing image:", error);
        throw new Error("Failed to analyze the image style.");
    }
};

/**
 * Translates professional content to Chinese in a segmented format (original + translation).
 */
export const translateSegmented = async (text: string): Promise<{ original: string; translated: string }[]> => {
    try {
        const prompt = `You are a professional game art translator. 
Translate the following description into Chinese, segment by segment. 
Break the text into logical sentences or phrases.
Return the result as a JSON array of objects, each with "original" (the English segment) and "translated" (the Chinese translation) keys.
Maintain industry terminology.

Text to translate: "${text}"`;

        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            original: { type: Type.STRING },
                            translated: { type: Type.STRING }
                        },
                        required: ["original", "translated"]
                    }
                }
            },
        });

        const resultText = response.text;
        if (!resultText) throw new Error("Empty response");
        return JSON.parse(resultText);
    } catch (error) {
        console.error("Segmented translation error:", error);
        throw new Error("Failed to perform segmented translation.");
    }
};

/**
 * Translates professional content to Chinese.
 */
export const translateContent = async (text: string): Promise<string> => {
    try {
        const prompt = `Translate the following professional game art description into natural, accurate Chinese. Maintain industry terminology: "${text}"`;
        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: prompt,
        });
        return response.text?.trim() || text;
    } catch (error) {
        console.error("Translation error:", error);
        throw new Error("Failed to translate content.");
    }
};

/**
 * Translates Chinese input to professional game English terms with synonyms.
 */
export const translateToGameTerms = async (chineseInput: string): Promise<TranslationResult> => {
    try {
        const prompt = `You are a veteran game localizer and concept director. 
Translate the following Chinese game-related term into professional, industry-standard English: "${chineseInput}".
Provide the primary term and 1-2 highly relevant professional synonyms or similar industry keywords.
Return the result as a raw JSON object with keys "term" (string) and "synonyms" (array of strings).`;

        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
            },
        });

        const text = response.text;
        if (!text) throw new Error("Empty response");
        return JSON.parse(text);
    } catch (error) {
        console.error("Translation error:", error);
        throw new Error("Failed to translate game terms.");
    }
};

/**
 * Translates user input and integrates it into the prompt.
 */
export const refinePromptWithInput = async (currentPrompt: string, userAddition: string): Promise<string> => {
    try {
        const prompt = `Update this Stable Diffusion prompt: "${currentPrompt}" based on this instruction: "${userAddition}". Translate the instruction to English if needed and integrate it naturally. Return ONLY the new prompt string.`;
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
        });
        return response.text?.trim() || currentPrompt;
    } catch (error) {
        throw new Error("Failed to update the prompt.");
    }
};

/**
 * Updates the object description based on user input.
 */
export const refineDescriptionWithInput = async (currentDesc: string, userAddition: string): Promise<string> => {
    try {
        const prompt = `I have a short description of an object: "${currentDesc}". The user wants to modify it: "${userAddition}". Rewrite the description (max 2 sentences) to reflect the change. Translate to English if needed. Return ONLY the new description.`;
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
        });
        return response.text?.trim() || currentDesc;
    } catch (error) {
        throw new Error("Failed to update description.");
    }
};

/**
 * Generates upgrade tiers for a game asset.
 */
export const generateAssetUpgrades = async (base64ImageData: string, mimeType: string, currentDesc: string): Promise<AssetUpgrade[]> => {
    try {
        const imagePart = {
            inlineData: {
                data: base64ImageData,
                mimeType,
            },
        };

        const prompt = `Based on this game asset ("${currentDesc}"), generate 3 sequential visual upgrade tiers for game progression (e.g., Level 2, Level 3, Level 4). 
        For each tier, describe the visual enhancements (e.g., added glows, more complex geometry, exotic materials, decorative elements) in 1-2 sentences.
        Return the result as a JSON array of objects with "level" and "description" keys.`;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: [{ text: prompt }, imagePart] },
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            level: { type: Type.STRING },
                            description: { type: Type.STRING }
                        },
                        required: ["level", "description"]
                    }
                }
            },
        });

        const text = response.text;
        if (!text) throw new Error("Empty response");
        return JSON.parse(text);
    } catch (error) {
        console.error("Error generating upgrades:", error);
        throw new Error("Failed to generate asset upgrades.");
    }
};

/**
 * Fixes errors in a sketch and generates a refined version of the image.
 */
export const fixImageSketch = async (base64ImageData: string, mimeType: string, description: string): Promise<string> => {
  try {
    const imagePart = {
      inlineData: {
        data: base64ImageData,
        mimeType,
      },
    };

    const prompt = `You are a professional game concept artist. 
Review this sketch of: "${description}".
Your task is to correct technical errors (perspective, line quality, anatomical proportions, symmetry) while STRICTLY MAINTAINING the original composition, pose, and core structure.
DO NOT change the basic silhouette or the position of elements.
Output a refined, clean, high-fidelity version that looks like polished game production art but respects the original artist's layout perfectly.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [imagePart, { text: prompt }],
      },
    });

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    throw new Error("No image data returned from model.");
  } catch (error) {
    console.error("Error fixing sketch:", error);
    throw new Error("Failed to refine the sketch.");
  }
};